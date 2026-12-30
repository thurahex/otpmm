import test from 'node:test'
import assert from 'node:assert/strict'
import {googleLogin,isAdmin,hash,random,current,passwordLogin} from '../lib/cloud.mjs'
import {configured} from '../lib/receipts.mjs'
test('only a verified Google identity can receive admin access',async()=>{
 const admin='owner@example.test'
 assert.equal(isAdmin({identity:'local:'+admin,email:admin},admin),false)
 assert.equal(isAdmin({identity:'google:123',email:admin},admin),true)
 assert.equal(isAdmin({identity:'google:123',email:admin},''),false)
 await assert.rejects(googleLogin(null,{sub:'1',email:admin,email_verified:false}),/Unverified/)
 assert.equal(await current(null,''),null)
})
test('password registration, authentication and session token storage',async()=>{
 let member,session
 function sql(strings,...p){
  const query=strings.join('?')
  if(query.includes('otpmm.limits'))return [{n:1}]
  if(query.includes('SELECT * FROM otpmm.members'))return member?[member]:[]
  if(query.includes('INSERT INTO otpmm.members'))return [member={id:5,active:true,password:p[2]}]
  if(query.includes('INSERT INTO otpmm.sessions'))session=p[0]
  return []
 }
 sql.transaction=async rows=>rows
 const email='person@example.test',password=random()
 await passwordLogin(sql,email,password,true)
 assert.ok(!member.password.includes(password))
 const token=await passwordLogin(sql,email,password,false)
 assert.equal(session,hash(token))
 await assert.rejects(passwordLogin(sql,email,random(),false))
})
test('S3 credentials can be used without a REST token',()=>{
 const env={R2_ACCOUNT_ID:'a'.repeat(32),R2_BUCKET_NAME:'otpmm-storage',R2_ACCESS_KEY_ID:'test'}
 assert.equal(configured(env),false)
 assert.equal(configured({...env,R2_SECRET_ACCESS_KEY:'test'}),true)
})
