import {randomBytes} from 'node:crypto'
import {cookies} from 'next/headers'
import {current,database,hash} from '../../../lib/cloud.mjs'

const reply=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}})
const denied=()=>reply({error:'Unauthorized'},401)
export async function POST(req){
 if(req.headers.get('content-type')?.split(';')[0]!=='application/json'||Number(req.headers.get('content-length'))>4096)return denied()
 const body=await req.json().catch(()=>null)
 if(!body||typeof body.op!=='string')return denied()
 const {op,code,push}=body
 const token=req.headers.get('authorization')?.match(/^Bearer ([\w-]{43})$/)?.[1]
 const web=['issue','revoke','finish','dismiss'].includes(op)
 if(web&&(req.headers.get('origin')!==new URL(req.url).origin||req.headers.get('sec-fetch-site')==='cross-site'))return denied()
 if(!web&&!token&&!['pair','google'].includes(op))return denied()
 if(op==='google'&&(!/^[a-f0-9]{64}$/.test(body.verifier||'')||!/^[a-f0-9]{64}$/.test(code||'')))return denied()
 if(op==='pair'&&!/^[a-f0-9]{24}$/.test(String(code)))return denied()
 if(push!=null&&(typeof push!=='string'||!/^[-\w:]{30,2048}$/.test(push)))return denied()
 const recovery=op==='google'&&body.deviceKey!=null
 if(recovery&&(typeof body.deviceKey!=='string'||!/^[-\w]{43}$/.test(body.deviceKey)))return denied()
 const sql=await database()
 if(web){
  const user=await current(sql,(await cookies()).get('otp_session')?.value)
  if(!user)return denied()
  if(op==='dismiss'){(await cookies()).delete('otp_return');return reply({ok:true})}
  if(op==='revoke'){
   await sql`DELETE FROM otpmm.mobile WHERE uid=${user.id}`
   return reply({ok:true})
  }
  if(op==='finish'){
   const jar=await cookies(),challenge=jar.get('otp_return')?.value
   if(!/^[a-f0-9]{64}$/.test(challenge||''))return denied()
   const secret=randomBytes(32).toString('hex')
   await sql`INSERT INTO otpmm.mobile(uid,pair,pair_until) VALUES(${user.id},${hash('android:'+secret+':'+challenge)},now()+interval '2 minutes')
     ON CONFLICT(uid) DO UPDATE SET pair=excluded.pair,pair_until=excluded.pair_until`
   jar.delete('otp_return')
   return reply({code:secret,challenge})
  }
  const secret=randomBytes(12).toString('hex')
  await sql`INSERT INTO otpmm.mobile(uid,pair,pair_until) VALUES(${user.id},${hash(secret)},now()+interval '5 minutes')
    ON CONFLICT(uid) DO UPDATE SET pair=excluded.pair,pair_until=excluded.pair_until`
  return reply({code:secret})
 }
 if(op==='pair'||op==='google'){
  const digest=op==='google'?hash('android:'+code+':'+hash(body.verifier)):hash(String(code))
  const key=recovery?body.deviceKey:randomBytes(32).toString('base64url')
  const [row]=await sql`UPDATE otpmm.mobile d SET pair=NULL,pair_until=NULL,device=${hash(key)},expires=now()+interval '30 days',
   push=${push||null},cursor_id=(SELECT coalesce(max(id),0) FROM otpmm.notifications)
   FROM otpmm.members m WHERE d.uid=m.id AND m.active AND d.pair=${digest} AND d.pair_until>now() RETURNING d.uid`
  if(row)return reply({token:key})
  // A lost HTTP response can leave the handoff consumed. Prove possession of
  // the already registered session key without reissuing or extending it.
  if(recovery){
   const [existing]=await sql`SELECT 1 FROM otpmm.mobile d JOIN otpmm.members m ON m.id=d.uid
    WHERE m.active AND d.device=${hash(key)} AND d.expires>now()`
   if(existing)return reply({token:key})
  }
  return denied()
 }
 if(op==='logout'){
  await sql`DELETE FROM otpmm.mobile WHERE device=${hash(token)}`
  return reply({ok:true})
 }
 if(!['sync','push'].includes(op))return denied()
 const [user]=op==='sync'?await sql`SELECT d.uid FROM otpmm.mobile d JOIN otpmm.members m ON m.id=d.uid WHERE m.active AND d.device=${hash(token)} AND d.expires>now()` : await sql`UPDATE otpmm.mobile d SET push=${push||null}
 FROM otpmm.members m WHERE d.uid=m.id AND m.active AND d.device=${hash(token)} AND d.expires>now() RETURNING d.uid`
 if(!user)return denied()
 if(op==='push')return reply({ok:true})
 const [data]=await sql`SELECT (SELECT coalesce(sum(amount),0) FROM otpmm.entries WHERE uid=${user.uid}) AS balance,
 (SELECT json_agg(e) FROM (SELECT amount,reason,created FROM otpmm.entries WHERE uid=${user.uid} ORDER BY id DESC LIMIT 30) e) AS ledger,
 (SELECT json_agg(n) FROM (SELECT id,body,created FROM otpmm.notifications WHERE NOT staff AND (uid IS NULL OR uid=${user.uid}) ORDER BY id DESC LIMIT 30) n) AS inbox`
 return reply({balance:String(data.balance),inbox:data.inbox||[],ledger:data.ledger||[]})
}
