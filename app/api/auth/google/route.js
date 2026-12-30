import {NextResponse} from 'next/server'
import {random,origin,cookieOptions} from '../../../../lib/cloud.mjs'
import {createHash} from 'node:crypto'
export function GET(){
 const home=origin()
 if(!process.env.GOOGLE_CLIENT_ID||!process.env.GOOGLE_CLIENT_SECRET)return NextResponse.redirect(home+'/portal?error=google')
 const state=random(),verifier=random()
 const params=new URLSearchParams({client_id:process.env.GOOGLE_CLIENT_ID,redirect_uri:home+'/api/auth/callback/google',response_type:'code',scope:'openid email',state,code_challenge_method:'S256',code_challenge:createHash('sha256').update(verifier).digest('base64url')})
 const response=NextResponse.redirect('https://accounts.google.com/o/oauth2/v2/auth?'+params)
 response.cookies.set('otp_google',state+'.'+verifier,{...cookieOptions,maxAge:600})
 return response
}
