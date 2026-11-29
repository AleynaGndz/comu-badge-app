import{test}from'node:test';import assert from'node:assert/strict';import fs from'node:fs/promises';import{PGlite}from'@electric-sql/pglite';
const migrationFile='20261129150809_background_processing_queue.sql';
const files=(await fs.readdir(new URL('../supabase/migrations/',import.meta.url))).filter(f=>f.endsWith('.sql')).sort();
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
async function setup({migrate=true}={}){
 const db=new PGlite();
 await db.exec('create role anon;create role authenticated;create role service_role bypassrls;grant usage on schema public to service_role;create schema storage;create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);');
 for(const file of files){if(file===migrationFile)continue;await db.exec(await fs.readFile(new URL('../supabase/migrations/'+file,import.meta.url),'utf8'));}
 await db.query("insert into users(id,wallet_address,role)values($1,'admin','admin'),($2,'student','student')",[id(1),id(2)]);
 await db.query("insert into clubs(id,name,admin_id)values($1,'Club',$2)",[id(10),id(1)]);
 await db.query("insert into events(id,club_id,title,event_date,qr_token,badge_key,deposit_lamports)values($1,$2,'Event',now(),'secret','dev3pack',0)",[id(20),id(10)]);
 if(migrate)await apply(db);
 return db;
}
async function apply(db){await db.exec(await fs.readFile(new URL('../supabase/migrations/'+migrationFile,import.meta.url),'utf8'));}
async function attendance(db){return(await db.query("select record_attendance($1,$2,'secret') result",[id(2),id(20)])).rows[0].result;}
const finish=(db,work,token=work.lease_token)=>db.query("select finish_background_work($1,$2,'queued',10,'pending') updated",[work.id,token]);

test('verified QR attendance atomically queues one mint even when the browser makes no follow-up request',async()=>{
 const db=await setup();try{
 await assert.rejects(db.query("select record_attendance($1,$2,'wrong')",[id(2),id(20)]),e=>e.code==='PT403');
 assert.equal((await db.query('select count(*)::int n from background_work')).rows[0].n,0);
 await attendance(db);await attendance(db);
 assert.equal((await db.query('select count(*)::int n from attendance')).rows[0].n,1);
 const job=(await db.query('select * from badge_mint_jobs')).rows[0];assert.equal(job.state,'pending');assert.equal(job.wallet_address,'student');assert.match(job.metadata_uri,/mypinata/);
 const work=(await db.query('select * from background_work')).rows;assert.equal(work.length,1);assert.equal(work[0].kind,'mint');assert.equal(work[0].mint_job_id,job.id);
 // A failure after the attendance insert rolls back the outbox and all its effects.
 await db.exec('begin');await db.query("insert into users(id,wallet_address,role) values($1,'student3','student')",[id(3)]);
 await db.query("select record_attendance($1,$2,'secret')",[id(3),id(20)]);await db.exec('rollback');
 assert.equal((await db.query('select count(*)::int n from background_work')).rows[0].n,1);
 }finally{await db.close();}
});

test('paid QR attendance queues its full refund and NFT together; unsigned deposits are not background work',async()=>{
 const db=await setup();try{
 await db.query('update events set deposit_lamports=500000000');
 const deposit=(await db.query("select create_deposit_intent($1,$2,'treasury','rpc') d",[id(2),id(20)])).rows[0].d;
 assert.equal((await db.query('select count(*)::int n from background_work')).rows[0].n,0);
 await db.query("insert into deposit_proposals(deposit_id,message,unsigned_transaction,last_valid_block_height) values($1,'message','unsigned',100)",[deposit.id]);
 await db.query("select bind_deposit_payment($1,$2,'signature','signed','message')",[id(2),deposit.id]);
 assert.equal((await db.query("select status from background_work where kind='deposit'")).rows[0].status,'queued');
 await db.query("select confirm_deposit_payment($1,'signature')",[deposit.id]);
 await attendance(db);await attendance(db);
 const payout=(await db.query('select * from sol_payouts')).rows;assert.equal(payout.length,1);assert.equal(Number(payout[0].lamports),500000000);
 assert.deepEqual((await db.query("select kind,status from background_work order by kind")).rows,[{kind:'deposit',status:'done'},{kind:'mint',status:'queued'},{kind:'payout',status:'queued'}]);
 }finally{await db.close();}
});

