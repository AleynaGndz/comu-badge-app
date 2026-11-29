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
      for(const method of ['select','insert','eq','order','single','maybeSingle']) q[method]=(...args)=>{call.operations.push([method,...args]);return q;};
      q.then=(resolve,reject)=>Promise.resolve(results.shift() ?? {data:null,error:null}).then(resolve,reject);
      return q;
    },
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
  const h=harness({results:[{data:[record],error:null},{data:record,error:null},{data:null,error:null}]});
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
