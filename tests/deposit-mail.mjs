import test from 'node:test'
import assert from 'node:assert/strict'
import {notifyDeposit} from '../lib/deposit-mail.mjs'
test('deposit alert retries with the same key and a review-only admin link',async()=>{
 const calls=[]
 const ok=await notifyDeposit({id:123,uid:4,amount:5000},{RESEND_API_KEY:'mock'},async(url,req)=>{
  calls.push(req)
  return new Response(null,{status:calls.length===1?503:200})
 })
 assert.ok(ok)
 assert.equal(calls.length,2)
 assert.equal(calls[0].headers['Idempotency-Key'],calls[1].headers['Idempotency-Key'])
 const msg=JSON.parse(calls[0].body)
 assert.deepEqual(msg.to,['thurahex@gmail.com'])
 assert.match(msg.text,/section=deposit&search=123&view=123/)
 assert.match(msg.subject,/5,000 MMK/)
})