import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {loadTs} from './helpers/load-ts.mjs';
const sql=await fs.readFile('supabase/migrations/20261129184738_api_rate_limits.sql','utf8');
const hash='a'.repeat(64);
async function setup(){const db=new PGlite();await db.exec('create role anon;create role authenticated;create role service_role bypassrls;grant usage on schema public to service_role;');await db.exec(sql);return db;}
const consume=async(db,scope='coupon_create',subject=hash)=>(await db.query('select consume_api_rate_limit($1,$2) result',[scope,subject])).rows[0].result;

test('atomic shared counters allow exactly the configured number and do not extend a blocked window',async()=>{
 const db=await setup();try{
 const results=await Promise.all(Array.from({length:25},()=>consume(db)));
 assert.equal(results.filter(r=>r.allowed).length,10);
 for(const denied of results.filter(r=>!r.allowed))assert.ok(denied.retry_after>=1&&denied.retry_after<=60);
 const before=(await db.query('select * from api_rate_limits')).rows[0];
 await consume(db);const after=(await db.query('select * from api_rate_limits')).rows[0];
 assert.equal(after.window_started_at.toISOString(),before.window_started_at.toISOString());assert.equal(after.hits,11);
 await db.exec("update api_rate_limits set window_started_at=now()-interval '61 seconds'");
 assert.equal((await consume(db)).allowed,true);assert.equal((await db.query('select hits from api_rate_limits')).rows[0].hits,1);
 assert.equal((await consume(db,'coupon_create','b'.repeat(64))).allowed,true);
 assert.equal((await consume(db,'student_transaction')).allowed,true);
 }finally{await db.close();}
});
test('policies, expiration cleanup and private table/function grants are enforced',async()=>{
 const db=await setup();try{
 for(const [scope,n]of [['login_verify',15],['coupon_redeem',30],['student_transaction',60]]){
  for(let i=0;i<n;i++)assert.equal((await consume(db,scope)).allowed,true);
  assert.equal((await consume(db,scope)).allowed,false);
 }
 await assert.rejects(consume(db,'invented'),e=>e.code==='PT400');
 await assert.rejects(consume(db,'coupon_create','invalid'),e=>e.code==='PT400');
 await db.exec("update api_rate_limits set window_started_at=now()-interval '2 days'");
 await consume(db);assert.equal((await db.query('select count(*)::int n from api_rate_limits')).rows[0].n,1);
 for(const role of ['anon','authenticated']){
  await db.exec('set role '+role);await assert.rejects(db.query('select * from api_rate_limits'),e=>e.code==='42501');
  await assert.rejects(consume(db),e=>e.code==='42501');await db.exec('reset role');
 }
 await db.exec('set role service_role');assert.equal((await consume(db)).allowed,true);
 }finally{await db.close();}
});
class ApiError extends Error{constructor(message,status,retryAfter){super(message);this.status=status;this.retryAfter=retryAfter;}}
function limiter(result){const calls=[];const loaded=loadTs('lib/rate-limit.ts',{'server-only':{},'@/lib/api':{ApiError},'@/lib/supabase':{supabase:{rpc:async(name,p)=>{calls.push({name,p});return result;}}}});return{...loaded,calls};}
test('limiter hashes subjects and fails closed with safe retryable errors',async()=>{
 const ok=limiter({data:{allowed:true,retry_after:0},error:null});await ok.enforceRateLimit('coupon_create','user-id');
 assert.match(ok.calls[0].p.p_subject_hash,/^[a-f0-9]{64}$/);assert.ok(!JSON.stringify(ok.calls).includes('user-id'));
 const denied=limiter({data:{allowed:false,retry_after:42},error:null});
 await assert.rejects(denied.enforceRateLimit('coupon_create','user-id'),e=>e.status===429&&e.retryAfter===42);
 for(const result of [{error:{message:'private'}},{data:null},{data:{allowed:false,retry_after:0}},{data:{allowed:true,retry_after:999}}]){
  const failed=limiter(result);await assert.rejects(failed.enforceRateLimit('coupon_create','id'),e=>e.status===503&&e.retryAfter===5&&!e.message.includes('private'));
 }
});
test('protected mutations reject limited users before any business action, using the authenticated identity',async()=>{
 const user={id:'server-user',wallet_address:'wallet',role:'student'};
 const paths=['claim','attendance','coupons','coupons/redeem','rsvp','rsvp/confirm','rsvp/refund'];
 for(const path of paths){let calls=0;const api={requireUser:async()=>user,apiError:e=>Response.json({success:false,message:e.message},{status:e.status,headers:{'Retry-After':String(e.retryAfter),'Cache-Control':'no-store'}}),body:()=>assert.fail('must limit before reading business input'),ApiError};
  const route=loadTs(`app/api/${path}/route.ts`,{'@/lib/rate-limit':{enforceRateLimit:async(scope,id)=>{calls++;assert.equal(id,'server-user');assert.equal(scope,path==='coupons'?'coupon_create':path==='coupons/redeem'?'coupon_redeem':'student_transaction');throw new ApiError('limited',429,30);}},'@/lib/api':api,'@/lib/supabase':{supabase:{}},'@/lib/deposits':{},'@/lib/claim':{},'@/lib/attendance':{},'@/lib/badge-catalog':{},'@/lib/coupon-codes':{}});
  const response=await route.POST(new Request('https://test.invalid',{method:'POST',body:'{}'}));assert.equal(response.status,429);assert.equal(response.headers.get('Retry-After'),'30');assert.equal(calls,1);
  if(path==='rsvp')assert.equal((await route.GET(new Request('https://test.invalid'))).status,429);
 }
});

