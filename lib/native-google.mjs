import {createRemoteJWKSet,jwtVerify} from 'jose'
import {createHash} from 'node:crypto'

const keys=createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'),{timeoutDuration:7000})
export async function googleIdentity(token,proof,keySet=keys,audience=process.env.GOOGLE_CLIENT_ID){
 if(!audience||typeof token!=='string'||token.length>6500||typeof proof!=='string'||!/^[a-f0-9]{64}$/.test(proof))throw Error('Invalid input')
 const {payload:p}=await jwtVerify(token,keySet,{
  algorithms:['RS256'],issuer:['accounts.google.com','https://accounts.google.com'],audience,
  requiredClaims:['exp','iat','sub','nonce','email'],maxTokenAge:300,clockTolerance:10
 })
 if(p.email_verified!==true||!p.sub||typeof p.email!=='string'||!p.email||
    p.nonce!==createHash('sha256').update(proof).digest('hex'))throw Error('Invalid identity')
 return {email:p.email.toLowerCase(),identity:'google:'+p.sub}
}
