'use server'
import {cookies} from 'next/headers'
import {redirect} from 'next/navigation'
import {database,session,cookieOptions,limit} from '../../lib/cloud.mjs'
import {verifyMfaChallenge,verifyRecoveryChallenge,cancelMfaChallenge} from '../../lib/mfa.mjs'

export async function verifyMfa(form){
 const jar=await cookies(),token=jar.get('otp_mfa')?.value
 let next='/admin'
 try{
  if(!token)throw Error('Missing challenge')
  const sql=await database()
  await limit(sql,'mfa:'+token,20)
  const result=String(form.get('op')||'code')==='recovery'
   ?await verifyRecoveryChallenge(sql,token,String(form.get('recovery')||''))
   :await verifyMfaChallenge(sql,token,String(form.get('code')||''))
  if(!result.ok){
   next='/mfa?error='+encodeURIComponent(result.error||'invalid')
  }else{
   const sid=await session(sql,result.user,true)
   jar.set('otp_session',sid,cookieOptions)
   jar.delete('otp_mfa')
   next='/admin'
  }
 }catch{
  next='/mfa?error=retry'
 }
 redirect(next)
}

export async function cancelMfa(){
 const jar=await cookies(),token=jar.get('otp_mfa')?.value
 try{
  if(token)await cancelMfaChallenge(await database(),token)
 }catch{}
 jar.delete('otp_mfa')
 redirect('/portal?tab=signin')
}
