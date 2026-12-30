import {cookies} from 'next/headers'
import {connect} from '../../lib/store.mjs'
import {configured,object,receiptKey} from '../../lib/receipts.mjs'

export async function GET(req:Request){
 const denied=()=>new Response(null,{status:404})
 if(process.env.VERCEL==='1'||!configured())return denied()
 const id=Number(new URL(req.url).searchParams.get('id'))
 if(!Number.isSafeInteger(id))return denied()
 const token=(await cookies()).get('sid')?.value||''
 const db=connect()
 try{
  const key=receiptKey(db,token,id)
  if(typeof key!=='string')return denied()
  const image=await object('GET',key)
  return new Response(image.body,{headers:{'Content-Type':'image/webp','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin'}})
 }catch{return new Response(null,{status:503})}finally{db.close()}
}
