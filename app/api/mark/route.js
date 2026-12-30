import sharp from 'sharp'
import {object,configured} from '../../../lib/receipts.mjs'
import {brands} from '../../../lib/marks.mjs'
export async function GET(request){
 const id=new URL(request.url).searchParams.get('id')||''
 const flag=/^flag-[a-z]{2}$/.test(id)
 if(!flag&&!Object.hasOwn(brands,id))return new Response(null,{status:404})
 const key='mark-'+id+'.webp'
 const send=bytes=>new Response(bytes,{headers:{'Content-Type':'image/webp','Cache-Control':'public,max-age=86400,s-maxage=604800,stale-while-revalidate=86400'}})
 if(configured())try{return send((await object('GET',key)).body)}catch{}
 try{
  const url=flag?'https://flagcdn.com/w80/'+id.slice(5)+'.png':'https://cdn.jsdelivr.net/npm/simple-icons@13/icons/'+id+'.svg'
  const response=await fetch(url,{signal:AbortSignal.timeout(4500),next:{revalidate:604800}})
  if(!response.ok)throw Error()
  const source=flag?Buffer.from(await response.arrayBuffer()):Buffer.from((await response.text()).replace('<svg ','<svg fill="#'+brands[id]+'" '))
  const bytes=await sharp(source,{density:200,limitInputPixels:1000000}).resize(64,64,{fit:'inside'}).webp().toBuffer()
  if(configured())try{await object('PUT',key,bytes)}catch{}
  return send(bytes)
 }catch{return new Response(null,{status:404,headers:{'Cache-Control':'public,max-age=300'}})}
}
