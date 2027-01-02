import {hash} from './cloud.mjs'
import {preferences,offer} from './directory.mjs'
import {snapshot} from './feed.mjs'
import {checkCharge} from './charge.mjs'
import {applySupplierOrder,refundHeldOrder} from './orders.mjs'
import {configured as supplierConfigured,buyActivation,cancelOrder,checkOrder,finishOrder} from './fivesim.mjs'

export class ActionError extends Error{
 constructor(code,next){super(code);this.code=code;this.next=next}
}
const fail=(code,next)=>{throw new ActionError(code,next)}
function purchaseFailure(error){
 return ({BALANCE:'SUPPLIER_BALANCE',AUTH:'SUPPLIER_AUTH',RATING:'SUPPLIER_RATING',RATE_LIMIT:'SUPPLIER_BUSY',NO_NUMBERS:'NO_NUMBERS',UNAVAILABLE:'UNAVAILABLE'})[error?.code]||'SUPPLIER_UNAVAILABLE'
}

export async function checkout({sql,uid,token,settings,op,id,title,amount,key,operator='',mobile=false}){
 let next
 const cfg=preferences(settings.options)
 if(op==='order'){
    if(cfg.paused)fail('PAUSED')
    if(!/^[a-f0-9-]{36}$/.test(key)||!offer(title,settings).visible)fail('UNAVAILABLE')
    if(!cfg.orders)fail('ORDERS_DISABLED')
    if(!supplierConfigured())fail('NO_SUPPLIER')
    const parts=title.split(' · '),product=parts[2]
    if(!title.startsWith('5SIM · ')||parts.length!==3||!product)fail('UNAVAILABLE')
    operator=String(operator).trim()
    let quote
    try{quote=await snapshot(title,settings,operator)}catch{fail('UNAVAILABLE')}
    if(!quote?.visible||!quote.code||!quote.raw)fail('UNAVAILABLE')
    const chargeError=checkCharge(amount,quote.price)
    if(chargeError)fail(chargeError)
    const requestId='live:order:'+key
    const [,createdRows]=await sql.transaction([
     sql`SELECT pg_advisory_xact_lock(2345,${uid}::int)`,
     sql`WITH gate AS (
      SELECT 1 AS ok FROM otpmm.settings WHERE id=1 AND EXISTS(
       SELECT 1 FROM otpmm.members m WHERE m.id=${uid} AND m.active AND CASE WHEN ${mobile}::boolean
         THEN EXISTS(SELECT 1 FROM otpmm.mobile d WHERE d.uid=m.id AND d.device=${hash(token)} AND d.expires>now())
         ELSE EXISTS(SELECT 1 FROM otpmm.sessions s WHERE s.uid=m.id AND s.token=${hash(token)} AND s.expires>now()) END
      ) AND options=${JSON.stringify(settings.options)}::jsonb
      AND NOT coalesce((options->>'paused')::boolean,false) AND coalesce((options->>'orders')::boolean,true)
     ),existing AS (SELECT id FROM otpmm.activity WHERE request=${requestId}),
     funds AS (SELECT 1 AS ok WHERE (SELECT coalesce(sum(amount),0) FROM otpmm.entries WHERE uid=${uid})>=${quote.price}),
     created AS (
      INSERT INTO otpmm.activity(uid,kind,title,amount,state,request,quote,provider,provider_status)
      SELECT ${uid},'order',${title},${quote.price},'buying',${requestId},${JSON.stringify(quote)}::jsonb,'5sim','buying'
      FROM gate CROSS JOIN funds WHERE NOT EXISTS(SELECT 1 FROM existing)
      RETURNING id,uid,amount,quote
     ),debit AS (
      INSERT INTO otpmm.entries(uid,record,amount,reason)
      SELECT uid,id,-amount,'order' FROM created RETURNING id
     )
     SELECT id,uid,amount,quote FROM created`
    ])
    const created=createdRows?.[0]
    if(!created){
     const [existing]=await sql`SELECT id FROM otpmm.activity WHERE request=${requestId} AND uid=${uid} AND kind='order'`
     if(existing){next='/portal?tab=orders&ok=1&order='+existing.id}
     else{
      const [latest]=await sql`SELECT options FROM otpmm.settings WHERE id=1`
      const live=preferences(latest?.options)
      if(live.paused)fail('PAUSED')
      if(!live.orders)fail('ORDERS_DISABLED')
      const [wallet]=await sql`SELECT coalesce(sum(amount),0) AS balance FROM otpmm.entries WHERE uid=${uid}`
      if(checkCharge(amount,quote.price,Number(wallet?.balance||0)))fail('INSUFFICIENT_FUNDS')
      fail('UNAVAILABLE')
     }
    }else{
     let raw
     try{raw=await buyActivation({country:quote.code,product,operator:quote.operator||'any',maxPrice:quote.raw})}
     catch(error){
      console.error('5sim purchase failed',{code:error?.code||'unknown',status:error?.status||0})
      if(error?.ambiguous){
       try{
        await sql`UPDATE otpmm.activity SET state='review',provider_status=${('purchase_unknown:'+String(error?.code||'error')).slice(0,120)},last_checked=now(),
         quote=coalesce(quote,'{}'::jsonb)||${JSON.stringify({failure:'REVIEW'})}::jsonb WHERE id=${created.id} AND state='buying'`
       }catch{}
       fail('REVIEW','/portal?tab=orders&error=REVIEW&order='+created.id)
      }
      const code=purchaseFailure(error)
      await refundHeldOrder(sql,{id:created.id,states:['buying'],providerStatus:('purchase_failed:'+String(error?.code||'error')).slice(0,120),patch:{failure:code}})
      fail(code)
     }
     let attached
     try{attached=await applySupplierOrder(sql,created,raw)}
     catch(error){
      console.error('5sim purchase could not be attached',error?.code||'unknown')
      try{await sql`UPDATE otpmm.activity SET state='review',provider_status='attach_failed',last_checked=now() WHERE id=${created.id} AND state='buying'`}catch{}
      fail('REVIEW','/portal?tab=orders&error=REVIEW&order='+created.id)
     }
     if(attached?.state==='refunded')fail('UNAVAILABLE')
     next='/portal?tab=orders&ok=1&placed=1&order='+created.id
    }
   }else if(op==='cancel'){
    const [order]=await sql`SELECT * FROM otpmm.activity WHERE id=${id} AND uid=${uid} AND kind='order'`
    if(!order)fail('ORDER_NOT_FOUND')
    if(order.state==='refunded')next='/portal?tab=orders&ok=1&order='+id
    else if(order.state!=='waiting'||order.provider!=='5sim'||!order.provider_id)fail('CANCEL_NOT_ALLOWED')
    else{
     let raw,settled=false
     try{raw=await cancelOrder(order.provider_id)}
     catch(error){
      if(['HAS_SMS','EXPIRED','NOT_FOUND'].includes(error?.code)){
       try{
        const current=await checkOrder(order.provider_id)
        const applied=await applySupplierOrder(sql,order,current)
        if(applied.state==='refunded'){next='/portal?tab=orders&ok=1&order='+id;settled=true}
        else if(applied.state==='received')fail('SMS_ALREADY_RECEIVED')
        else fail('CANCEL_NOT_ALLOWED')
       }catch(inner){
        if(inner instanceof ActionError)throw inner
        fail('SUPPLIER_UNAVAILABLE')
       }
      }else fail('SUPPLIER_UNAVAILABLE')
     }
     if(!settled){
      try{
       const applied=await applySupplierOrder(sql,order,raw)
       if(applied.state==='received')fail('SMS_ALREADY_RECEIVED')
       if(applied.state==='refunded'||applied.state==='completed')next='/portal?tab=orders&ok=1&order='+id
       else fail('CANCEL_NOT_ALLOWED')
      }catch(inner){
       if(inner instanceof ActionError)throw inner
       fail('SUPPLIER_UNAVAILABLE')
      }
     }
    }
   }else if(op==='finish'){
    const [order]=await sql`SELECT * FROM otpmm.activity WHERE id=${id} AND uid=${uid} AND kind='order'`
    if(!order)fail('ORDER_NOT_FOUND')
    if(order.state==='completed')next='/portal?tab=orders&ok=1&order='+id
    else if(order.state!=='received'||order.provider!=='5sim'||!order.provider_id)fail('FINISH_NOT_ALLOWED')
    else{
     let raw
     try{raw=await finishOrder(order.provider_id)}
     catch(error){
      if(error?.code==='NOT_FOUND')fail('ORDER_NOT_FOUND')
      try{raw=await checkOrder(order.provider_id)}catch{fail('SUPPLIER_UNAVAILABLE')}
     }
     let applied
     try{applied=await applySupplierOrder(sql,order,raw)}catch{fail('SUPPLIER_UNAVAILABLE')}
     if(applied.state==='completed')next='/portal?tab=orders&ok=1&order='+id
     else{
      try{
       const current=await checkOrder(order.provider_id)
       const checked=await applySupplierOrder(sql,order,current)
       if(checked.state==='completed')next='/portal?tab=orders&ok=1&order='+id
       else fail('FINISH_NOT_ALLOWED')
      }catch(inner){
       if(inner instanceof ActionError)throw inner
       fail('SUPPLIER_UNAVAILABLE')
      }
     }
    }
   }else fail('UNAVAILABLE')
 return next
}