test('claims cannot lease the same job twice; expired leases recover with a new token and stale workers cannot finish',async()=>{
 const db=await setup();try{
 await attendance(db);
 const [a,b]=await Promise.all([db.query('select * from claim_background_work(1)'),db.query('select * from claim_background_work(1)')]);
 assert.equal(a.rows.length+b.rows.length,1);const first=(a.rows[0]??b.rows[0]);
 await db.query("update background_work set lease_until=now()-interval '1 second'");
 const recovered=(await db.query('select * from claim_background_work(1)')).rows[0];assert.notEqual(recovered.lease_token,first.lease_token);assert.equal(recovered.attempts,2);
 assert.equal((await finish(db,recovered,first.lease_token)).rows[0].updated,false);
 assert.equal((await finish(db,recovered)).rows[0].updated,true);
 assert.equal((await db.query('select * from claim_background_work(1)')).rows.length,0);
 // Retrying queue leases never replaces any source signed bytes.
 assert.equal((await db.query('select count(*)::int n from badge_mint_jobs')).rows[0].n,1);
 }finally{await db.close();}
});

test('source terminal states stop scheduling, explicit verified-failure reset can requeue, and completion cannot be overwritten',async()=>{
 const db=await setup();try{
 await attendance(db);const work=(await db.query('select * from claim_background_work(1)')).rows[0];
 await db.exec("update badge_mint_jobs set state='failed'");
 assert.equal((await db.query('select status from background_work')).rows[0].status,'needs_review');
 assert.equal((await finish(db,work)).rows[0].updated,false);assert.equal((await db.query('select * from claim_background_work(1)')).rows.length,0);
 await db.exec("update badge_mint_jobs set state='pending'");assert.equal((await db.query('select status from background_work')).rows[0].status,'queued');
 await db.exec("update badge_mint_jobs set state='confirmed',signed_transaction='signed',tx_signature='sig',last_valid_block_height=100,rpc_url='rpc',tree_address='tree'");
 assert.equal((await db.query('select status from background_work')).rows[0].status,'done');
 assert.equal((await db.query('select * from claim_background_work(1)')).rows.length,0);
 }finally{await db.close();}
});

test('migration backfills known jobs but never invents missing historical mint jobs',async()=>{
 const db=await setup({migrate:false});try{
 const legacy=await attendance(db);assert.equal((await db.query('select count(*)::int n from badge_mint_jobs')).rows[0].n,0);
 await db.query("insert into badge_mint_jobs(attendance_id,wallet_address,title,metadata_uri)values($1,'student','Known job','ipfs://metadata')",[legacy.attendance.id]);
 await apply(db);assert.equal((await db.query('select count(*)::int n from background_work')).rows[0].n,1);
 assert.equal((await db.query('select count(*)::int n from badge_mint_jobs')).rows[0].n,1);
 }finally{await db.close();}
});

test('queue and claim/finish RPCs are inaccessible to browser database roles',async()=>{
 const db=await setup();try{
 await attendance(db);
 for(const role of ['anon','authenticated']){
 await db.exec('set role '+role);await assert.rejects(db.query('select * from background_work'),e=>e.code==='42501');
 await assert.rejects(db.query('select * from claim_background_work(1)'),e=>e.code==='42501');await db.exec('reset role');
 }
 await assert.rejects(db.query('select * from claim_background_work(100)'),e=>e.code==='PT400');
 await db.exec('set role service_role');assert.equal((await db.query('select * from claim_background_work(1)')).rows.length,1);
 }finally{await db.close();}
});

