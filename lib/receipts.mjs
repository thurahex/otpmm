import {randomUUID} from 'node:crypto'
import sharp from 'sharp'

export function configured(env=process.env){
 return /^[a-f0-9]{32}$/i.test(env.R2_ACCOUNT_ID||'') &&
  /^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(env.R2_BUCKET_NAME||'') && !!(env.R2_API_TOKEN||(env.R2_ACCESS_KEY_ID&&env.R2_SECRET_ACCESS_KEY))
}
export async function object(method,key,body=undefined){
 const env=process.env
 if(!configured()||!/^(?:mark-[a-z0-9-]{1,32}|[a-f0-9-]{36})\.webp$/.test(key))throw Error('Invalid storage settings')
 if(env.R2_ACCESS_KEY_ID&&env.R2_SECRET_ACCESS_KEY){
  const {S3Client,PutObjectCommand,GetObjectCommand,DeleteObjectCommand}=await import('@aws-sdk/client-s3')
  const client=new S3Client({region:'auto',endpoint:'https://'+env.R2_ACCOUNT_ID+'.r2.cloudflarestorage.com',forcePathStyle:true,
   requestChecksumCalculation:'WHEN_REQUIRED',responseChecksumValidation:'WHEN_REQUIRED',
   credentials:{accessKeyId:env.R2_ACCESS_KEY_ID,secretAccessKey:env.R2_SECRET_ACCESS_KEY}})
  const target={Bucket:env.R2_BUCKET_NAME,Key:key}
  try{
   if(method==='GET'){
    const result=await client.send(new GetObjectCommand(target))
    return new Response(await result.Body.transformToByteArray())
   }
   await client.send(method==='PUT'?new PutObjectCommand({...target,Body:body,ContentType:'image/webp'}):new DeleteObjectCommand(target))
   return new Response(null)
  }finally{client.destroy()}
 }
 const url='https://api.cloudflare.com/client/v4/accounts/'+env.R2_ACCOUNT_ID+'/r2/buckets/'+env.R2_BUCKET_NAME+'/objects/'+key
 const response=await fetch(url,{method,body,cache:'no-store',redirect:'error',signal:AbortSignal.timeout(15000),
  headers:{Authorization:'Bearer '+env.R2_API_TOKEN,'Content-Type':'application/octet-stream'}})
 if(!response.ok && !(method==='DELETE'&&response.status===404))throw Error('Storage unavailable')
 return response
}
export function receiptKey(db,token,id){
 const u=db.user(token)
 if(!u)return
 return db.one('SELECT object_key FROM receipts JOIN records ON records.id=rid WHERE rid=? AND ready=1 AND (uid=? OR ?=1)',id,u.id,u.admin)?.object_key
}
export async function compressReceipt(file){
 if(!(file instanceof File)||!file.size||file.size>800000)throw Error('Invalid upload')
 const img=sharp(Buffer.from(await file.arrayBuffer()),{limitInputPixels:12000000})
 const meta=await img.metadata()
 if(!['jpeg','png','webp'].includes(meta.format)||(meta.pages||1)>1)throw Error('Invalid image')
 const bytes=await img.rotate().resize({width:1600,height:1600,fit:'inside',withoutEnlargement:true}).webp({quality:82}).toBuffer()
 if(bytes.length>800000)throw Error('Image too large')
 return bytes
}
export async function uploadReceipt(db,token,id,file,send=object){
 const u=db.user(token)
 if(!u||!Number.isSafeInteger(id)||!(file instanceof File)||!file.size||file.size>800000)throw Error('Invalid upload')
 const eligible=()=>db.one("SELECT id FROM records WHERE uid=? AND id=? AND kind='deposit' AND status='pending'",u.id,id)
 if(!eligible())throw Error('Not eligible')
 const bytes=await compressReceipt(file)
 const key=randomUUID()+'.webp'
 db.run('INSERT INTO receipts(rid,object_key,bytes) SELECT ?,?,? WHERE (SELECT coalesce(sum(bytes),0) FROM receipts)+?<=8000000000',id,key,bytes.length,bytes.length)
 if(!db.one('SELECT rid FROM receipts WHERE object_key=?',key))throw Error('Storage limit')
 try{
  await send('PUT',key,bytes)
  if(!eligible()||!db.user(token))throw Error('Deposit changed')
  db.run('UPDATE receipts SET ready=1 WHERE object_key=?',key)
 }catch(error){
  try{
   await send('DELETE',key)
   db.run('DELETE FROM receipts WHERE object_key=?',key)
  }catch{console.warn('Check unfinished receipt for deposit',id)}
  throw error
 }
}
