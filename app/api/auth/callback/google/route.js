import {NextResponse} from 'next/server'
import {database,googleLogin,origin,cookieOptions} from '../../../../../lib/cloud.mjs'
export async function GET(req){
 const home=origin()
 const params=req.nextUrl.searchParams
 const [state,verifier]=(req.cookies.get('otp_google')?.value||'').split('.')
 try{
  if(!state||!verifier||params.get('state')!==state||!params.get('code'))throw Error()
  const token=await fetch('https://oauth2.googleapis.com/token',{method:'POST',cache:'no-store',signal:AbortSignal.timeout(10000),body:new URLSearchParams({
   client_id:process.env.GOOGLE_CLIENT_ID,client_secret:process.env.GOOGLE_CLIENT_SECRET,code:params.get('code'),redirect_uri:home+'/api/auth/callback/google',grant_type:'authorization_code',code_verifier:verifier})})
  if(!token.ok)throw Error()
  const {access_token}=await token.json()
  const profile=await fetch('https://openidconnect.googleapis.com/v1/userinfo',{headers:{Authorization:'Bearer '+access_token},cache:'no-store',signal:AbortSignal.timeout(10000)})
  if(!profile.ok)throw Error()
  const sid=await googleLogin(await database(),await profile.json())
  const res=NextResponse.redirect(home+'/portal')
  res.cookies.delete('otp_google')
  res.cookies.set('otp_session',sid,cookieOptions)
  return res
 }catch{
  const res=NextResponse.redirect(home+'/portal?error=google')
  res.cookies.delete('otp_google')
  return res
 }
}
