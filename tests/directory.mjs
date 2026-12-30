import test from 'node:test'
import assert from 'node:assert/strict'
import {calculate,offer,settingChange,publicSettings} from '../lib/directory.mjs'
test('fixed profit and percentage markup use integer credits',()=>{
 assert.equal(calculate('800','200','fixed').price,1000)
 assert.equal(calculate('800','25','percent').price,1000)
 assert.equal(calculate(101,12.5,'percent').price,114)
 for(const args of [[1,-1,'fixed'],[1,0.5,'fixed'],[1000000,1,'percent'],['','1','fixed']])assert.equal(calculate(...args),null)
})
test('manual price overrides and supplier privacy',()=>{
 const form=new FormData()
 for(const [k,v] of Object.entries({op:'rule',source:'Manual',country:'Myanmar',platform:'Example',cost:'800',markup:'25',mode:'percent',enabled:'on'}))form.set(k,v)
 const options=settingChange(form,{})
 const title=options.rules[0].title
 const settings={options,price:500}
 assert.equal(offer(title,settings).price,1000)
 assert.equal(offer('Manual · Myanmar · example',settings).price,1000)
 assert.ok(offer(title,settings).visible)
 assert.ok(!offer('Manual · Myanmar · Unknown',settings).visible)
 assert.deepEqual(publicSettings(settings).options.rules,[{title,price:1000,enabled:true}])
 assert.throws(()=>settingChange(form,options))
 form.set('original',title);form.set('platform','New')
 assert.equal(settingChange(form,options).rules.length,1)
 options.hidden=['myanmar']
 assert.ok(!offer(title,settings).visible)
 options.hidden=[];options.five=false
 assert.ok(!offer('5SIM · Thailand · Demo',settings).visible)
 assert.equal(offer('PingOTP · Demo · Thailand',settings).country,'Thailand')
})
