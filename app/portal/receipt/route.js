import {cookies} from 'next/headers'
import {database,current} from '../../../lib/cloud.mjs'
import {object} from '../../../lib/receipts.mjs'
export async function GET(req){
 const deny=()=>new Response(null,{status:404})
 try{
  const token=(await cookies()).get('otp_session')?.value
  if(!token)return deny()
  const sql=await database(),user=await current(sql,token)
  if(!user)return deny()
  const [row]=await sql`SELECT receipt FROM otpmm.activity WHERE id=${Number(req.nextUrl.searchParams.get('id'))} AND (uid=${user.id} OR ${user.admin})`
  if(!row?.receipt||row.receipt.startsWith('pending:'))return deny()
  const image=await object('GET',row.receipt)
  return new Response(image.body,{headers:{'Content-Type':'image/webp','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin'}})
 }catch{return deny()}
}
