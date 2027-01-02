import {after} from 'next/server'
import {deliver} from '../../../lib/mobile-push.mjs'
import {cookies} from 'next/headers'
import {database,current} from '../../../lib/cloud.mjs'
import {orderStatus,syncDueOrders} from '../../../lib/orders.mjs'

export const maxDuration=30

export async function GET(request){
 if(request.headers.get('sec-fetch-site')==='cross-site')return new Response(null,{status:403})
 const token=(await cookies()).get('otp_session')?.value
 if(!token)return Response.json({error:'unauthorized'},{status:401,headers:{'Cache-Control':'private, no-store'}})
 try{
  const sql=await database(),user=await current(sql,token)
  if(!user)return Response.json({error:'unauthorized'},{status:401,headers:{'Cache-Control':'private, no-store'}})
  await syncDueOrders(sql,user.id)
  if(process.env.FCM_SERVICE_ACCOUNT)after(()=>deliver(sql))
  const {active,revision}=await orderStatus(sql,user.id)
  return Response.json({active,revision},{headers:{'Cache-Control':'private, no-store'}})
 }catch(error){
  console.error('Order updates unavailable',error?.code||'unknown')
  return Response.json({error:'unavailable'},{status:503,headers:{'Cache-Control':'private, no-store'}})
 }
}
