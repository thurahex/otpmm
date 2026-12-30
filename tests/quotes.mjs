import test from 'node:test'
import assert from 'node:assert/strict'
import {rateConfig,priceRow,flatten,customerTitle,internalTitle} from '../lib/quotes.mjs'
import {publicSettings} from '../lib/directory.mjs'
const row={country:'Thailand',platform:'example',raw:0.125}
const settings={options:{fx:{rate:4500,currency:'USD',markup:20,mode:'percent'}}}
test('cheapest available supplier and conversion before markup',()=>{
 const table=flatten({thailand:{example:{a:{cost:.05,count:0},b:{cost:.25,count:6},c:{cost:.125,count:2}}}})
 assert.equal(table.length,1)
 assert.equal(table[0].raw,.125)
 const p=priceRow(row,settings)
 assert.equal(p.cost,563)
 assert.equal(p.profit,113)
 assert.equal(p.price,676)
 assert.equal(priceRow(row,{options:{}}),null)
 assert.equal(priceRow({...row,currency:'RUB'},settings),null)
})
test('feed avoids cheap operators with very low delivery rates',()=>{
 const table=flatten({usa:{tiktok:{
  virtual8:{cost:.17,count:11654,rate:1.24},
  virtual51:{cost:.2,count:94055,rate:37.5},
  virtual63:{cost:.2195,count:858,rate:57.14},
  virtual28:{cost:.258,count:34390,rate:38.1}
 }}})
 assert.equal(table.length,1)
 assert.equal(table[0].operator,'virtual51')
 assert.equal(table[0].raw,.2)
 assert.equal(table[0].rate,37.5)
 const unrated=flatten({x:{y:{a:{cost:.1,count:100},b:{cost:.2,count:100}}}})
 assert.equal(unrated[0].operator,'a')
})
test('override uses current cost, private amounts stay private',()=>{
 const title='5SIM · Thailand · example'
 const options={...settings.options,rules:[{title,enabled:true,mode:'fixed',markup:50,cost:90,profit:50}]}
 assert.equal(priceRow(row,{options}).price,613)
 assert.equal(priceRow({...row,raw:.2},{options}).price,950)
 const output=JSON.stringify(publicSettings({options:{...options,supplier:{connected:true,balance:987654}}}))
 assert.doesNotMatch(output,/5SIM|markup|profit|4500|cost|987654/)
 assert.equal(internalTitle(customerTitle(title)),title)
})
test('invalid exchange and fractional fixed markup rejected',()=>{
 const f=new FormData()
 for(const [k,v] of Object.entries({currency:'USD',mode:'fixed',rate:'4500',markup:'50'}))f.set(k,v)
 assert.equal(rateConfig(f).rate,4500)
 f.set('markup','0.1');assert.throws(()=>rateConfig(f))
 f.set('markup','10');f.set('rate','0');assert.throws(()=>rateConfig(f))
})
