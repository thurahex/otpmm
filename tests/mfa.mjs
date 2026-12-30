import test from 'node:test'
import assert from 'node:assert/strict'
import QRCode from 'qrcode'
import {base32Encode,generateSecret,provisioningUri,totpCode,verifyTotp} from '../lib/totp.mjs'
import {current} from '../lib/cloud.mjs'

test('TOTP matches the RFC 6238 SHA-1 vector and rejects replay',()=>{
 const secret=base32Encode(Buffer.from('12345678901234567890'))
 assert.equal(secret,'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ')
 assert.equal(totpCode(secret,{time:59000,digits:8}),'94287082')
 const step=verifyTotp(secret,'94287082',{time:59000,digits:8,window:0})
 assert.equal(step,1)
 assert.equal(verifyTotp(secret,'94287082',{time:59000,digits:8,window:0,lastStep:step}),null)
 assert.equal(verifyTotp(secret,'00000000',{time:59000,digits:8,window:0}),null)
})

test('generated secrets are valid and provisioning URIs are scoped',()=>{
 const secret=generateSecret()
 assert.match(secret,/^[A-Z2-7]{32}$/)
 const code=totpCode(secret,{time:1700000000000})
 assert.match(code,/^\d{6}$/)
 assert.equal(verifyTotp(secret,code,{time:1700000000000}),Math.floor(1700000000/30))
 const uri=provisioningUri({secret,email:'owner@example.test'})
 assert.match(uri,/^otpauth:\/\/totp\/otpmm%3Aowner%40example\.test\?/)
 assert.match(uri,/issuer=otpmm/)
 assert.match(uri,/algorithm=SHA1/)
})

test('the provisioning URI renders as a scannable SVG QR code',async()=>{
 const uri=provisioningUri({secret:generateSecret(),email:'owner@example.test'})
 const svg=await QRCode.toString(uri,{type:'svg',errorCorrectionLevel:'M',margin:1,width:220})
 assert.match(svg,/^<svg[^>]+viewBox=/)
 assert.match(svg,/<path/)
})

test('administrator sessions require the MFA flag in addition to the admin identity',async()=>{
 const previous=process.env.ADMIN_EMAIL
 process.env.ADMIN_EMAIL='owner@example.test'
 try{
  let row={id:1,email:'owner@example.test',identity:'google:1',mfa:false}
  const sql=async()=>[row]
  assert.equal((await current(sql,'token')).admin,false)
  row={...row,mfa:true}
  assert.equal((await current(sql,'token')).admin,true)
  row={...row,identity:'local:owner@example.test',mfa:true}
  assert.equal((await current(sql,'token')).admin,false)
 }finally{
  if(previous===undefined)delete process.env.ADMIN_EMAIL
  else process.env.ADMIN_EMAIL=previous
 }
})
