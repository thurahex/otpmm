import test from 'node:test'
import assert from 'node:assert/strict'
import {checkCharge} from '../lib/charge.mjs'
import {publicSettings} from '../lib/directory.mjs'
test('charge validation rejects stale prices and insufficient balances',()=>{
 assert.equal(checkCharge(500,500,499),'INSUFFICIENT_FUNDS')
 assert.equal(checkCharge(500,500,500),null)
 assert.equal(checkCharge(500,501,999),'PRICE_CHANGED')
 for(const price of [NaN,-1,0,1.5,1000001])assert.equal(checkCharge(price,price,999),'UNAVAILABLE')
})
test('private settings never pass through to client',()=>{
 const options={apiKey:'sensitive',supplier:{balance:'sensitive'},methods:['sensitive'],rules:[{title:'Manual · Test · Example',cost:'sensitive',price:20,enabled:true}]}
 const out=publicSettings({price:15,options})
 assert.ok(!JSON.stringify(out).includes('sensitive'))
 assert.equal(out.options.rules[0].price,20)
})