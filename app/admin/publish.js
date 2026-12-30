'use server'
import {cookies} from 'next/headers'
import {redirect} from 'next/navigation'
import {current,database,hash} from '../../lib/cloud.mjs'
import {feed} from '../../lib/feed.mjs'
import {priceRow} from '../../lib/quotes.mjs'
import {change,keyOf,revised} from '../../lib/adjust.mjs'
import {offer} from '../../lib/directory.mjs'

export async function publish(form){
 const sql=await database(),user=await current(sql,(await cookies()).get('otp_session')?.value)
 if(!user?.admin)throw Error('Forbidden')
 let dest='/admin?section=rates&error=batch'
 try{
  const [settings]=await sql`SELECT price,options FROM otpmm.settings WHERE id=1`
  const cfg=settings.options
  if(hash(JSON.stringify(cfg))!==form.get('revision'))throw Error()
  const selected=JSON.parse(form.get('selection')),action=form.get('action'),value=Number(form.get('value'))
  if(!Array.isArray(selected)||!selected.length||selected.length>5000)throw Error()
  const source=new Map((await feed()).rows.map(r=>[keyOf(r.country,r.platform),r]))
  const edits={...cfg.edits},enable=new Set()
  for(const [key,before,cost] of selected){
   const row=source.get(key)
   if(!row)throw Error()
   const next=change(edits[key],action,value)
   if(action==='show')enable.add(key)
   if(action==='add'||action==='set'){
    const quote=priceRow(row,settings)
    if(!quote||quote.price!==before||quote.cost!==cost||!revised(quote.base,cost,next))throw Error()
   }
   if(Object.keys(next).length)edits[key]=next
   else delete edits[key]
  }
  const options={...cfg,edits,rules:(cfg.rules||[]).map(r=>enable.has(r.title.toLowerCase())?{...r,enabled:true}:r)}
  for(const key of enable)if(!offer('5SIM'+key.slice(4),{...settings,options}).visible)throw Error()
  const result=await sql`WITH saved AS (UPDATE otpmm.settings SET options=${JSON.stringify(options)}::jsonb WHERE id=1 AND options=${JSON.stringify(cfg)}::jsonb RETURNING id)
  INSERT INTO otpmm.log(actor,action,target) SELECT ${user.id},${'Listings '+action+' '+(value||'')},${selected.length} FROM saved RETURNING id`
  if(result.length)dest='/admin?section=rates&ok=1'
 }catch{}
 redirect(dest)
}
