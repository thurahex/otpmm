import test from 'node:test'
import assert from 'node:assert/strict'
import {buyActivation,cancelOrder,checkOrder,configured,finishOrder,profile,SupplierError} from '../lib/fivesim.mjs'

const reply=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json'}})
const order={id:123,phone:'+15550001111',operator:'any',product:'telegram',price:0.5,status:'PENDING',expires:'2026-12-30T20:00:00Z',sms:null,country:'england'}

test('supplier configuration fails closed without a usable key',()=>{
 assert.equal(configured({}),false)
 assert.equal(configured({FIVESIM_API_KEY:'short'}),false)
 assert.equal(configured({FIVESIM_API_KEY:'test-key-123'}),true)
})

test('purchase, check, finish and cancel use documented endpoints and headers',async()=>{
 const calls=[]
 const fake=async(url,init)=>{calls.push({url,init});return reply({...order,status:url.includes('/buy/')?'PENDING':url.includes('/check/')?'RECEIVED':url.includes('/finish/')?'FINISHED':'CANCELED'})}
 const options={key:'test-key-123',fetchImpl:fake}
 assert.equal((await buyActivation({country:'england',product:'telegram',maxPrice:0.5},options)).id,123)
 assert.equal((await checkOrder(123,options)).status,'RECEIVED')
 assert.equal((await finishOrder(123,options)).status,'FINISHED')
 assert.equal((await cancelOrder(123,options)).status,'CANCELED')
 assert.deepEqual(calls.map(x=>x.url),[
  'https://5sim.net/v1/user/buy/activation/england/any/telegram?maxPrice=0.5',
  'https://5sim.net/v1/user/check/123',
  'https://5sim.net/v1/user/finish/123',
  'https://5sim.net/v1/user/cancel/123'
 ])
 for(const call of calls){
  assert.equal(call.init.headers.Authorization,'Bearer test-key-123')
  assert.equal(call.init.headers.Accept,'application/json')
  assert.equal(call.init.method,'GET')
 }
})
test('purchase targets the selected delivery-rated operator',async()=>{
 let url=''
 await buyActivation({country:'usa',product:'tiktok',operator:'virtual51',maxPrice:.2},{key:'test-key-123',fetchImpl:async value=>{url=value;return reply(order)}})
 assert.equal(url,'https://5sim.net/v1/user/buy/activation/usa/virtual51/tiktok')
})

test('profile reports balance without exposing credentials',async()=>{
 const profileData=await profile({key:'test-key-123',fetchImpl:async url=>{assert.equal(url,'https://5sim.net/v1/user/profile');return reply({id:1,email:'private@example.test',balance:12.5,frozen_balance:1,rating:96})}})
 assert.deepEqual(profileData,{id:1,balance:12.5,frozen:1,rating:96})
})

test('definite rejection is separated from an ambiguous purchase outcome',async()=>{
 const fail=(status,data)=>async()=>reply(data,status)
 await assert.rejects(buyActivation({country:'england',product:'telegram'},{key:'test-key-123',fetchImpl:fail(400,{message:'no free phones'})}),e=>e.code==='NO_NUMBERS'&&!e.ambiguous)
 await assert.rejects(buyActivation({country:'england',product:'telegram'},{key:'test-key-123',fetchImpl:fail(400,{message:'not enough user balance'})}),e=>e.code==='BALANCE'&&!e.ambiguous)
 await assert.rejects(buyActivation({country:'england',product:'telegram'},{key:'test-key-123',fetchImpl:fail(401,{message:'Unauthorized'})}),e=>e.code==='AUTH'&&!e.ambiguous)
 await assert.rejects(buyActivation({country:'england',product:'telegram'},{key:'test-key-123',fetchImpl:fail(429,{message:'Too many requests'})}),e=>e.code==='RATE_LIMIT'&&!e.ambiguous)
 await assert.rejects(buyActivation({country:'england',product:'telegram'},{key:'test-key-123',fetchImpl:fail(500,{message:'internal error'})}),e=>e.ambiguous)
 await assert.rejects(buyActivation({country:'england',product:'telegram'},{key:'test-key-123',fetchImpl:async()=>{throw Error('socket closed')}}),e=>e instanceof SupplierError&&e.code==='NETWORK'&&e.ambiguous)
})

test('plain-text and malformed supplier replies fail safely',async()=>{
 await assert.rejects(buyActivation({country:'england',product:'telegram'},{key:'test-key-123',fetchImpl:async()=>new Response('no free phones',{status:200})}),e=>e.code==='NO_NUMBERS'&&!e.ambiguous)
 await assert.rejects(buyActivation({country:'england',product:'telegram'},{key:'test-key-123',fetchImpl:async()=>reply({status:'PENDING'})}),e=>e.code==='BAD_RESPONSE'&&e.ambiguous)
 await assert.rejects(checkOrder('../profile',{key:'test-key-123',fetchImpl:async()=>reply(order)}),/Invalid supplier order id/)
 await assert.rejects(buyActivation({country:'../x',product:'telegram'},{key:'test-key-123',fetchImpl:async()=>reply(order)}),/Invalid supplier purchase selection/)
})
