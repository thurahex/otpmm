import test from 'node:test'
import assert from 'node:assert/strict'
import {preferences,settingChange} from '../lib/directory.mjs'

test('legacy order flags are ignored and admins can disable live number purchases',()=>{
 assert.equal(preferences({}).orders,true)
 assert.equal(preferences({orders:false}).orders,true)
 assert.equal(preferences({buy:false}).orders,false)
 const f=new FormData();f.set('op','preferences');f.set('brand','otpmm')
 const off=settingChange(f,{})
 assert.equal(off.orders,false)
 f.set('buy','on')
 assert.equal(settingChange(f,{}).orders,true)
})
import {manage,methods,resolveTransfer} from '../lib/payments.mjs'
test('payment limits, stale instructions, disabling and removal',()=>{
 const f=new FormData()
 for(const [k,v] of Object.entries({op:'saveMethod',name:'Bank',account:'123',recipient:'Merchant',enabled:'on',min:'100',max:'500'}))f.set(k,v)
 const cfg=manage({deposits:true},f,'a')
 f.set('version','a')
 f.set('method','a')
 assert.equal(resolveTransfer(cfg,f,100).name,'Bank')
 assert.throws(()=>resolveTransfer(cfg,f,501))
 assert.throws(()=>resolveTransfer(cfg,f,99))
 assert.throws(()=>resolveTransfer({...cfg,deposits:false},f,100))
 f.delete('enabled')
 const disabled=manage(cfg,f,'b')
 assert.throws(()=>resolveTransfer(disabled,f,100))
 f.set('op','removeMethod')
 assert.throws(()=>manage(disabled,f,'c'))
 f.set('version','b')
 assert.equal(methods(manage(disabled,f,'c')).length,0)
})
test('settings preserve old transfer details',()=>{
 const f=new FormData()
 f.set('op','preferences')
 f.set('brand','otpmm')
 assert.equal(settingChange(f,{payment:'Bank'}).payment,'Bank')
})
