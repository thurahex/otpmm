import test from 'node:test'
import assert from 'node:assert/strict'
import {preferences,settingChange} from '../lib/directory.mjs'

test('old order settings cannot spend MMK',()=>{
 assert.equal(preferences({orders:true}).orders,false)
})
test('manual transfer instructions are optional, trimmed and bounded',()=>{
 const form=new FormData()
 form.set('op','preferences')
 form.set('brand','otpmm')
 form.set('deposits','on')
 assert.equal(settingChange(form,{}).payment,'')
 form.set('payment','  Bank transfer  ')
 assert.equal(settingChange(form,{}).payment,'Bank transfer')
 form.set('payment','x'.repeat(181))
 assert.throws(()=>settingChange(form,{}))
})
