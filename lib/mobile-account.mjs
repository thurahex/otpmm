import {checkout,ActionError} from './checkout.mjs'
import {syncDueOrders,normalizeSms} from './orders.mjs'
import {submitDeposit} from './submit-deposit.mjs'
import {after} from 'next/server'
import {methods} from './payments.mjs'
import {preferences} from './directory.mjs'
import {configured} from './receipts.mjs'
import {notifyDeposit} from './deposit-mail.mjs'
import {limit,hash} from './cloud.mjs'
import {deliver} from './mobile-push.mjs'

export async function account(sql,uid,body,reply,device){
 const op=body.op
 if(op==='detail'){
  if(!Number.isSafeInteger(body.id))return reply({},400)
  await limit(sql,'detail:'+uid,60)
  const [row]=await sql`SELECT a.phone,a.sms,a.state,a.id FROM otpmm.activity a
   JOIN otpmm.mobile d ON d.uid=a.uid AND d.device=${hash(device)} AND d.expires>now()
   WHERE a.uid=${uid} AND a.kind='order' AND a.id=${body.id}`
  if(!row)return reply({},404)
  const readable=['waiting','received','completed'].includes(row.state)
  return reply({id:row.id,phone:readable?row.phone||'':'',messages:readable?normalizeSms(row.sms).map(s=>s.text||s.code).filter(Boolean):[]})
 }
 if(op==='refreshOrders'){
  await limit(sql,'refresh:'+uid,150)
  const changed=await syncDueOrders(sql,uid)
  if(changed&&process.env.FCM_SERVICE_ACCOUNT)after(()=>deliver(sql))
 }
 const [settings]=await sql`SELECT price,options FROM otpmm.settings WHERE id=1`
 const cfg=preferences(settings.options)
 if(['order','cancel','finish'].includes(op)){
  await limit(sql,'user:'+uid,90)
  if(op==='order'){
   if(body.confirmed!==true||typeof body.key!=='string'||!/^[a-f0-9-]{36}$/.test(body.key)||
     ![body.country,body.service].every(v=>typeof v==='string'&&v.trim()&&v.length<=120&&!v.includes(' · '))||
     typeof body.operator!=='string'||body.operator.length>100)return reply({},400)
  }else if(!Number.isSafeInteger(body.id)||body.id<1)return reply({},400)
  if(process.env.FCM_SERVICE_ACCOUNT)after(()=>deliver(sql))
  try{
   const next=await checkout({sql,uid,settings,token:device,mobile:true,op,id:body.id,key:body.key,
    title:op==='order'?['5SIM',body.country,body.service].join(' · '):'',amount:body.amount,operator:body.operator})
   return reply({ok:true,id:Number(new URL(next,'https://otpmm.com').searchParams.get('order'))})
  }catch(error){
   if(!(error instanceof ActionError))throw error
   const safe=['INSUFFICIENT_FUNDS','PAUSED','NO_NUMBERS','REVIEW','PRICE_CHANGED','CANCEL_NOT_ALLOWED','FINISH_NOT_ALLOWED','SMS_ALREADY_RECEIVED','ORDERS_DISABLED']
   return reply({error:safe.includes(error.code)?error.code:'UNAVAILABLE'},409)
  }
 }
 if(!['sync','refreshOrders'].includes(op)){
  await limit(sql,'user:'+uid,90)
  const title=String(body.text||'').trim()
  if(op!=='deposit'&&(!title||title.length>500))return reply({},400)
  if(op==='deposit'){
   if(typeof body.image!=='string'||!body.image||body.image.length>1066668)return reply({},400)
   const file=new File([Buffer.from(body.image,'base64')],'receipt.jpg',{type:'image/jpeg'})
   const result=await submitDeposit({sql,settings,cfg,uid,amount:body.amount,version:body.version,file,token:device,mobile:true})
   if(result.status!==200)return reply({},result.status)
   after(()=>notifyDeposit({id:result.id,amount:body.amount,uid}))
  }else if(op==='ticket'){
   if(!/^[a-f0-9-]{36}$/.test(body.request||''))return reply({},400)
   await sql`INSERT INTO otpmm.activity(uid,kind,title,state,request)
    VALUES(${uid},'ticket',${title},'open',${uid+':ticket:'+body.request}) ON CONFLICT(request) DO NOTHING`
  }else if(op==='reply'){
   if(!Number.isSafeInteger(body.ticket))return reply({},400)
   const rows=await sql`INSERT INTO otpmm.messages(record,uid,staff,body)
    SELECT id,${uid},false,${title} FROM otpmm.activity WHERE id=${body.ticket} AND uid=${uid} AND kind='ticket' AND state='open' RETURNING id`
   if(!rows.length)return reply({},409)
  }else return reply({},400)
  if(process.env.FCM_SERVICE_ACCOUNT)after(()=>deliver(sql))
  return reply({ok:true})
 }
 const [data]=await sql`SELECT
 (SELECT email FROM otpmm.members WHERE id=${uid}) AS email,
 (SELECT coalesce(sum(amount),0) FROM otpmm.entries WHERE uid=${uid}) AS balance,
 (SELECT json_agg(e) FROM (SELECT amount,reason,created FROM otpmm.entries WHERE uid=${uid} ORDER BY id DESC LIMIT 30) e) AS ledger,
 (SELECT json_agg(n) FROM (SELECT id,body,created FROM otpmm.notifications WHERE NOT staff AND (uid IS NULL OR uid=${uid}) ORDER BY id DESC LIMIT 30) n) AS inbox,
 (SELECT json_agg(o) FROM (SELECT id,amount,state,created,expires,split_part(title,' · ',2) AS country,split_part(title,' · ',3) AS service
   FROM otpmm.activity WHERE uid=${uid} AND kind='order' ORDER BY (state IN ('waiting','received','buying','review')) DESC,id DESC LIMIT 100) o) AS orders,
 (SELECT json_agg(d) FROM (SELECT id,amount,state,created FROM otpmm.activity WHERE uid=${uid} AND kind='deposit' ORDER BY id DESC LIMIT 20) d) AS deposits,
 (SELECT json_agg(t) FROM (SELECT id,title,state,created,
   (SELECT json_agg(msg ORDER BY msg.id) FROM (SELECT id,body,staff,created FROM otpmm.messages WHERE record=a.id ORDER BY id DESC LIMIT 50) msg) AS messages
   FROM otpmm.activity a WHERE uid=${uid} AND kind='ticket' ORDER BY id DESC LIMIT 20) t) AS tickets`
 const payment=cfg.deposits&&!cfg.paused?methods(cfg).filter(m=>m.enabled).map(({version,name,account,recipient,min,max,note})=>({version,name,account,recipient,min,max,note})):[]
 return reply({...data,canOrder:!cfg.paused&&cfg.orders&&cfg.five,balance:String(data.balance),inbox:data.inbox||[],ledger:data.ledger||[],methods:payment,receipts:configured()})
}
