import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { loadTs } from './helpers/load-ts.mjs';
const id='00000000-0000-4000-8000-000000000001';
const record={id,slug:'comu',short_name:'ÇOMÜ',name_tr:'Çanakkale Onsekiz Mart Üniversitesi',name_en:'Çanakkale Onsekiz Mart University',city:'Çanakkale',desc_tr:'Açıklama',desc_en:'Description',accent_color:null,
 clubs:[{id:'club2',name:'Z Kulüp',name_tr:null,name_en:null,desc_tr:'',desc_en:''},{id:'club1',name:'A Kulüp',name_tr:'A Kulüp',name_en:'A Club',desc_tr:'TR',desc_en:'EN'}]};
function harness(result){
 const calls=[];
 const supabase={from(table){const call={table,ops:[]};calls.push(call);const query={};
 for(const method of ['select','eq','order','maybeSingle'])query[method]=(...args)=>{call.ops.push([method,...args]);return query;};
 query.then=(resolve,reject)=>Promise.resolve(result).then(resolve,reject);return query;}};
 const api=loadTs('lib/api.ts',{'server-only':{},'@/lib/auth':{},'@/lib/supabase':{supabase}},{console:{error(){}}});
 const catalog=loadTs('lib/university-catalog.ts',{'server-only':{},'@/lib/api':api,'@/lib/supabase':{supabase}});
 const mocks={'@/lib/api':api,'@/lib/university-catalog':catalog};
 return {calls,catalog,list:loadTs('app/api/universities/route.ts',mocks),detail:loadTs('app/api/universities/[id]/route.ts',mocks)};
}
const detail=(h,value)=>h.detail.GET(new Request('http://localhost/api/universities/'+encodeURIComponent(value)),{params:Promise.resolve({id:value})});

test('public university list returns nested club UUIDs and localized fallback names without private fields',async()=>{
 const h=harness({data:[{...record,admin_id:'private',clubs:record.clubs.map(c=>({...c,admin_id:'private'}))}],error:null});
 const response=await h.list.GET();assert.equal(response.status,200);assert.equal(response.headers.get('cache-control'),'no-store');
 const result=await response.json();assert.equal(result.universities[0].slug,'comu');
 assert.deepEqual(result.universities[0].clubs.map(c=>c.id),['club1','club2']);
 assert.equal(result.universities[0].clubs[1].name_en,'Z Kulüp');
 assert.ok(!JSON.stringify(result).includes('private'));
 assert.ok(h.calls[0].ops.some(op=>op[0]==='eq'&&op[1]==='is_active'&&op[2]===true));
 assert.ok(h.calls[0].ops.some(op=>op[0]==='eq'&&op[1]==='clubs.is_active'&&op[2]===true));
 assert.ok(!h.calls[0].ops[0][1].includes('!inner'));
});

test('empty catalog and active university without clubs have stable array responses',async()=>{
 const h=harness({data:[],error:null});assert.deepEqual((await (await h.list.GET()).json()).universities,[]);
 const single=harness({data:{...record,clubs:null},error:null});
 assert.deepEqual((await (await detail(single,'comu')).json()).university.clubs,[]);
});

test('university detail accepts slug or UUID and filters inactive universities and clubs',async()=>{
 for(const value of ['comu',id]){
  const h=harness({data:record,error:null});const response=await detail(h,value);assert.equal(response.status,200);
  assert.equal((await response.json()).university.id,id);
  assert.ok(h.calls[0].ops.some(op=>op[0]==='eq'&&op[1]===(value===id?'id':'slug')&&op[2]===value));
  assert.ok(h.calls[0].ops.some(op=>op[0]==='eq'&&op[1]==='is_active'&&op[2]===true));
  assert.ok(h.calls[0].ops.some(op=>op[0]==='eq'&&op[1]==='clubs.is_active'&&op[2]===true));
 }
 const missing=harness({data:null,error:null});assert.equal((await detail(missing,'inactive')).status,404);
});

test('malformed detail identifiers cannot inject PostgREST filters or reach the database',async()=>{
 for(const value of ['comu,is_active.eq.false','../comu','COMU','a'.repeat(65),'']){
  const h=harness({data:record,error:null});assert.equal((await detail(h,value)).status,404);assert.equal(h.calls.length,0);
 }
});

test('database failures are errors rather than empty successful university catalogs',async()=>{
 for(const type of ['list','detail']){
 const h=harness({data:null,error:{message:'private database failure'}});
 const response=type==='list'?await h.list.GET():await detail(h,'comu');
 assert.equal(response.status,500);assert.equal((await response.json()).message,'Backend request failed');
 }
});

