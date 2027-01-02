import {test} from 'node:test'
import assert from 'node:assert/strict'
import {preview} from '../lib/notification-preview.mjs'
test('notification content and destinations',()=>{
 const event=body=>preview({id:12,body})
 const payment=event('Deposit #8 · approved · 10000 MMK')
 assert.equal(payment.page,'wallet')
 assert.equal(payment.summary,'10,000 MMK · approved')
 assert.equal(event('Order #7 · Refunded · 1500 MMK').ref,'7')
 assert.equal(event('Order #7 · SMS received · 1500 MMK').page,'orders')
 assert.equal(event('New reply · Ticket #42').ref,'42')
 assert.equal(event('Ticket #5 · closed').page,'support')
 assert.match(event('Announcement · Closed today').summary,/Closed today/)
 assert.doesNotMatch(JSON.stringify(event('Announcement · Call +959123456789')),/912345/)
 assert.doesNotMatch(JSON.stringify(event('Private message 123456')),/123456|Private message/)
})