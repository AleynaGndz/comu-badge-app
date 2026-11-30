import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {loadTs} from './helpers/load-ts.mjs';
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const result=async(db,sql,values)=>(await db.query(sql,values)).rows[0].result;

test('admin event -> student paid attendance -> verified badge -> sponsor coupon journey stays consistent',async()=>{
 const db=new PGlite();try{
 await db.exec('create role anon;create role authenticated;create role service_role bypassrls;create schema storage;create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);');
 for(const file of (await fs.readdir('supabase/migrations')).filter(f=>f.endsWith('.sql')).sort())await db.exec(await fs.readFile('supabase/migrations/'+file,'utf8'));
 await db.query("insert into users(id,wallet_address,role)values($1,'admin','admin'),($2,'student','student'),($3,'sponsor','sponsor'),($4,'other-sponsor','sponsor')",[id(1),id(2),id(3),id(4)]);
 await db.query("insert into clubs(id,name,admin_id)values($1,'Test Club',$2)",[id(10),id(1)]);
 const event=await result(db,"select create_club_event($1,$2,'Journey','Test',now()+interval '5 minutes','qr-secret','dev3pack') result",[id(1),id(10)]);
 await assert.rejects(db.query("select create_club_event($1,$2,'No access','Test',now()+interval '5 minutes','token','dev3pack')",[id(2),id(10)]),e=>e.code==='PT403');
 await db.query("insert into rewards(id,sponsor_id,title,required_badges,required_badge_key)values($1,$2,'Badge reward',1,'dev3pack'),($3,$2,'Another reward',1,'dev3pack')",[id(30),id(3),id(31)]);
 await assert.rejects(db.query("select issue_reward_coupon($1,$2,'CP-AAAA-BBBB-CC')",[id(2),id(30)]),e=>e.code==='PT403');
 const deposit=await result(db,"select create_deposit_intent($1,$2,'treasury','mock-rpc') result",[id(2),event.id]);
 await assert.rejects(db.query("select record_attendance($1,$2,'qr-secret')",[id(2),event.id]),e=>e.code==='PT402');
 await db.query("insert into deposit_proposals(deposit_id,message,unsigned_transaction,last_valid_block_height)values($1,'deposit-message','unsigned',100)",[deposit.id]);
 await db.query("select bind_deposit_payment($1,$2,'deposit-signature','signed','deposit-message')",[id(2),deposit.id]);
 await db.query("select confirm_deposit_payment($1,'deposit-signature')",[deposit.id]);
 await assert.rejects(db.query("select record_attendance($1,$2,'wrong-qr')",[id(2),event.id]),e=>e.code==='PT403');
 const attendance=await result(db,"select record_attendance($1,$2,'qr-secret') result",[id(2),event.id]);
 await db.query("select record_attendance($1,$2,'qr-secret')",[id(2),event.id]);
 assert.equal((await db.query('select count(*)::int n from attendance')).rows[0].n,1);
 const mint=(await db.query('select * from badge_mint_jobs where attendance_id=$1',[attendance.attendance.id])).rows[0];
 const payouts=(await db.query('select * from sol_payouts where event_id=$1',[event.id])).rows;assert.equal(payouts.length,1);assert.equal(Number(payouts[0].lamports),500000000);
 await assert.rejects(db.query("select assign_event_badge($1,$2,'movie_night')",[id(1),event.id]),e=>e.code==='PT409');
 // Simulate an independently verified chain receipt, without making an RPC or payment.
 await db.query("update badge_mint_jobs set state='submitted',signed_transaction='signed',tx_signature='mint-signature',last_valid_block_height=100,rpc_url='mock-rpc',tree_address='tree' where id=$1",[mint.id]);
 await db.query("select complete_badge_mint($1,'mint-signature','test-asset')",[mint.id]);
 await db.query("select complete_badge_mint($1,'mint-signature','test-asset')",[mint.id]);
 assert.deepEqual(await result(db,'select student_verified_badge_keys($1) result',[id(2)]),['dev3pack']);
 const coupons=await Promise.all(['CP-AAAA-BBBB-CC','CP-DDDD-EEEE-FF'].map(code=>result(db,'select issue_reward_coupon($1,$2,$3) result',[id(2),id(30),code])));
 assert.equal(coupons[0].id,coupons[1].id);assert.equal(coupons[0].badge_cost,1);
 assert.deepEqual(await result(db,'select coupon_badge_balance($1) result',[id(2)]),{total:1,spent:1,available:0});
 await assert.rejects(db.query("select issue_reward_coupon($1,$2,'CP-GGGG-HHHH-JJ')",[id(2),id(31)]),e=>e.code==='PT403');
 await assert.rejects(db.query('select redeem_reward_coupon($1,$2)',[id(4),coupons[0].code]),e=>e.code==='PT404'||e.code==='PT403');
 const redeemed=await result(db,'select redeem_reward_coupon($1,$2) result',[id(3),coupons[0].code]);assert.equal(redeemed.status,'used');
 await assert.rejects(db.query('select redeem_reward_coupon($1,$2)',[id(3),coupons[0].code]),e=>e.code==='PT409');
 assert.equal((await db.query('select count(*)::int n from coupons')).rows[0].n,1);
 }finally{await db.close();}
});

test('sponsor UI access agrees with the backend role and connected wallet',()=>{
 const {canManageSponsorship}=loadTs('lib/sponsor-access.ts');
 for(const role of ['student','admin',null])assert.equal(canManageSponsorship({wallet_address:'wallet',role},'wallet'),false);
 assert.equal(canManageSponsorship({wallet_address:'wallet',role:'sponsor'},'wallet'),true);
 assert.equal(canManageSponsorship({wallet_address:'old-wallet',role:'sponsor'},'new-wallet'),false);
 assert.equal(canManageSponsorship({wallet_address:'wallet',role:'sponsor'},null),false);
 assert.equal(canManageSponsorship(null,'wallet'),false);
});
