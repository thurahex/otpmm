'use server'
import {checkCharge} from '../../lib/charge.mjs'
import {deliver} from '../../lib/mobile-push.mjs'
import {after} from 'next/server'
import {notifyDeposit} from '../../lib/deposit-mail.mjs'
import {revalidatePath} from 'next/cache'
import {blocked} from '../../lib/inbox.mjs'
import {manage,resolveTransfer} from '../../lib/payments.mjs'
import {rateConfig,internalTitle} from '../../lib/quotes.mjs'
import {readSeo} from '../../lib/seo.mjs'
import {offer,preferences,settingChange} from '../../lib/directory.mjs'
import {cookies,headers} from 'next/headers'
import {redirect} from 'next/navigation'
import {randomUUID} from 'node:crypto'
import {current,database,passwordLogin,hash,limit,cookieOptions,mfaCookieOptions,session,updatePassword} from '../../lib/cloud.mjs'
import {configured,compressReceipt,object} from '../../lib/receipts.mjs'
import {snapshot} from '../../lib/feed.mjs'
import {applySupplierOrder,refundHeldOrder} from '../../lib/orders.mjs'
import {configured as supplierConfigured,buyActivation,cancelOrder,checkOrder,finishOrder,profile as supplierProfile} from '../../lib/fivesim.mjs'

class ActionError extends Error{
 constructor(code,next){super(code);this.code=code;this.next=next}
}
const fail=(code,next)=>{throw new ActionError(code,next)}
function purchaseFailure(error){
 return ({BALANCE:'SUPPLIER_BALANCE',AUTH:'SUPPLIER_AUTH',RATING:'SUPPLIER_RATING',RATE_LIMIT:'SUPPLIER_BUSY',NO_NUMBERS:'NO_NUMBERS',UNAVAILABLE:'UNAVAILABLE'})[error?.code]||'SUPPLIER_UNAVAILABLE'
}