test('university migration links only the verified club and preserves events and administrators',async()=>{
 const db=new PGlite();
 try{
  await db.exec('create role anon;create role authenticated;create role service_role bypassrls;grant usage on schema public to service_role;');
  await db.exec(fs.readFileSync('supabase/migrations/20261127200639_backend_completion.sql','utf8'));
  await db.exec(fs.readFileSync('supabase/migrations/20261127214121_club_admin_memberships.sql','utf8'));
  const club='5d324a43-c758-43d2-b598-ba5fcdc1b51d';
  await db.query("insert into users(id,wallet_address,role)values($1,'admin','admin')",[id]);
  await db.query("insert into clubs(id,name,admin_id) values($1,'Mühendishane',$2),('00000000-0000-4000-8000-000000000002','Other club',$2)",[club,id]);
  await db.query("insert into events(club_id,title,event_date,qr_token)values($1,'Existing Event',now(),'test-qr')",[club]);
  const before=(await db.query('select * from events')).rows;
  await db.exec(fs.readFileSync('supabase/migrations/20261129140722_universities_catalog.sql','utf8'));
  assert.deepEqual((await db.query('select * from events')).rows,before);
  const uni=(await db.query('select * from universities')).rows[0];assert.equal(uni.slug,'comu');assert.equal(uni.is_active,true);
  const linked=(await db.query('select * from clubs where id=$1',[club])).rows[0];assert.equal(linked.university_id,uni.id);assert.equal(linked.admin_id,id);assert.equal(linked.name,'Mühendishane');
  assert.equal((await db.query("select university_id from clubs where name='Other club'")).rows[0].university_id,null);
  assert.equal((await db.query('select count(*)::int n from managed_clubs($1)',[id])).rows[0].n,2);
  await assert.rejects(db.query("insert into universities(slug,short_name,name_tr,name_en,city) values('comu','X','X','X','X')"),e=>e.code==='23505');
  await db.query("insert into universities(slug,short_name,name_tr,name_en,city) values('inactive','X','X','X','X')");
  assert.equal((await db.query("select is_active from universities where slug='inactive'")).rows[0].is_active,false);
  await assert.rejects(db.query('delete from universities where id=$1',[uni.id]),e=>['23001','23503'].includes(e.code));
  assert.equal((await db.query("select relrowsecurity from pg_class where relname='universities'")).rows[0].relrowsecurity,true);
  for(const role of ['anon','authenticated']){
   await db.exec('set role '+role);await assert.rejects(db.query('select * from universities'),e=>e.code==='42501');
   await assert.rejects(db.query("insert into universities(slug,short_name,name_tr,name_en,city) values('bypass','X','X','X','X')"),e=>e.code==='42501');await db.exec('reset role');
  }
  await db.exec('set role service_role');assert.equal((await db.query('select count(*)::int n from universities')).rows[0].n,2);
 }finally{await db.close();}
});

test('sample university catalog seeds four universities and nine clubs without overwriting existing ownership',async()=>{
 const db=new PGlite();try{
 await db.exec('create role anon;create role authenticated;create role service_role bypassrls;');
 for(const file of ['20261127200639_backend_completion.sql','20261127214121_club_admin_memberships.sql'])await db.exec(fs.readFileSync('supabase/migrations/'+file,'utf8'));
 const club='5d324a43-c758-43d2-b598-ba5fcdc1b51d';
 await db.query("insert into users(id,wallet_address,role)values($1,'owner','admin')",[id]);
 await db.query("insert into clubs(id,name,admin_id)values($1,'Mühendishane',$2)",[club,id]);
 await db.exec(fs.readFileSync('supabase/migrations/20261129140722_universities_catalog.sql','utf8'));
 const before=(await db.query('select * from clubs where id=$1',[club])).rows[0];
 const universityBefore=(await db.query("select * from universities where slug='comu'")).rows[0];
 const seed=fs.readFileSync('supabase/migrations/20261130140321_seed_demo_universities_clubs.sql','utf8');
 await db.exec(seed);await db.exec(seed);
 assert.deepEqual((await db.query('select slug from universities order by slug')).rows.map(u=>u.slug),['agu','comu','itu','odtu']);
 assert.deepEqual((await db.query('select u.slug,count(c.id)::int n from universities u left join clubs c on c.university_id=u.id group by u.slug order by u.slug')).rows,[{slug:'agu',n:2},{slug:'comu',n:3},{slug:'itu',n:2},{slug:'odtu',n:2}]);
 assert.deepEqual((await db.query('select * from clubs where id=$1',[club])).rows[0],before);
 assert.deepEqual((await db.query("select * from universities where slug='comu'")).rows[0],universityBefore);
 assert.equal((await db.query('select count(*)::int n from clubs where id<>$1 and admin_id is not null',[club])).rows[0].n,0);
 assert.equal((await db.query('select count(*)::int n from events')).rows[0].n,0);
 }finally{await db.close();}
});
