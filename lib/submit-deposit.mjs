import {createHash,randomUUID} from 'node:crypto'
import {configured,compressReceipt,object} from './receipts.mjs'
import {resolveTransfer} from './payments.mjs'
import {hash,limit} from './cloud.mjs'

export async function submitDeposit({sql,settings,cfg,uid,amount,version,file,token,mobile=false}){
 if(cfg.paused||!cfg.deposits||!configured())return {status:503}
 let method
 try{method=resolveTransfer(cfg,new Map([['version',version]]),amount)}catch{return {status:422}}
 if(!file?.size)return {status:400}
 await limit(sql,'receipt:'+uid,8)
 let bytes
 try{bytes=await compressReceipt(file)}catch{return {status:413}}
 // A normalized receipt can back only one submitted payment, including retries.
 const request='live:deposit:receipt:'+createHash('sha256').update(bytes).digest('hex')
 const receipt=randomUUID()+'.webp'
 const title='Top-up · '+method.name
 let rows
 try{
  await object('PUT',receipt,bytes)
  const insert=sql`INSERT INTO otpmm.activity(uid,kind,title,amount,state,request,quote,receipt)
   SELECT ${uid},'deposit',${title},${amount},'pending',${request},${JSON.stringify({method})}::jsonb,${receipt}
   FROM otpmm.settings WHERE id=1 AND options=${JSON.stringify(settings.options)}::jsonb
   AND EXISTS(SELECT 1 FROM otpmm.members m WHERE m.id=${uid} AND m.active AND CASE WHEN ${mobile}::boolean
    THEN EXISTS(SELECT 1 FROM otpmm.mobile d WHERE d.uid=m.id AND d.device=${hash(token)} AND d.expires>now())
    ELSE EXISTS(SELECT 1 FROM otpmm.sessions s WHERE s.uid=m.id AND s.token=${hash(token)} AND s.expires>now()) END)
   AND (SELECT count(*) FROM otpmm.activity WHERE receipt IS NOT NULL)<10000
   ON CONFLICT(request) DO NOTHING RETURNING id`
  ;[,rows]=await sql.transaction([sql`SELECT pg_advisory_xact_lock(761339102)`,insert])
 }finally{
  if(!rows?.length){
   const linked=await sql`SELECT id FROM otpmm.activity WHERE receipt=${receipt} LIMIT 1`
   if(!linked.length)await object('DELETE',receipt)
  }
 }
 if(!rows.length){
  const duplicate=await sql`SELECT 1 FROM otpmm.activity WHERE request=${request} LIMIT 1`
  return {status:duplicate.length?409:503}
 }
 return {status:200,id:rows[0].id}
}
