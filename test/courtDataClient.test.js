'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createCourtDataClient } = require('../services/courtDataClient');

function registerTests(test, assert, factory) {
  const cnr = 'TEST010000012026';
  const key = 'fixture-key-not-real';
  const data = {courtCaseData:{cnr, caseStatus:'PENDING', nextHearingDate:'2026-12-20'}, entityInfo:{dateModified:'2026-12-01T00:00:00Z'}};
  const make = (fetchImpl, more = {}) => factory({apiKey:key,fetchImpl,timeoutSignal:()=>undefined,clock:()=> '2026-12-08T00:00:00Z',...more});
  const ok = data => ({ok:true,json:async()=>({data,meta:{request_id:'fixture'}})});
  test('CNR lookup uses documented URL and server token; preserves dates and source metadata',async()=>{
    const client = make(async (url, opts)=>{
      assert.equal(url,'https://webapi.ecourtsindia.com/api/partner/case/'+cnr);
      assert.equal(opts.method,'GET');
      assert.equal(opts.headers.Authorization,'Bearer '+key);
      assert.equal(opts.redirect,'error');
      return ok(data);
    });
    const r=await client.getCase(' '+cnr.toLowerCase()+' ');
    assert.equal(r.data.courtCaseData.nextHearingDate,'2026-12-20');
    assert.equal(r.data.entityInfo.dateModified,'2026-12-01T00:00:00Z');
    assert.equal(r.source,'ecourtsindia-partner');
    assert.equal(r.requestId,'fixture');
  });
  test('invalid CNR never sends a paid request',async()=>{const c=make(async()=>{throw new Error('must not fetch')});await assert.rejects(c.getCase('../test'),{code:'INVALID_CNR'});});
  test('missing key fails closed',async()=>{const c=make(async()=>{throw new Error('must not fetch')},{apiKey:''});await assert.rejects(c.getCase(cnr),{code:'NOT_CONFIGURED'});});
  test('wrong CNR response rejected',async()=>{const c=make(async()=>ok({courtCaseData:{cnr:'OTHER'}}));await assert.rejects(c.getCase(cnr),{code:'CASE_MISMATCH'});});
  test('404 means not indexed, not case disposed',async()=>{const c=make(async()=>({ok:false,status:404}));await assert.rejects(c.getCase(cnr),{code:'NOT_INDEXED',status:404});});
  test('rate limit is surfaced without retry',async()=>{let calls=0;const c=make(async()=>{calls++;return {ok:false,status:429}});await assert.rejects(c.getCase(cnr),{code:'PROVIDER_RATE_LIMIT'});assert.equal(calls,1);});
  test('provider errors do not leak request secrets',async()=>{const c=make(async()=>{throw new Error(key)});await assert.rejects(c.getCase(cnr),{code:'PROVIDER_UNAVAILABLE',message:'Court data provider request failed or returned invalid JSON.'});});
  test('malformed JSON envelope rejected',async()=>{const c=make(async()=>({ok:true,json:async()=>({unexpected:true})}));await assert.rejects(c.getCase(cnr),{code:'INVALID_RESPONSE'});});
  test('refresh is a separate explicit POST',async()=>{const c=make(async(url,o)=>{assert.equal(url,'https://webapi.ecourtsindia.com/api/partner/case/'+cnr+'/refresh');assert.equal(o.method,'POST');return ok({cnr,status:'QUEUED'});});assert.equal((await c.requestRefresh(cnr)).data.status,'QUEUED');});
  test('refresh status checks the correct CNR without re-requesting refresh',async()=>{const c=make(async(url,o)=>{assert.equal(url,'https://webapi.ecourtsindia.com/api/partner/case/bulk-refresh-status');assert.equal(o.method,'POST');assert.equal(o.body,JSON.stringify({cnrs:[cnr]}));return ok({results:[{cnr,status:'PENDING'}]});});assert.equal((await c.getRefreshStatus(cnr)).data.results[0].status,'PENDING');});
  test('refresh status mismatch fails closed',async()=>{const c=make(async()=>ok({results:[]}));await assert.rejects(c.getRefreshStatus(cnr),{code:'CASE_MISMATCH'});});
}

registerTests(test, assert, createCourtDataClient);