test('transport outages fail closed and rate-limit errors use the actual API response headers',async()=>{
 const api=loadTs('lib/api.ts',{'server-only':{},'@/lib/auth':{},'@/lib/supabase':{}});
 const mod=loadTs('lib/rate-limit.ts',{'server-only':{},'@/lib/api':api,'@/lib/supabase':{supabase:{rpc:async()=>{throw Error('private transport URL');}}}});
 try{await mod.enforceRateLimit('coupon_create','user');assert.fail('must reject');}catch(e){const r=api.apiError(e);assert.equal(r.status,503);assert.equal(r.headers.get('Retry-After'),'5');assert.equal(r.headers.get('Cache-Control'),'no-store');assert.ok(!(await r.text()).includes('private'));}
 const denied=loadTs('lib/rate-limit.ts',{'server-only':{},'@/lib/api':api,'@/lib/supabase':{supabase:{rpc:async()=>({data:{allowed:false,retry_after:12},error:null})}}});
 try{await denied.enforceRateLimit('coupon_create','user');assert.fail('must reject');}catch(e){const r=api.apiError(e);assert.equal(r.status,429);assert.equal(r.headers.get('Retry-After'),'12');assert.equal((await r.json()).retryable,true);}
});

test('login verification is limited after wallet validation and before signature or nonce consumption',async()=>{
 const bs58=(await import('bs58')).default;const wallet=bs58.encode(new Uint8Array(32).fill(1));let calls=0;
 const api={body:r=>r.json(),apiError:e=>Response.json({success:false},{status:e.status}),ApiError};
 const route=loadTs('app/api/users/route.ts',{'@/lib/api':api,'@/lib/rate-limit':{enforceRateLimit:async(scope,subject)=>{assert.equal(scope,'login_verify');assert.equal(subject,wallet);calls++;throw new ApiError('limited',429,60);}},'@/lib/supabase':{supabase:{from:()=>assert.fail('no nonce/database mutations')}},'@/lib/auth':{},'jose':{},'tweetnacl':{sign:{detached:{verify:()=>assert.fail('must reject before signature verification')}}}});
 const response=await route.POST(new Request('https://test.invalid',{method:'POST',body:JSON.stringify({wallet_address:wallet,nonce:'a'.repeat(64),signature:Array(64).fill(0)})}));
 assert.equal(response.status,429);assert.equal(calls,1);
});
