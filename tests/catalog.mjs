import test from 'node:test'
import assert from 'node:assert/strict'
import {catalog} from '../catalog/api/catalog.mjs'
test('catalog scope and normalization',async()=>{
 const fake=data=>async()=>Response.json(data)
 assert.equal((await catalog('pingotp','',fake({}),'' )).status,'setup')
 assert.equal((await catalog('pingotp','1',fake({ok:true,data:{countries:[{id:3,name:'Myanmar'}]}}),'test')).items[0].name,'Myanmar')
 assert.equal((await catalog('5sim','myanmar',fake({example:{Qty:12,Category:'activation'}}))).items[0].stock,12)
 await assert.rejects(catalog('5sim','../x'))
})
