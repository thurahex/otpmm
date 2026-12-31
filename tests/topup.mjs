import test from 'node:test'
import assert from 'node:assert/strict'
import {methods,resolveTransfer,manage} from '../lib/payments.mjs'

test('customer top-ups enforce the MMK floor and higher method limits',()=>{
 const form=new FormData()
 form.set('version','legacy')
 const cfg={deposits:true,payment:'Transfer'}
 const [method]=methods(cfg)
 assert.equal(method.min,10000)
 assert.throws(()=>resolveTransfer(cfg,form,9999))
 assert.equal(resolveTransfer(cfg,form,10000).min,10000)
 const stored=min=>({...cfg,methods:[{...method,min}]})
 assert.throws(()=>resolveTransfer(stored(1),form,9999))
 assert.throws(()=>resolveTransfer(stored(20000),form,10000))
 assert.equal(methods({methods:[{...method,max:5000}]})[0].enabled,false)
 form.set('min','9999')
 form.set('max','100000')
 assert.throws(()=>manage(cfg,form,'new'),/Limits/)
})
