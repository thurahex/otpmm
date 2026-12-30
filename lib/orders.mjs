import {checkOrder} from './fivesim.mjs'
import {toMmk} from './quotes.mjs'

export const ORDER_STATES=['buying','waiting','received','completed','refunded','banned','review']

const text=(value,max=2000)=>typeof value==='string'?value.trim().slice(0,max):value==null?'':String(value).trim().slice(0,max)

export function normalizeSms(list){
 if(!Array.isArray(list))return []
 return list.filter(item=>item&&typeof item==='object').slice(0,20).map(item=>({
  id:text(item.id,64),
  date:text(item.date||item.created_at,64),
  sender:text(item.sender,200),
  text:text(item.text,2000),
  code:text(item.code,80)
 }))
}

export function normalizeOrder(raw){
 const id=String(raw?.id??'')
 if(!/^\d{1,19}$/.test(id)||!raw?.phone)throw Error('Invalid supplier order')
 const price=Number(raw.price)
 const expires=raw.expires&&Number.isFinite(Date.parse(raw.expires))?new Date(raw.expires).toISOString():null
 return {
  id,
  phone:text(raw.phone,40),
  status:text(raw.status,32).toUpperCase(),
  price:Number.isFinite(price)&&price>0?price:null,
  expires,
  sms:normalizeSms(raw.sms),
  country:text(raw.country,80),
  operator:text(raw.operator,80),
  product:text(raw.product,80)
 }
}

export function transitionFor(order){
 const sms=normalizeSms(order?.sms)
 const status=text(order?.status,32).toUpperCase()
 let state='review',refund=false
 if(status==='PENDING')state='waiting'
 else if(status==='RECEIVED')state=sms.length?'received':'waiting'
 else if(status==='FINISHED')state='completed'
 else if(status==='CANCELED'||status==='TIMEOUT'){state=sms.length?'received':'refunded';refund=!sms.length}
 else if(status==='BANNED')state=sms.length?'received':'banned'
 else if(sms.length)state='received'
 return {state,refund,sms,status}
}

export function withActualCost(quote,order){
 const price=Number(order?.price),rate=Number(quote?.rate)
 const cost=toMmk(price,rate)
 const supplierPrice=Number.isFinite(price)&&price>0?price:null
 if(cost!=null&&Number.isInteger(quote?.price)){
  return {...quote,quotedCost:quote.cost??null,cost,profit:quote.price-cost,supplierPrice}
 }
 return {...quote,supplierPrice}
}

export async function refundHeldOrder(sql,{id,states=['buying','waiting'],providerStatus='failed',patch={},requireNoSms=true,withoutProvider=false,staleBuying=false}){
 const [row]=await sql`WITH changed AS (
  UPDATE otpmm.activity SET state='refunded',provider_status=${String(providerStatus).slice(0,120)},
  quote=coalesce(quote,'{}'::jsonb)||${JSON.stringify(patch)}::jsonb,last_checked=now()
  WHERE id=${id} AND kind='order' AND provider='5sim' AND state=ANY(${states}::text[])
  AND (${!requireNoSms} OR coalesce(jsonb_array_length(sms),0)=0)
  AND (${!withoutProvider} OR provider_id IS NULL)
  AND (NOT ${staleBuying} OR state<>'buying' OR created<now()-interval '2 minutes')
  RETURNING id,uid,amount
 ),credit AS (
  INSERT INTO otpmm.entries(uid,record,amount,reason)
  SELECT uid,id,amount,'refund' FROM changed
  ON CONFLICT(record,reason) DO NOTHING RETURNING id
 )
 SELECT id FROM changed`
 return Boolean(row?.id)
}

export async function applySupplierOrder(sql,row,raw){
 const order=normalizeOrder(raw)
 const next=transitionFor(order)
 const quote=withActualCost(row.quote||{},order)
 const patch={supplierPrice:quote.supplierPrice,cost:quote.cost,profit:quote.profit,supplierStatus:next.status}
 if(next.refund){
  const changed=await refundHeldOrder(sql,{id:row.id,states:['buying','waiting'],providerStatus:next.status,patch})
  return {state:changed?'refunded':null,next,order}
 }
 const smsJson=JSON.stringify(next.sms),hasSms=next.sms.length>0
 const [changed]=await sql`UPDATE otpmm.activity SET
  provider_id=coalesce(provider_id,${order.id}),phone=coalesce(nullif(${order.phone},''),phone),
  provider_status=${next.status},state=${next.state},
  expires=coalesce(${order.expires}::timestamptz,expires),
  sms=CASE WHEN ${hasSms} THEN ${smsJson}::jsonb ELSE sms END,
  quote=coalesce(quote,'{}'::jsonb)||${JSON.stringify(patch)}::jsonb,
  last_checked=now(),finished_at=CASE WHEN ${next.state}='completed' THEN coalesce(finished_at,now()) ELSE finished_at END
  WHERE id=${row.id} AND kind='order' AND provider='5sim' AND (provider_id IS NULL OR provider_id=${order.id}) AND (
   (${next.state}='waiting' AND state IN ('buying','waiting')) OR
   (${next.state}='received' AND state IN ('buying','waiting','received')) OR
   (${next.state}='completed' AND state IN ('buying','waiting','received','completed')) OR
   (${next.state}='review' AND state IN ('buying','waiting','received')) OR
   (${next.state}='banned' AND state IN ('buying','waiting'))
  ) RETURNING id`
 return {state:changed?.id?next.state:null,next,order}
}

export async function syncDueOrders(sql,uid,options={}){
 const due=await sql`WITH due AS (
  SELECT id FROM otpmm.activity WHERE uid=${uid} AND kind='order' AND provider='5sim' AND state='waiting' AND provider_id IS NOT NULL
  AND (last_checked IS NULL OR last_checked<now()-interval '1400 milliseconds')
  ORDER BY id LIMIT 5 FOR UPDATE SKIP LOCKED
 ) UPDATE otpmm.activity a SET last_checked=now() FROM due WHERE a.id=due.id
  RETURNING a.id,a.provider_id,a.uid,a.amount,a.quote,a.state`
 await Promise.all(due.map(async row=>{
  try{
   const raw=await checkOrder(row.provider_id,{timeout:8000,...options})
   await applySupplierOrder(sql,row,raw)
  }catch(error){
   console.error('5sim order check failed',error?.code||'unknown')
  }
 }))
 return due.length
}

export async function orderStatus(sql,uid){
 const [[activeRow],[recent]]=await sql.transaction([
  sql`SELECT count(*)::int AS active FROM otpmm.activity WHERE uid=${uid} AND kind='order' AND state IN ('buying','waiting')`,
  sql`SELECT coalesce(md5(string_agg(id::text||':'||state||':'||coalesce(jsonb_array_length(sms),0),',' ORDER BY id)),'') AS digest
   FROM (SELECT id,state,sms FROM otpmm.activity WHERE uid=${uid} AND kind='order' ORDER BY id DESC LIMIT 50) recent`
 ])
 const active=Number(activeRow?.active||0)
 return {active,revision:active+'-'+(recent?.digest||'')}
}
