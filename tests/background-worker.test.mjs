import {test} from 'node:test';
import assert from 'node:assert/strict';
import {loadTs} from './helpers/load-ts.mjs';
class ApiError extends Error {constructor(message,status){super(message);this.status=status;}}
const work={id:'queue',kind:'mint',mint_job_id:'mint',deposit_id:null,payout_id:null,attempts:1,lease_token:'lease'};
function harness({kind='mint',reads=[{state:'pending'},{state:'submitted'}],processor=async()=>{},verifyNetwork=async()=>{},finishError=null}={}){
 const calls=[],processed=[];let claimed=false;
 const item={...work,kind,mint_job_id:kind==='mint'?'mint':null,deposit_id:kind==='deposit'?'deposit':null,payout_id:kind==='payout'?'payout':null};
 const supabase={
 async rpc(name,params){calls.push({name,params});if(name==='claim_background_work'){const rows=claimed?[]:[item];claimed=true;return{data:rows,error:null};}return{data:true,error:finishError};},
 from(table){calls.push({table});const q={select(){return q;},eq(){return q;},async maybeSingle(){const next=reads.shift();if(next instanceof Error)throw next;return{data:next??null,error:null};}};return q;}
 };
 const process=async row=>{processed.push(row);return processor(row);};
 const worker=loadTs('lib/background-worker.ts',{'server-only':{},'@/lib/api':{ApiError},'@/lib/deposit-chain':{devnetConnection:verifyNetwork},'@/lib/supabase':{supabase},'@/lib/claim':{processMint:process},'@/lib/deposits':{processPayout:process,reconcileDeposit:process}});
 return{worker,calls,processed,finish:()=>calls.find(c=>c.name==='finish_background_work')?.params};
}

test('worker advances mint, payout and incoming deposit using existing transaction processors',async()=>{
 for(const kind of ['mint','payout','deposit']){
 const h=harness({kind,reads:[{state:'submitted',signed_transaction:'original-bytes',tx_signature:'same-signature'},{state:'confirmed'}]});
 assert.deepEqual(JSON.parse(JSON.stringify(await h.worker.runBackgroundBatch())),{processed:1,done:1,retrying:0,needs_review:0});
 assert.equal(h.processed.length,1);assert.equal(h.processed[0].signed_transaction,'original-bytes');assert.equal(h.finish().p_status,'done');assert.equal(h.finish().p_token,'lease');
 }
});

test('worker never processes or resets failed and ambiguous source transactions',async()=>{
 for(const state of ['failed','review_required','confirmed']){
 const h=harness({reads:[{state}]});await h.worker.runBackgroundBatch();assert.equal(h.processed.length,0);assert.equal(h.finish().p_status,state==='confirmed'?'done':'needs_review');
 }
});

test('transient RPC failures preserve queue work, redact errors and back off',async()=>{
 const h=harness({reads:[{state:'prepared'},{state:'prepared'}],processor:async()=>{throw new Error('https://secret-rpc?api-key=private');}});
 const result=await h.worker.runBackgroundBatch();assert.equal(result.retrying,1);assert.equal(h.finish().p_status,'queued');assert.equal(h.finish().p_code,'transient_error');assert.equal(h.finish().p_delay_seconds,15);assert.ok(!JSON.stringify(result).includes('private'));
 assert.equal(h.worker.retryDelay(20,true),300);assert.equal(h.worker.retryDelay(1,false),10);
});

test('worker reconciles a lost completion response and pauses unsafe 409 results',async()=>{
 const h=harness({reads:[{state:'submitted'},{state:'confirmed'}],processor:async()=>{throw new Error('response lost');}});await h.worker.runBackgroundBatch();assert.equal(h.finish().p_status,'done');
 const conflict=harness({reads:[{state:'submitted'},{state:'submitted'}],processor:async()=>{throw new ApiError('owner mismatch',409);}});await conflict.worker.runBackgroundBatch();assert.equal(conflict.finish().p_status,'needs_review');
});

test('worker bounds its batch and leaves lost finish calls for lease recovery',async()=>{
 const h=harness();await h.worker.runBackgroundBatch({maxItems:1});assert.equal(h.calls.filter(c=>c.name==='claim_background_work').length,1);
 const lost=harness({finishError:new Error('database offline')});await assert.rejects(lost.worker.runBackgroundBatch(),/database offline/);
 for(const options of [{maxItems:0},{maxItems:11},{budgetMs:NaN},{budgetMs:40001}])await assert.rejects(h.worker.runBackgroundBatch(options),/Invalid worker bounds/);
});

test('worker endpoint fails closed and requires its server secret rather than student/admin sessions',async()=>{
 const oldSecret=process.env.CRON_SECRET,oldEnabled=process.env.BACKGROUND_JOBS_ENABLED;let runs=0;
 const route=loadTs('app/api/internal/jobs/route.ts',{'@/lib/api':{ApiError,json:value=>Response.json(value),apiError:error=>Response.json({success:false,message:error.message},{status:error.status??500})},'@/lib/background-worker':{runBackgroundBatch:async()=>{runs++;return{processed:0};}}});
 const call=authorization=>route.GET(new Request('https://example.com/api/internal/jobs',{headers:authorization?{authorization}:{}}));
 try{
 delete process.env.CRON_SECRET;assert.equal((await call()).status,503);
 process.env.CRON_SECRET='s'.repeat(40);process.env.BACKGROUND_JOBS_ENABLED='true';
 for(const value of [undefined,'Bearer wrong','Basic '+process.env.CRON_SECRET,'Bearer '+ 'x'.repeat(2000)])assert.equal((await call(value)).status,401);
 assert.equal(runs,0);
 process.env.BACKGROUND_JOBS_ENABLED='false';assert.equal((await call('Bearer '+process.env.CRON_SECRET)).status,503);
 process.env.BACKGROUND_JOBS_ENABLED='true';assert.equal((await call('Bearer '+process.env.CRON_SECRET)).status,200);assert.equal(runs,1);
 assert.equal(route.maxDuration,60);
 }finally{if(oldSecret===undefined)delete process.env.CRON_SECRET;else process.env.CRON_SECRET=oldSecret;if(oldEnabled===undefined)delete process.env.BACKGROUND_JOBS_ENABLED;else process.env.BACKGROUND_JOBS_ENABLED=oldEnabled;}
});


test('automatic minting refuses a network that fails the Devnet guard',async()=>{
 const h=harness({reads:[{state:'pending'},{state:'pending'}],verifyNetwork:async()=>{throw new ApiError('Wrong network',503);}});
 await h.worker.runBackgroundBatch();assert.equal(h.processed.length,0);assert.equal(h.finish().p_status,'queued');assert.equal(h.finish().p_code,'transient_error');
});