export async function update(form){
 const jar=await cookies(),op=String(form.get('op'))
 const tab=String(form.get('tab')||'home')
 const page=tab==='admin'?'/admin?'+new URLSearchParams({section:String(form.get('section')||'overview'),p:String(form.get('p')||1),search:String(form.get('search')||''),status:String(form.get('status')||'')}):'/portal?tab='+encodeURIComponent(tab)
 if(op==='lang'||op==='theme'){
  const value=op==='lang'?'en':'dark'
  jar.set(op,jar.get(op)?.value===value?'':value,{sameSite:'lax',maxAge:31536000})
  redirect(page)
 }
 const token=jar.get('otp_session')?.value
 let next=page+'&ok=1'
 if(op==='out')jar.delete('otp_session')
 try{
  const sql=await database()
  const [settings]=await sql`SELECT price,options FROM otpmm.settings WHERE id=1`
  const cfg=preferences(settings.options)
  if(blocked(cfg,op)){if(op==='order')fail('PAUSED');throw Error()}
  if((op==='signup'&&!cfg.signup)||(op==='deposit'&&!cfg.deposits))throw Error()
  if(op==='out'){
   if(token)await sql`DELETE FROM otpmm.sessions WHERE token=${hash(token)}`
   next='/portal'
  }else if(['signin','signup'].includes(op)){
   const ip=(await headers()).get('x-real-ip')||'local'
   await limit(sql,'auth:'+ip,30)
   const result=await passwordLogin(sql,String(form.get('email')),String(form.get('password')),op==='signup')
   if(result?.mfa){
    jar.delete('otp_session')
    jar.set('otp_mfa',result.token,mfaCookieOptions)
    next='/mfa'
   }else{
    jar.delete('otp_mfa')
    jar.set('otp_session',result,cookieOptions)
    next='/portal'
   }
  }else{
   const user=await current(sql,token)
   if(!user)throw Error()
   if(process.env.FCM_SERVICE_ACCOUNT&&!['read','saved','passwd'].includes(op))after(()=>deliver(sql))
   const uid=user.id,id=Number(form.get('id')||0),amount=Number(form.get('amount'))
   const rawTitle=String(form.get('title')||'').trim().slice(0,500)
   const title=['order','saved'].includes(op)?internalTitle(rawTitle):rawTitle
   const valid=Number.isSafeInteger(amount)&&amount>0&&amount<=1000000
   const key=String(form.get('key')||'')
   const item=offer(title,settings)
   if((op==='saved'||op==='order')&&!item.visible)throw Error()
   const request=uid+':'+op+':'+key
   await limit(sql,'user:'+uid,90)
   if(['ticket','deposit','saved','order'].includes(op)&&(!title||!/^[a-f0-9-]{36}$/.test(key)))throw Error()
   if(op==='passwd'){
    await limit(sql,'passwd:'+uid,6)
    const currentPassword=String(form.get('current')||''),nextPassword=String(form.get('password')||''),confirm=String(form.get('confirm')||'')
    if(nextPassword!==confirm)fail('passwd')
    await updatePassword(sql,user,currentPassword,nextPassword)
    await sql`DELETE FROM otpmm.sessions WHERE uid=${uid}`
    const sid=await session(sql,{...user,active:true},user.admin)
    jar.set('otp_session',sid,cookieOptions)
    await sql`INSERT INTO otpmm.log(actor,action,target) VALUES(${uid},'password',${uid})`
    next='/portal?tab=security&ok=1'
   }else if(op==='order'){
    if(!cfg.orders)fail('ORDERS_DISABLED')
    if(!supplierConfigured())fail('NO_SUPPLIER')
    const parts=title.split(' · '),product=parts[2]
    if(!title.startsWith('5SIM · ')||parts.length!==3||!product)fail('UNAVAILABLE')
    const operator=String(form.get('operator')||'').trim()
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
       SELECT 1 FROM otpmm.sessions s JOIN otpmm.members m ON m.id=s.uid WHERE s.token=${hash(token)} AND s.uid=${uid} AND s.expires>now() AND m.active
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
   }else if(op==='ticket'||op==='saved'||op==='deposit'){
    if(op==='deposit'&&(!valid||!/^[\w-]{5,40}$/.test(title)))throw Error()
    const ref=op==='deposit'?'live:deposit:'+title.toLowerCase():op==='saved'?uid+':saved:'+title:request
    const transfer=op==='deposit'?{method:resolveTransfer(cfg,form,amount)}:null
    const image=transfer&&form.get('image')
    let receipt=null
    if(image&&image.size){
     if(!configured())fail('RECEIPT_FAILED')
     await limit(sql,'receipt:'+uid,8)
     receipt=randomUUID()+'.webp'
     try{await object('PUT',receipt,await compressReceipt(image))}
     catch{fail('RECEIPT_FAILED')}
    }
    let created
    try{
     const insert=sql`INSERT INTO otpmm.activity(uid,kind,title,amount,state,request,quote,receipt)
      SELECT ${uid},${op},${title},${op==='deposit'?amount:0},${op==='ticket'?'open':op==='deposit'?'pending':'saved'},${ref},${JSON.stringify(transfer)}::jsonb,${receipt}
      FROM otpmm.settings WHERE id=1 AND options=${JSON.stringify(settings.options)}::jsonb
      AND (${!receipt} OR (SELECT count(*) FROM otpmm.activity WHERE receipt IS NOT NULL)<10000) RETURNING id`
     created=receipt?(await sql.transaction([sql`SELECT pg_advisory_xact_lock(761339102)`,insert]))[1]:await insert
     if(!created.length)throw Error()
    }catch(error){
     if(receipt){
      const linked=await sql`SELECT id FROM otpmm.activity WHERE receipt=${receipt} LIMIT 1`
      if(!linked.length)await object('DELETE',receipt)
     }
     throw error
    }
    if(op==='deposit')after(()=>notifyDeposit({id:created[0].id,amount,uid}))
    next='/portal?tab='+({ticket:'support',deposit:'wallet',saved:'saved'}[op])+'&ok=1'
   }else if(op==='remove'){
    await sql`DELETE FROM otpmm.activity WHERE id=${id} AND uid=${uid} AND kind='saved'`
   }else if(op==='reply'&&title){
    const rows=await sql`INSERT INTO otpmm.messages(record,uid,staff,body) SELECT id,${uid},${user.admin},${title}
     FROM otpmm.activity WHERE id=${id} AND kind='ticket' AND state='open' AND (uid=${uid} OR ${user.admin}) RETURNING id`
    if(!rows.length)throw Error()
   }else if(op==='receipt'&&configured()){
    await limit(sql,'receipt:'+uid,8)
    const bytes=await compressReceipt(form.get('image')),name=randomUUID()+'.webp'
    const [,rows]=await sql.transaction([sql`SELECT pg_advisory_xact_lock(761339102)`,
     sql`UPDATE otpmm.activity SET receipt=${'pending:'+name} WHERE uid=${uid} AND id=${id} AND state='pending' AND kind='deposit' AND receipt IS NULL
      AND (SELECT count(*) FROM otpmm.activity WHERE receipt IS NOT NULL)<10000 RETURNING id`])
    if(!rows.length)throw Error()
    try{
     await object('PUT',name,bytes)
     await sql`UPDATE otpmm.activity SET receipt=${name} WHERE id=${id} AND receipt=${'pending:'+name}`
    }catch{
     const cleared=await sql`UPDATE otpmm.activity SET receipt=NULL WHERE id=${id} AND receipt=${'pending:'+name} RETURNING id`
     if(cleared.length)await object('DELETE',name)
     throw Error()
    }
   }else if(op==='read'){
    const staff=tab==='admin',latest=String(form.get('latest'))
    if((staff&&!user.admin)||!/^\d{1,19}$/.test(latest))throw Error()
    await sql`INSERT INTO otpmm.seen(uid,staff,latest)
     SELECT ${uid},staff,id FROM otpmm.notifications WHERE id=${latest} AND staff=${staff} AND (uid IS NULL OR uid=${uid})
     ON CONFLICT(uid,staff) DO UPDATE SET latest=greatest(otpmm.seen.latest,excluded.latest)`
    revalidatePath(staff?'/admin':'/portal')
   }else if(!user.admin)throw Error()
   else{
    let command
    if(op==='announce'){
     const audience=form.get('audience'),customer=Number(form.get('customer')||0)
     if(!title||!['one','all'].includes(audience)||!Number.isSafeInteger(customer)||(audience==='one'&&customer<1)||(audience==='all'&&customer))throw Error()
     command=sql`WITH sent AS (INSERT INTO otpmm.dispatches(token) VALUES(${key}::uuid) ON CONFLICT DO NOTHING RETURNING token),
     deliveries AS (INSERT INTO otpmm.notifications(uid,body) SELECT id,${title} FROM otpmm.members WHERE active AND (${audience==='all'} OR id=${customer}) AND EXISTS(SELECT 1 FROM sent) RETURNING uid)
     INSERT INTO otpmm.notifications(staff,body) SELECT true,'Sent to '||count(*)||' · '||${title} FROM deliveries HAVING count(*)>0 RETURNING id`
    }else if(op==='service'){
     if(!['pause','resume'].includes(form.get('mode')))throw Error()
     const paused=form.get('mode')==='pause'
     command=sql`WITH changed AS (UPDATE otpmm.settings SET options=jsonb_set(options,'{paused}',to_jsonb(${paused}::boolean)) WHERE id=1 AND coalesce((options->>'paused')::boolean,false)<>${paused} RETURNING id)
     INSERT INTO otpmm.notifications(staff,body) SELECT staff,${paused?'Maintenance in progress. Top-ups and new requests are paused.':'Maintenance ended. Check the wallet for available methods.'} FROM changed CROSS JOIN (VALUES(true),(false)) AS audiences(staff) RETURNING id`
    }else if(['saveMethod','removeMethod','paymentSwitch'].includes(op)){
     const updated=manage(settings.options||{},form,randomUUID())
     command=sql`UPDATE otpmm.settings SET options=${JSON.stringify(updated)}::jsonb WHERE id=1 AND options=${JSON.stringify(settings.options)}::jsonb RETURNING id`
    }else if(['approve','reject','close'].includes(op)){
     if(op==='approve'&&!form.has('verified'))throw Error()
     const [kind,old,state]=({approve:['deposit','pending','approved'],refund:['order','simulated','refunded'],reject:['deposit','pending','rejected'],close:['ticket','open','closed']})[op]
     command=sql`WITH changed AS (UPDATE otpmm.activity SET state=${state} WHERE id=${id} AND kind=${kind} AND state=${old}
      AND coalesce(receipt,'') NOT LIKE 'pending:%' RETURNING id,uid,amount),
      credit AS (INSERT INTO otpmm.entries(uid,record,amount,reason,actor)
      SELECT uid,id,amount,${op},${uid} FROM changed WHERE ${op==='approve'||op==='refund'})
      SELECT id FROM changed`
     }else if(['seo','preferences','rule','deleteRule','rates'].includes(op)){
      const updated=op==='seo'?{...settings.options,seo:readSeo(form)}:op==='rates'?{...settings.options,fx:rateConfig(form)}:settingChange(form,settings.options)
      if(op==='preferences'&&!valid)throw Error()
      command=sql`UPDATE otpmm.settings SET options=${JSON.stringify(updated)}::jsonb,price=${op==='preferences'?amount:settings.price},notice=CASE WHEN ${op==='preferences'} THEN ${title} ELSE notice END WHERE id=1 AND options=${JSON.stringify(settings.options)}::jsonb RETURNING id`
    }else if(op==='supplierCheck'){
      if(!supplierConfigured())throw Error()
      let supplier
      try{
       const data=await supplierProfile()
       supplier={connected:true,checkedAt:new Date().toISOString(),balance:data.balance,rating:data.rating}
      }catch(error){
       supplier={connected:false,checkedAt:new Date().toISOString(),error:String(error?.code||'unavailable').slice(0,60)}
      }
      const updated={...settings.options,supplier}
      command=sql`UPDATE otpmm.settings SET options=${JSON.stringify(updated)}::jsonb WHERE id=1 AND options=${JSON.stringify(settings.options)}::jsonb RETURNING id`
      next=supplier.connected?'/admin?section=settings&ok=1':'/admin?section=settings&error=supplierCheck'
    }else if(op==='adjust'&&valid&&title&&/^[a-f0-9-]{36}$/.test(key)){
     if(!form.has('verified')||!['deposit','credit','debit'].includes(form.get('direction')))throw Error()
     const deposit=form.get('direction')==='deposit'
     if(deposit&&!/^[A-Za-z0-9_-]{5,64}$/.test(title))throw Error()
     const delta=form.get('direction')==='debit'?-amount:amount
     const [,changes]=await sql.transaction([sql`SELECT pg_advisory_xact_lock(2345,${id}::int)`,
      sql`WITH adjustment AS (
       INSERT INTO otpmm.activity(uid,kind,title,amount,state,request)
       SELECT id,'deposit',${'Admin · '+title},${amount},${deposit?'approved':'adjusted'},${deposit?'live:deposit:'+title.toLowerCase():'live:'+request} FROM otpmm.members
       WHERE id=${id} AND active AND (SELECT coalesce(sum(amount),0) FROM otpmm.entries WHERE uid=${id})+${delta}::int>=0
       RETURNING id,uid), entry AS (
       INSERT INTO otpmm.entries(uid,record,amount,reason,actor) SELECT uid,id,${delta},${deposit?'manual deposit':'adjustment'},${uid} FROM adjustment)
       INSERT INTO otpmm.log(actor,action,target) SELECT ${uid},${(deposit?'deposit ':'adjust ')+delta},uid FROM adjustment RETURNING id`])
     if(!changes.length)throw Error()
     command=null
    }else if(op==='settings'&&valid){
      command=sql`UPDATE otpmm.settings SET notice=${title},price=${amount} WHERE id=1 RETURNING id`
    }else if(op==='release'){
      if(!form.has('verified'))throw Error()
      const released=await refundHeldOrder(sql,{id,states:['buying','review'],providerStatus:'released',patch:{releasedBy:uid,releasedAt:new Date().toISOString()},withoutProvider:true,staleBuying:true})
      if(!released)throw Error()
      await sql`INSERT INTO otpmm.log(actor,action,target) VALUES(${uid},'release',${id})`
      command=null
    }else if(op==='toggle'&&id!==uid){
     command=sql`WITH changed AS (UPDATE otpmm.members SET active=NOT active WHERE id=${id} RETURNING id),
      revoked AS (DELETE FROM otpmm.sessions WHERE uid IN (SELECT id FROM changed)) SELECT id FROM changed`
    }else throw Error()
    if(command){const [rows]=await sql.transaction([command,sql`INSERT INTO otpmm.log(actor,action,target) VALUES(${uid},${op},${id})`])
    if(!rows.length)throw Error()}
   }
  }
 }catch(error){
  next=error instanceof ActionError&&error.next?error.next:page+'&error='+encodeURIComponent(error instanceof ActionError?error.code:op)
 }
 redirect(next)
}

export async function readPage(staff,ids){
 if(typeof staff!=='boolean'||!Array.isArray(ids)||!ids.length||ids.length>20||!ids.every(x=>/^\d{1,19}$/.test(String(x))))throw Error('Invalid page')
 const sql=await database(),user=await current(sql,(await cookies()).get('otp_session')?.value)
 if(!user||(staff&&!user.admin))throw Error('Sign in required')
 await sql`INSERT INTO otpmm.notification_reads(uid,notice)
 SELECT ${user.id},id FROM otpmm.notifications WHERE staff=${staff} AND (uid IS NULL OR uid=${user.id})
 AND id=ANY(${ids}::bigint[]) ON CONFLICT DO NOTHING`
}