// Real queue SQL and worker orchestration; the network boundary is fault-injected.
async function workerWithDatabase(db, processor, { loseFinish = false } = {}) {
 const {loadTs}=await import('./helpers/load-ts.mjs');
 const supabase={
  async rpc(name,p){
   if(name==='claim_background_work')return{data:(await db.query('select * from claim_background_work($1)',[p.p_limit])).rows,error:null};
   assert.equal(name,'finish_background_work');
   if(loseFinish){loseFinish=false;return{error:new Error('database response unavailable')};}
   return{data:(await db.query('select finish_background_work($1,$2,$3,$4,$5) updated',[p.p_id,p.p_token,p.p_status,p.p_delay_seconds,p.p_code])).rows[0].updated,error:null};
  },
  from(table){assert.equal(table,'badge_mint_jobs');let sourceId;const q={select(){return q;},eq(key,value){assert.equal(key,'id');sourceId=value;return q;},async maybeSingle(){return{data:(await db.query('select * from badge_mint_jobs where id=$1',[sourceId])).rows[0]??null,error:null};}};return q;}
 };
 return loadTs('lib/background-worker.ts',{'server-only':{},'@/lib/supabase':{supabase},'@/lib/api':{ApiError:class extends Error{}},'@/lib/deposit-chain':{devnetConnection:async()=>{}},'@/lib/claim':{processMint:processor},'@/lib/deposits':{}});
}
async function completeTestMint(db,job){
 await db.query("update badge_mint_jobs set state='confirmed',signed_transaction='persisted-bytes',tx_signature='persisted-signature',last_valid_block_height=100,rpc_url='mock-rpc',tree_address='tree' where id=$1",[job.id]);
}

test('RPC outage backs off in the real queue and recovery completes the same source',async()=>{
 const db=await setup();try{
 await attendance(db);let online=false,calls=0;
 const worker=await workerWithDatabase(db,async job=>{calls++;if(!online)throw Error('RPC unavailable');await completeTestMint(db,job);});
 assert.equal((await worker.runBackgroundBatch()).retrying,1);
 const first=(await db.query('select * from background_work')).rows[0];
 assert.equal(first.status,'queued');assert.equal(first.last_code,'transient_error');assert.equal(first.attempts,1);
 assert.ok(Date.parse(first.next_run_at)>Date.now()+10000);
 assert.equal((await worker.runBackgroundBatch()).processed,0);assert.equal(calls,1);
 online=true;await db.exec("update background_work set next_run_at=now()-interval '1 second'");
 assert.equal((await worker.runBackgroundBatch()).done,1);
 const last=(await db.query('select * from background_work')).rows[0];
 assert.equal(last.id,first.id);assert.equal(last.status,'done');assert.equal(last.attempts,2);assert.equal(calls,2);
 }finally{await db.close();}
});

test('overlapping worker batches cannot process a source while its queue lease is held',async()=>{
 const db=await setup();try{
 await attendance(db);let release,entered;const started=new Promise(resolve=>{entered=resolve;});const gate=new Promise(resolve=>{release=resolve;});let calls=0;
 const worker=await workerWithDatabase(db,async job=>{calls++;entered();await gate;await completeTestMint(db,job);});
 const first=worker.runBackgroundBatch();await started;
 try{assert.equal((await worker.runBackgroundBatch()).processed,0);assert.equal(calls,1);}finally{release();}
 assert.equal((await first).done,1);
 assert.equal((await db.query('select count(*)::int n from badge_mint_jobs')).rows[0].n,1);
 }finally{await db.close();}
});

test('lost worker completion after broadcast recovers persisted bytes without another logical transfer',async()=>{
 const db=await setup();try{
 await attendance(db);let preparations=0,broadcasts=0;
 const processor=async job=>{
  if(job.state==='pending'){
   preparations++;
   await db.query("update badge_mint_jobs set state='submitted',signed_transaction='persisted-bytes',tx_signature='persisted-signature',last_valid_block_height=100,rpc_url='mock-rpc',tree_address='tree' where id=$1",[job.id]);
   broadcasts++;return;
  }
  assert.equal(job.state,'submitted');assert.equal(job.signed_transaction,'persisted-bytes');assert.equal(job.tx_signature,'persisted-signature');
  await completeTestMint(db,job);
 };
 const crashed=await workerWithDatabase(db,processor,{loseFinish:true});
 await assert.rejects(crashed.runBackgroundBatch(),/database response unavailable/);
 assert.equal((await db.query('select status from background_work')).rows[0].status,'running');
 const recovery=await workerWithDatabase(db,processor);
 assert.equal((await recovery.runBackgroundBatch()).processed,0);
 await db.exec("update background_work set lease_until=now()-interval '1 second'");
 assert.equal((await recovery.runBackgroundBatch()).done,1);
 assert.equal(preparations,1);assert.equal(broadcasts,1);
 const final=(await db.query('select * from background_work')).rows[0];assert.equal(final.attempts,2);assert.equal(final.status,'done');
 assert.equal((await recovery.runBackgroundBatch()).processed,0);
 }finally{await db.close();}
});
