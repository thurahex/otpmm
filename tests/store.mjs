import test from 'node:test'
import assert from 'node:assert/strict'
import {connect} from '../lib/store.mjs'
test('wallet, authorization, retries, suspension',()=>{
 const d=connect(':memory:')
 const a=d.auth('a@example.org','test-password1',true), b=d.auth('b@example.org','test-password2',true)
 d.run('UPDATE users SET admin=1 WHERE id=1')
 const id={id:1},pay={title:'REF123',amount:900},buy={id:1,key:'a',amount:500}
 d.act(b,'deposit',pay)
 assert.throws(()=>d.act(b,'deposit',pay))
 assert.throws(()=>d.act(b,'approve',id))
 assert.throws(()=>d.act(b,'buy',buy))
 d.act(a,'approve',id)
 assert.throws(()=>d.act(a,'approve',id))
 d.act(b,'buy',buy)
 assert.equal(d.balance(2),400)
 d.act(a,'refund',{id:2})
 assert.throws(()=>d.act(a,'refund',{id:2}))
 assert.throws(()=>d.act(b,'buy',buy))
 assert.equal(d.balance(2),900)
 d.act(b,'ticket',{title:'Help'})
 d.act(a,'reply',{id:3,title:'Hello'})
 d.act(a,'toggle',{id:2})
 assert.equal(d.user(b),undefined)
 d.close()
})
