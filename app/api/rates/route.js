import {cookies} from 'next/headers'
import {database,current} from '../../../lib/cloud.mjs'
import {feed} from '../../../lib/feed.mjs'
import {priceRow} from '../../../lib/quotes.mjs'
export async function GET(){
 const token=(await cookies()).get('otp_session')?.value
 if(!token)return new Response(null,{status:404})
 try{
  const sql=await database()
  if(!(await current(sql,token))?.admin)return new Response(null,{status:404})
  const [settings]=await sql`SELECT price,options FROM otpmm.settings WHERE id=1`
  const {rows,at}=await feed()
  return Response.json({at,rows:rows.map(x=>[x.country,x.platform,x.raw,x.stock,x.currency,priceRow(x,settings)?.custom||false,x.iso])},{headers:{'Cache-Control':'private, no-store'}})
 }catch{return new Response(null,{status:503})}
}
