import {preview} from './notification-preview.mjs'
import {createSign,createHash} from 'node:crypto'
const encode=x=>Buffer.from(JSON.stringify(x)).toString('base64url')
async function access(account){
 const iat=Math.floor(Date.now()/1000),aud='https://oauth2.googleapis.com/token'
 const claims={iss:account.client_email,scope:'https://www.googleapis.com/auth/firebase.messaging',aud,iat,exp:iat+3500}
 const payload=encode({alg:'RS256',typ:'JWT'})+'.'+encode(claims)
 const assertion=payload+'.'+createSign('RSA-SHA256').update(payload).sign(account.private_key,'base64url')
 const res=await fetch(aud,{method:'POST',body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion}),signal:AbortSignal.timeout(5000)})
 if(!res.ok)throw Error()
 return (await res.json()).access_token
}
export async function deliver(sql){
 if(!process.env.FCM_SERVICE_ACCOUNT)return
 try{
  const targets=await sql`SELECT d.uid,d.push,d.device,d.cursor_id,n.latest,n.events FROM otpmm.mobile d
    JOIN otpmm.members m ON d.uid=m.id AND m.active
    CROSS JOIN LATERAL (SELECT max(id) AS latest,json_agg(recent ORDER BY recent.id) AS events FROM (SELECT id,body FROM otpmm.notifications
      WHERE NOT staff AND (uid IS NULL OR uid=d.uid) AND id>d.cursor_id ORDER BY id DESC LIMIT 6) recent) n
    WHERE d.push IS NOT NULL AND d.expires>now() AND n.latest IS NOT NULL`
  if(!targets.length)return
  const account=JSON.parse(process.env.FCM_SERVICE_ACCOUNT),bearer=await access(account)
  const url='https://fcm.googleapis.com/v1/projects/'+encodeURIComponent(account.project_id)+'/messages:send'
  async function send(d){
   const events=d.events.map(preview)
   while(events.length>1&&Buffer.byteLength(JSON.stringify(events))>3000)events.shift()
   const tag=createHash('sha256').update(d.device).digest('hex').slice(0,24)
   const message={token:d.push,data:{event:'inbox',events:JSON.stringify(events),tag},android:{priority:'HIGH',ttl:'3600s'}}
   const res=await fetch(url,{method:'POST',headers:{Authorization:'Bearer '+bearer,'Content-Type':'application/json'},body:JSON.stringify({message}),signal:AbortSignal.timeout(5000)})
   if(res.ok)await sql`UPDATE otpmm.mobile SET cursor_id=greatest(cursor_id,${d.latest}::bigint) WHERE uid=${d.uid} AND push=${d.push} AND device=${d.device}`
   else if((await res.json()).error?.details?.some(x=>x.errorCode==='UNREGISTERED'))
    await sql`UPDATE otpmm.mobile SET push=NULL WHERE uid=${d.uid} AND push=${d.push} AND device=${d.device}`
   else console.warn('Mobile push rejected',res.status)
  }
  for(let i=0;i<targets.length;i+=12)await Promise.all(targets.slice(i,i+12).map(d=>send(d).catch(()=>console.warn('Mobile push deferred'))))
 }catch{console.warn('Mobile push unavailable')}
}
