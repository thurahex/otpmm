import test from 'node:test'
import assert from 'node:assert/strict'
import {normalizeOrder,normalizeSms,transitionFor,withActualCost} from '../lib/orders.mjs'

const raw={id:42,phone:'+15550002222',status:'PENDING',price:0.2,expires:'2026-12-30T20:00:00Z',sms:[]}
test('supplier order normalization limits stored SMS metadata',()=>{
 const order=normalizeOrder({...raw,sms:[{sender:'Bank',text:'x'.repeat(3000),code:1234,date:'2026-12-30T19:00:00Z'},null]})
 assert.equal(order.id,'42')
 assert.equal(order.sms.length,1)
 assert.equal(order.sms[0].code,'1234')
 assert.equal(order.sms[0].text.length,2000)
 assert.equal(normalizeSms(null).length,0)
})

test('supplier statuses map to safe customer lifecycle transitions',()=>{
 const sms=[{sender:'Bank',text:'Code 1234',code:'1234',date:'2026-12-30T19:00:00Z'}]
 const state=(status,list=[])=>transitionFor({status,sms:list})
 assert.deepEqual([state('PENDING').state,state('PENDING').refund],[ 'waiting',false])
 assert.deepEqual([state('RECEIVED',sms).state,state('RECEIVED').state],['received','waiting'])
 assert.equal(state('FINISHED',sms).state,'completed')
 assert.deepEqual([state('CANCELED').state,state('CANCELED').refund],['refunded',true])
 assert.deepEqual([state('TIMEOUT').state,state('TIMEOUT').refund],['refunded',true])
 assert.deepEqual([state('TIMEOUT',sms).state,state('TIMEOUT',sms).refund],['received',false])
 assert.deepEqual([state('BANNED').state,state('BANNED').refund],['banned',false])
 assert.equal(state('BANNED',sms).state,'received')
 assert.equal(state('NEW_STATUS').state,'review')
})

test('actual supplier price replaces quoted cost without changing the sale price',()=>{
 const quote={price:676,cost:563,profit:113,rate:4500,currency:'USD',raw:0.125,markup:20,mode:'percent'}
 const changed=withActualCost(quote,{price:0.2})
 assert.equal(changed.cost,900)
 assert.equal(changed.quotedCost,563)
 assert.equal(changed.profit,-224)
 assert.equal(changed.price,676)
 assert.equal(changed.supplierPrice,0.2)
 assert.equal(withActualCost(quote,{price:0}).cost,563)
})
