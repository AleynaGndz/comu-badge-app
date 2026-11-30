import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { loadTs } from './helpers/load-ts.mjs';

const legacy = JSON.parse(fs.readFileSync('badges.json','utf8'));
function harness({role='admin',session=true,results=[],uploadError=false}={}) {
  const calls=[], uploads=[], removed=[];
  const supabase={
    from(table){
      const call={table,operations:[]}; calls.push(call);
      const q={};
      for(const method of ['select','insert','update','eq','order','single','maybeSingle']) q[method]=(...args)=>{call.operations.push([method,...args]);return q;};
      q.then=(resolve,reject)=>Promise.resolve(results.shift() ?? {data:null,error:null}).then(resolve,reject);
      return q;
    },
    async rpc(name,params){calls.push({rpc:name,params});return results.shift()??{data:null,error:null};},
    storage:{from(){return {
      async upload(path,bytes,opts){uploads.push({path,bytes,opts});return {error:uploadError?new Error('upload'):null};},
      getPublicUrl(path){return {data:{publicUrl:'https://project.supabase.co/storage/v1/object/public/badge-assets/'+path}};},
      async remove(paths){removed.push(...paths);return {error:null};},
    };}},
  };
  const api=loadTs('lib/api.ts',{'server-only':{},'@/lib/auth':{getSession:async()=>session?{userId:'admin',walletAddress:'wallet'}:null},'@/lib/supabase':{supabase}}, {console:{error(){}}});
  const mocks={'server-only':{},'@/lib/api':api,'@/lib/supabase':{supabase},'@/badges.json':legacy};
  const catalog=loadTs('lib/badge-catalog.ts',mocks);
  const assets=loadTs('lib/badge-assets.ts',mocks);
  const route=loadTs('app/api/badges/catalog/route.ts',{...mocks,'@/lib/badge-catalog':catalog,'@/lib/badge-assets':assets});
  function authenticate(){if(session)results.unshift({data:{id:'admin',wallet_address:'wallet',role},error:null});}
  return {route,catalog,assets,calls,uploads,removed,authenticate};
}
const request=body=>new Request('http://localhost/api/badges/catalog',{method:'POST',body:JSON.stringify(body)});
const input={badge_key:'ai_summit_2026',image_url:'https://example.com/badge.png',tr_title:'Yapay Zeka',en_title:'AI',tr_desc:'Katılım',en_desc:'Attendance'};

test('catalog creation rejects unsigned, student and sponsor sessions before writes',async()=>{
  for(const options of [{session:false},{role:'student'},{role:'sponsor'}]){
    const h=harness(options);h.authenticate();
    assert.equal((await h.route.POST(request(input))).status,options.session===false?401:403);
    assert.equal(h.uploads.length,0);
    assert.ok(h.calls.every(c=>c.table==='users'));
  }
});

test('image-only creation generates public NFT metadata and stores multilingual catalog record',async()=>{
  const h=harness({results:[{data:null,error:null},{data:{...input,metadata_uri:'https://metadata'},error:null}]});h.authenticate();
  const response=await h.route.POST(request(input));assert.equal(response.status,201);
  assert.equal((await response.json()).badge.badge_key,input.badge_key);
  const metadata=JSON.parse(h.uploads[0].bytes.toString());
  assert.equal(metadata.image,input.image_url);assert.equal(metadata.localization.tr.name,input.tr_title);
  const inserted=h.calls.at(-1).operations.find(op=>op[0]==='insert')[1];
  assert.equal(inserted.created_by,'admin');assert.equal(inserted.image_url,input.image_url);
  assert.match(inserted.metadata_uri,/badge-assets\/ai_summit_2026\/.+\.json$/);
  assert.equal(h.removed.length,0);
});

test('metadata-only creation preserves the provided URI without fetching arbitrary URLs',async()=>{
  const h=harness({results:[{data:null,error:null},{data:{badge_key:input.badge_key,metadata_uri:'ipfs://bafyMetadata'},error:null}]});h.authenticate();
  assert.equal((await h.route.POST(request({badge_key:input.badge_key,metadata_uri:'ipfs://bafyMetadata'}))).status,201);
  assert.equal(h.uploads.length,0);
  assert.equal(h.calls.at(-1).operations.find(op=>op[0]==='insert')[1].image_url,null);
});

