import test from 'node:test'
import assert from 'node:assert/strict'
import {blocked} from '../lib/inbox.mjs'
test('emergency pause keeps support, reads and reviews available',()=>{
 for(const op of ['deposit','order','saved']){
  assert.ok(blocked({paused:true},op))
  assert.equal(blocked({paused:false},op),false)
 }
 for(const op of ['ticket','reply','approve','reject','read','service'])assert.equal(blocked({paused:true},op),false)
})
