import {test} from 'node:test'
import assert from 'node:assert/strict'
import {change,keyOf,revised} from '../lib/adjust.mjs'
import {priceRow} from '../lib/quotes.mjs'
import {publicSettings} from '../lib/directory.mjs'
test('batch changes preserve markup, visibility and privacy',()=>{
 const key=keyOf('Thailand','Example'),edits={},settings={options:{edits,fx:{mode:'fixed',markup:10,currency:'USD',rate:100}}}
 const q=()=>priceRow({country:'Thailand',platform:'Example',raw:1},settings)
 edits[key]=change(undefined,'add',1)
 assert.equal(q().price,111)
 edits[key]=change(edits[key],'hide')
 assert.equal(q().visible,false)
 edits[key]=change(edits[key],'set',150)
 assert.equal(q().profit,50)
 edits[key]=change(edits[key],'reset')
 assert.equal(q().price,110)
 assert.equal(q().visible,false)
 edits[key]=change(edits[key],'show')
 assert.equal(q().visible,true)
 assert.equal(publicSettings(settings).options.edits,undefined)
 assert.equal(revised(110,100,{fixed:99}),null)
 assert.throws(()=>change({},'add',-1))
})