test('base64 image is uploaded separately and never stored in the table',async()=>{
  const image='data:image/png;base64,iVBORw0KGgo=';
  const h=harness({results:[{data:null,error:null},{data:{badge_key:input.badge_key},error:null}]});h.authenticate();
  assert.equal((await h.route.POST(request({...input,image_url:image}))).status,201);
  assert.equal(h.uploads.length,2);assert.equal(h.uploads[0].opts.contentType,'image/png');
  assert.ok(!JSON.stringify(h.calls.at(-1)).includes('base64'));
  assert.equal(JSON.parse(h.uploads[1].bytes.toString()).image,h.calls.at(-1).operations.find(op=>op[0]==='insert')[1].image_url);
});

test('duplicate keys including concurrent insert races return 409 and clean only owned assets',async()=>{
  for(const results of [[],[{data:{badge_key:input.badge_key},error:null}],[{data:null,error:null},{error:{code:'23505'}}]]){
    const key=results.length?input.badge_key:'dev3pack';const h=harness({results});h.authenticate();
    assert.equal((await h.route.POST(request({...input,badge_key:key}))).status,409);
    assert.equal(h.removed.length,h.uploads.length);
  }
});

test('catalog validates keys, text, URI protocols, base64 content and NFT URI length',async()=>{
  for(const body of [{...input,badge_key:'../bad'}, {...input,badge_key:'A KEY'}, {...input,image_url:'javascript:alert(1)'},
    {...input,image_url:'data:image/svg+xml;base64,PHN2Zz4='}, {...input,image_url:'data:image/png;base64,YWJjZA=='},
    {...input,metadata_uri:'https://example.com/'+ 'a'.repeat(200)}, {...input,tr_title:1}, {...input,en_desc:'a'.repeat(2001)}, {badge_key:input.badge_key}]){
    const h=harness();h.authenticate();assert.equal((await h.route.POST(request(body))).status,400,JSON.stringify(body));
    assert.equal(h.calls.length,1);assert.equal(h.uploads.length,0);
  }
  const h=harness();h.authenticate();
  assert.equal((await h.route.POST(new Request('http://localhost',{method:'POST',body:'x'.repeat(3*1024*1024+1)}))).status,413);
});

test('upload errors cannot create a selectable badge',async()=>{
  const h=harness({results:[{data:null,error:null}],uploadError:true});h.authenticate();
  assert.equal((await h.route.POST(request(input))).status,502);
  assert.equal(h.calls.filter(c=>c.operations.some(op=>op[0]==='insert')).length,0);
});

test('GET lists persisted entries and resolver accepts new keys without changing legacy keys',async()=>{
  const record={badge_key:input.badge_key,metadata_uri:'ipfs://bafyNew',tr_title:'Yeni'};
  const h=harness({results:[{data:[record],error:null},{data:record,error:null},{data:{metadata_uri:legacy.CoffeeTalk},error:null},{data:null,error:null}]});
  const response=await h.route.GET();assert.equal(response.status,200);assert.equal((await response.json()).badges[0].tr_title,'Yeni');
  assert.equal(await h.catalog.metadataForBadge(input.badge_key),record.metadata_uri);
  assert.equal(await h.catalog.metadataForBadge('CoffeeTalk'),legacy.CoffeeTalk);
  await assert.rejects(h.catalog.metadataForBadge('missing_badge'),e=>e.status===400);
});

