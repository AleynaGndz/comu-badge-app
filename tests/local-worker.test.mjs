import {test} from 'node:test';import assert from 'node:assert/strict';
import {workerUrl,tick} from '../scripts/local-worker.mjs';

test('local scheduler refuses external hosts, credentials, query strings and non-worker paths',()=>{
 for(const value of ['https://example.com/api/internal/jobs','http://127.0.0.1.evil.test/api/internal/jobs','http://user:pass@localhost:3000/api/internal/jobs','http://localhost:3000/api/internal/jobs?token=x','http://localhost:3000/api/users'])assert.throws(()=>workerUrl(value));
 assert.equal(workerUrl(),'http://127.0.0.1:3000/api/internal/jobs');
});
test('local scheduler authenticates each request, disables redirects and emits only validated aggregates',async()=>{
 const result=await tick({secret:'private',fetchImpl:async(url,options)=>{
 assert.equal(url,'http://127.0.0.1:3000/api/internal/jobs');assert.equal(options.headers.Authorization,'Bearer private');assert.equal(options.redirect,'manual');
 return Response.json({success:true,processed:2,done:1,retrying:1,needs_review:0,secret:'must not leak'});
 }});
 assert.deepEqual(result,{processed:2,done:1,retrying:1,needs_review:0});
 await assert.rejects(tick({secret:'private',fetchImpl:async()=>new Response('',{status:503})}),/http_503/);
 await assert.rejects(tick({secret:'private',fetchImpl:async()=>Response.json({success:true,processed:1})}),/invalid_response/);
});
