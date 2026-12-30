import test from 'node:test'
import assert from 'node:assert/strict'
import sharp from 'sharp'
import {connect} from '../lib/store.mjs'
import {receiptKey,uploadReceipt} from '../lib/receipts.mjs'

test('private receipts, upload recovery and quota',async t=>{
 const db=connect(':memory:')
 t.after(()=>db.close())
 const owner=db.auth('owner@example.test','test-password',true)
 const other=db.auth('other@example.test','test-password',true)
 db.act(owner,'deposit',{title:'TEST123',amount:100})
 const png=await sharp({create:{width:12,height:12,channels:3,background:'white'}}).png().toBuffer()
 const file=new File([png],'test.png')
 const methods=[]
 const fail=async method=>{methods.push(method);if(method==='PUT')throw Error('offline')}
 await assert.rejects(uploadReceipt(db,other,1,file,fail))
 await assert.rejects(uploadReceipt(db,owner,1,new File(['invalid'],'fake.jpg'),fail))
 await assert.rejects(uploadReceipt(db,owner,1,file,fail),/offline/)
 assert.deepEqual(methods,['PUT','DELETE'])
 await uploadReceipt(db,owner,1,file,async(method,key,data)=>{
  assert.equal((await sharp(data).metadata()).format,'webp')
 })
 assert.ok(receiptKey(db,owner,1))
 assert.equal(receiptKey(db,other,1),undefined)
 db.run('UPDATE users SET admin=1 WHERE id=2')
 assert.equal(receiptKey(db,other,1),receiptKey(db,owner,1))
 await assert.rejects(uploadReceipt(db,owner,1,file,fail),/UNIQUE/)
 db.act(owner,'deposit',{title:'TEST456',amount:100})
 db.run('UPDATE receipts SET bytes=8000000000')
 await assert.rejects(uploadReceipt(db,owner,2,file,fail),/Storage limit/)
})