test('catalog migration reserves legacy keys, enforces uniqueness and blocks direct client writes',async()=>{
  const db=new PGlite();
  try{
    await db.exec('create role anon; create role authenticated; create role service_role bypassrls; grant usage on schema public to service_role; create table users(id uuid primary key); create schema storage; create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);');
    await db.exec(fs.readFileSync('supabase/migrations/20261129123955_persistent_badge_catalog.sql','utf8'));
    assert.equal((await db.query('select count(*)::int n from badge_catalog')).rows[0].n,Object.keys(legacy).length);
    await db.query("insert into badge_catalog(badge_key,metadata_uri) values('ai_summit_2026','ipfs://bafyNew')");
    await assert.rejects(db.query("insert into badge_catalog(badge_key,metadata_uri) values('ai_summit_2026','ipfs://other')"),e=>e.code==='23505');
    assert.equal((await db.query("select relrowsecurity from pg_class where relname='badge_catalog'")).rows[0].relrowsecurity,true);
    await db.exec('set role anon');await assert.rejects(db.query('select * from badge_catalog'),e=>e.code==='42501');await db.exec('reset role');
    await db.exec('set role authenticated');await assert.rejects(db.query("insert into badge_catalog(badge_key,metadata_uri) values('bypass','ipfs://bad')"),e=>e.code==='42501');await db.exec('reset role');
    await db.exec('set role service_role');assert.equal((await db.query("select metadata_uri from badge_catalog where badge_key='ai_summit_2026'")).rows[0].metadata_uri,'ipfs://bafyNew');
  }finally{await db.close();}
});

test('malformed JSON and oversized base64 images are rejected before storage or database writes',async()=>{
  const h=harness();h.authenticate();
  assert.equal((await h.route.POST(new Request('http://localhost',{method:'POST',body:'{'}))).status,400);
  const large=Buffer.alloc(2*1024*1024+1);Buffer.from([137,80,78,71,13,10,26,10]).copy(large);
  const oversized=harness();oversized.authenticate();
  assert.equal((await oversized.route.POST(request({...input,image_url:'data:image/png;base64,'+large.toString('base64')}))).status,413);
  assert.equal(oversized.uploads.length,0);assert.equal(oversized.calls.length,1);
});

const patch=value=>new Request('http://localhost/api/badges/catalog',{method:'PATCH',body:JSON.stringify(value)});
const deletion=key=>new Request('http://localhost/api/badges/catalog'+(key===undefined?'':'?badge_key='+encodeURIComponent(key)),{method:'DELETE'});

test('catalog edits and deletes enforce admin sessions before catalog access',async()=>{
 for(const options of [{session:false},{role:'student'},{role:'sponsor'}]){
  for(const method of ['PATCH','DELETE']){
   const h=harness(options);h.authenticate();const response=await h.route[method](method==='PATCH'?patch({badge_key:'dev3pack',tr_title:'New'}):deletion('dev3pack'));
   assert.equal(response.status,options.session===false?401:403);assert.ok(h.calls.every(c=>c.table==='users'));assert.equal(h.removed.length,0);
  }
 }
});
test('PATCH updates only supplied text fields, preserves legacy keys and returns the saved record',async()=>{
 const badge={badge_key:'Tıpta Dijitalleşme',tr_title:'Yeni',en_title:'Original',metadata_uri:'ipfs://original'};
 const h=harness({results:[{data:badge,error:null}]});h.authenticate();
 const response=await h.route.PATCH(patch({badge_key:badge.badge_key,tr_title:' Yeni ',tr_desc:''}));
 assert.equal(response.status,200);assert.deepEqual((await response.json()).badge,badge);
 const update=h.calls.at(-1).operations.find(([op])=>op==='update')[1];assert.deepEqual(JSON.parse(JSON.stringify(update)),{tr_title:'Yeni',tr_desc:null});
 assert.equal(h.uploads.length,0);assert.equal(h.removed.length,0);
 const missing=harness({results:[{data:null,error:null}]});missing.authenticate();assert.equal((await missing.route.PATCH(patch({badge_key:'missing',tr_title:'Title'}))).status,404);
});
test('PATCH rejects empty edits, invalid text and attempts to change immutable fields',async()=>{
 for(const value of [{badge_key:'dev3pack'}, {badge_key:' dev3pack',tr_title:'Title'}, {badge_key:1,tr_title:'Title'},
  {badge_key:'dev3pack',tr_title:5},{badge_key:'dev3pack',en_title:'a'.repeat(151)}, {badge_key:'dev3pack',tr_desc:'a'.repeat(2001)},
  {badge_key:'dev3pack',metadata_uri:'ipfs://replacement'}, {badge_key:'dev3pack',image_url:'https://new.invalid/image'}, {badge_key:'dev3pack',created_by:'other'}]){
  const h=harness();h.authenticate();assert.equal((await h.route.PATCH(patch(value))).status,400);assert.equal(h.calls.length,1);
 }
 const clear=harness({results:[{data:{badge_key:'dev3pack',tr_title:null},error:null}]});clear.authenticate();assert.equal((await clear.route.PATCH(patch({badge_key:'dev3pack',tr_title:null}))).status,200);
});
test('DELETE uses the atomic service RPC and preserves dependency/not-found responses',async()=>{
 for(const key of [undefined,'','   ']){const h=harness();h.authenticate();assert.equal((await h.route.DELETE(deletion(key))).status,400);assert.equal(h.calls.length,1);}
 for(const [result,status]of [[{data:{badge_key:'unused'},error:null},200],[{error:{code:'PT404',message:'Badge not found'}},404],[{error:{code:'PT409',message:'Badge in use'}},409]]){
  const h=harness({results:[result]});h.authenticate();const response=await h.route.DELETE(deletion('unused'));assert.equal(response.status,status);
  assert.equal(h.calls.at(-1).rpc,'delete_catalog_badge');assert.equal(h.calls.at(-1).params.p_admin_id,'admin');assert.equal(h.calls.at(-1).params.p_badge_key,'unused');assert.equal(h.removed.length,0);
 }
});
test('deleted static legacy keys cannot be reassigned through the metadata fallback',async()=>{
 const h=harness({results:[{data:null,error:null}]});await assert.rejects(h.catalog.metadataForBadge('CoffeeTalk'),e=>e.status===400);assert.equal(h.calls[0].table,'badge_catalog');
});

