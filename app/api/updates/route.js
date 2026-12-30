import {cookies} from 'next/headers'
import {database,current} from '../../../lib/cloud.mjs'
import {inboxStatus} from '../../../lib/inbox.mjs'

export async function GET(request){
 const token=(await cookies()).get('otp_session')?.value
 if(!token)return new Response(null,{status:401})
 const staff=new URL(request.url).searchParams.get('scope')==='admin'
 const sql=await database(),user=await current(sql,token)
 if(!user||staff&&!user.admin)return new Response(null,{status:403})
 const {revision}=await inboxStatus(sql,user.id,staff)
 return Response.json({revision},{headers:{'Cache-Control':'private, no-store'}})
}