test('database protects referenced badges and service grants restrict edits to text fields',async()=>{
 const db=new PGlite();const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
 try{
 await db.exec('create role anon;create role authenticated;create role service_role bypassrls;grant usage on schema public to service_role;create schema storage;create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);');
 for(const file of fs.readdirSync('supabase/migrations').filter(f=>f.endsWith('.sql')).sort())await db.exec(fs.readFileSync('supabase/migrations/'+file,'utf8'));
 await db.query("insert into users(id,wallet_address,role)values($1,'admin','admin'),($2,'student','student'),($3,'sponsor','sponsor')",[id(1),id(2),id(3)]);
 for(const key of ['unused','event_badge','reward_badge'])await db.query("insert into badge_catalog(badge_key,metadata_uri,tr_title)values($1,'ipfs://metadata','Original')",[key]);
 await db.query("insert into events(id,title,event_date,qr_token,badge_key)values($1,'Past',now()-interval '1 day','qr','event_badge')",[id(10)]);
 await db.query("insert into rewards(sponsor_id,title,required_badges,active,expires_at,required_badge_key)values($1,'Expired',1,false,now()-interval '1 day','reward_badge')",[id(3)]);
 for(const key of ['event_badge','reward_badge']){
  await assert.rejects(db.query('select delete_catalog_badge($1,$2)',[id(1),key]),e=>e.code==='PT409');
  await assert.rejects(db.query('delete from badge_catalog where badge_key=$1',[key]),e=>e.code==='23503');
 }
 await assert.rejects(db.query('select delete_catalog_badge($1,$2)',[id(2),'unused']),e=>e.code==='PT403');
 await db.exec('set role service_role');await db.exec("update badge_catalog set tr_title='Updated' where badge_key='unused'");
 await assert.rejects(db.exec("update badge_catalog set metadata_uri='ipfs://replacement' where badge_key='unused'"),e=>e.code==='42501');
 assert.equal((await db.query('select delete_catalog_badge($1,$2) result',[id(1),'unused'])).rows[0].result.badge_key,'unused');
 await assert.rejects(db.query('select delete_catalog_badge($1,$2)',[id(1),'unused']),e=>e.code==='PT404');
 // A new assignment after deletion fails even if an API validation was stale.
 await assert.rejects(db.query("insert into events(title,event_date,qr_token,badge_key)values('Race',now(),'qr','unused')"),e=>e.code==='23503');
 await db.exec('reset role');
 for(const role of ['anon','authenticated']){
  await db.exec('set role '+role);await assert.rejects(db.query('select delete_catalog_badge($1,$2)',[id(1),'event_badge']),e=>e.code==='42501');
  await assert.rejects(db.exec("update badge_catalog set tr_title='Bypass' where badge_key='event_badge'"),e=>e.code==='42501');await db.exec('reset role');
 }
 }finally{await db.close();}
});
