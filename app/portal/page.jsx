import ReturnToApp from './ReturnToApp'
import MobileLink from './MobileLink'
import Brand from '../Brand'
import {metadataFor,pages} from '../../lib/seo.mjs'
export async function generateMetadata({searchParams}){
 const q=await searchParams,key=String(q.tab||'home')
 if(!Object.hasOwn(pages,key)||(await cookies()).has('otp_session'))return metadataFor(Object.hasOwn(pages,key)?'account':key)
 try{
  const sql=await database()
  const [row]=await sql`SELECT options->'seo' AS seo FROM otpmm.settings WHERE id=1`
  return metadataFor(key,row?.seo)
 }catch{return metadataFor(key)}
}
import Rules from './Rules'
import TopUp from './TopUp'
import './responsive.css'
import Inbox from '../Inbox'
import OrderUpdates from '../OrderUpdates'
import Copy from '../Copy'
import Submit from '../Submit'
import {unread} from '../../lib/inbox.mjs'
import {orderStatus} from '../../lib/orders.mjs'
import {configured as supplierReady} from '../../lib/fivesim.mjs'
import {Bell} from 'lucide-react'
import {methods} from '../../lib/payments.mjs'
import Drawer from '../Drawer'
import {customerTitle} from '../../lib/quotes.mjs'
import {snapshot} from '../../lib/feed.mjs'
import {redirect} from 'next/navigation'
import {preferences,offer,publicSettings} from '../../lib/directory.mjs'
import {cookies} from 'next/headers'
import {randomUUID} from 'node:crypto'
import {Moon,LogOut,Wallet,Bookmark,LifeBuoy,Settings2,LayoutGrid,ShoppingBag,ShieldCheck} from 'lucide-react'
import {database,current,isAdmin} from '../../lib/cloud.mjs'
import {configured} from '../../lib/receipts.mjs'
import {update} from './actions'
import Explorer from './Explorer'
import Orders from './Orders'
import Security from './Security'
import './portal.css'
import './market.css'
import './orders.css'

export const maxDuration=60

export default async function Portal({searchParams}){
 const q=await searchParams,jar=await cookies(),en=jar.get('lang')?.value==='en'
 const t=(a,b)=>en?a:b,token=jar.get('otp_session')?.value
 let count=0,activeOrders=0,orderRevision='',sql,user,failed=false,settings={price:500},balance=0,rows=[],orderViews=[],messages=[],members=[],ledger=[],stats={},logs=[],security=null
 const menus=[['home',t('Explore','ရှာရန်'),LayoutGrid],['saved',t('Saved','သိမ်းထားသည်'),Bookmark],['orders',t('Orders','အော်ဒါ'),ShoppingBag],['wallet',t('Wallet','ငွေစာရင်း'),Wallet],['inbox',t('Notifications','အသိပေးချက်'),Bell],['support',t('Support','အကူအညီ'),LifeBuoy],['security',t('Security','လုံခြုံရေး'),ShieldCheck],['admin',t('Admin','စီမံရန်'),Settings2]]
 const requested=String(q.tab||'home'),page=Math.min(10000,Math.max(1,parseInt(q.p)||1)),offset=(page-1)*20
 let tab=['signin','signup','privacy','terms'].includes(requested)?requested:'home'
 try{
  if(token||['home','signin','signup'].includes(tab)){
   sql=await database()
   user=await current(sql,token)
   ;[settings]=await sql`SELECT price,notice,options FROM otpmm.settings WHERE id=1`
   if(user){
    if(!['terms','privacy'].includes(tab))tab=menus.some(([key])=>key===requested&&(key!=='admin'||user.admin))?requested:'home'
    const [info]=await sql`SELECT price,notice,options,(SELECT coalesce(sum(amount),0) FROM otpmm.entries WHERE uid=${user.id}) AS balance FROM otpmm.settings WHERE id=1`
    count=await unread(sql,user.id,false)
    ;({active:activeOrders,revision:orderRevision}=await orderStatus(sql,user.id))
    settings=info;balance=Number(info.balance)
    if(['wallet','orders','saved','support'].includes(tab)){
     const kind={wallet:'deposit',orders:'order',saved:'saved',support:'ticket'}[tab]
     if(tab==='orders')rows=await sql`SELECT * FROM otpmm.activity WHERE uid=${user.id} AND kind='order' ORDER BY id DESC LIMIT 500`
     else rows=tab==='admin'?await sql`SELECT a.*,m.email FROM otpmm.activity a JOIN otpmm.members m ON m.id=a.uid WHERE kind<>'saved' ORDER BY (state IN ('pending','open')) DESC,a.id DESC LIMIT 21 OFFSET ${offset}`:
      await sql`SELECT * FROM otpmm.activity WHERE uid=${user.id} AND kind=${kind} ORDER BY id DESC LIMIT 21 OFFSET ${offset}`
     if(tab==='saved')await Promise.all(rows.map(async r=>{try{r.currentPrice=(await snapshot(r.title,settings)).price}catch{r.currentPrice=null}}))
     const ids=rows.filter(x=>x.kind==='ticket').map(x=>x.id)
     if(ids.length)messages=await sql`SELECT * FROM otpmm.messages WHERE record=ANY(${ids}::int[]) ORDER BY id`
     if(tab==='wallet')ledger=await sql`SELECT * FROM otpmm.entries WHERE uid=${user.id} ORDER BY id DESC LIMIT 30`
     if(tab==='orders')orderViews=rows.map(r=>{
      const [,country,service]=String(r.title||'').split(' · ')
      const displayStatus=r.state==='completed'?'finished':r.state==='buying'||r.state==='waiting'?'pending':r.state==='received'?'received':r.state==='banned'?'banned':r.state==='review'?'review':r.state==='refunded'?(r.provider_status==='TIMEOUT'?'timeout':'canceled'):r.state
      return {id:r.id,amount:Number(r.amount),state:r.state,displayStatus,service:service||'',country:country||'',iso:r.quote?.iso||'',operator:r.quote?.operator||'',phone:r.phone||'',sms:Array.isArray(r.sms)?r.sms:[],created:new Date(r.created).toISOString(),expires:r.expires?new Date(r.expires).toISOString():null}
     })
    }
    if(tab==='security'){
     const [member]=await sql`SELECT identity,password IS NOT NULL AS password_set,totp_enabled,jsonb_array_length(recovery) AS recovery_count FROM otpmm.members WHERE id=${user.id}`
     if(member)security={method:member.identity.startsWith('google:')?'google':'password',passwordSet:Boolean(member.password_set),totpEnabled:Boolean(member.totp_enabled),recoveryCount:Number(member.recovery_count||0),adminMember:isAdmin({identity:member.identity,email:user.email})}
    }
   }
  }
 }catch(e){failed=true;user=null;tab='signin';console.error('Portal database error',e?.code||'unavailable')}
 if(tab==='admin'&&user?.admin)redirect('/admin')
 const admin=false,cfg=preferences(settings.options)
 const hidden=(name,value)=><input type="hidden" name={name} value={value}/>
 const base=hidden('tab',tab)
 const btn=(op,label)=><button name="op" value={op}>{label}</button>
 const action=(op,label,id=0)=><form className={['theme','out'].includes(op)?'desktopAccount':undefined} action={update}>{base}{hidden('id',id)}{btn(op,label)}</form>
 const stamp=d=>new Date(d).toLocaleString('en-GB',{timeZone:'Asia/Yangon',dateStyle:'medium',timeStyle:'short'})
 const label={
  adjusted:['Adjusted','ပြင်ဆင်ပြီး'],open:['Open','ဖွင့်ထားသည်'],closed:['Closed','ပိတ်ပြီး'],pending:['Pending review','စစ်ဆေးဆဲ'],
  approved:['Approved','အတည်ပြုပြီး'],rejected:['Rejected','ငြင်းပယ်ပြီး'],simulated:['Test','စမ်းသပ်ပြီး'],refunded:['Refunded','ပြန်အမ်းပြီး'],saved:['Saved','သိမ်းထားသည်'],
  buying:['Preparing','ပြင်ဆင်နေသည်'],waiting:['Waiting for SMS','SMS စောင့်နေသည်'],received:['SMS received','SMS ရောက်ပြီး'],
  completed:['Completed','ပြီးဆုံးပြီး'],banned:['Number rejected','နံပါတ် ငြင်းပယ်ခံရ'],review:['Under review','စစ်ဆေးနေသည်']
 }
 const stateText=value=>label[value]?.[en?0:1]||value
 const errorMessages={
  order:['This number is unavailable. Your wallet was not charged.','ဤနံပါတ် မရနိုင်ပါ။ ပိုက်ဆံအိတ်မှ နှုတ်မထားပါ။'],
  PAUSED:['Number purchases are paused for maintenance.','ပြုပြင်နေသဖြင့် နံပါတ်ဝယ်ယူမှု ခေတ္တရပ်ထားသည်။'],
  ORDERS_DISABLED:['Number purchases are currently disabled.','နံပါတ်ဝယ်ယူမှုကို ခေတ္တပိတ်ထားသည်။'],
  RECEIPT_DUPLICATE:['This screenshot has already been submitted. Check your top-up history or contact support.','ဤပြေစာပုံကို တင်ထားပြီးပါပြီ။ ငွေဖြည့်မှတ်တမ်းကို စစ်ပါ။'],
  RECEIPT_FAILED:['Receipt upload failed. Check your wallet before retrying.','ပြေစာတင်၍ မရပါ။ ထပ်မတင်မီ ငွေစာရင်းကို စစ်ဆေးပါ။'],
  NO_SUPPLIER:['Number purchases are temporarily unavailable.','နံပါတ်ဝယ်ယူမှု ခေတ္တ မရနိုင်ပါ။'],
  UNAVAILABLE:['This number is unavailable right now. Your wallet was not charged.','ဤနံပါတ် ယခု မရနိုင်ပါ။ ပိုက်ဆံအိတ်မှ နှုတ်မထားပါ။'],
  PRICE_CHANGED:['Price changed. Review the latest price before trying again. Your wallet was not charged.','ဈေးနှုန်း ပြောင်းလဲသွားပါသည်။ နောက်ဆုံးဈေးနှုန်းကို ပြန်စစ်ပါ။ ငွေမဖြတ်ထားပါ။'],
  INSUFFICIENT_FUNDS:['Not enough wallet balance. Top up first.','ပိုက်ဆံအိတ်လက်ကျန် မလုံလောက်ပါ။ ငွေအရင်ဖြည့်ပါ။'],
  NO_NUMBERS:['No numbers are available for this service right now. Your wallet was not charged.','ဤဝန်ဆောင်မှုအတွက် နံပါတ် မရနိုင်သေးပါ။ ပိုက်ဆံအိတ်မှ နှုတ်မထားပါ။'],
  SUPPLIER_BALANCE:['Number purchases are temporarily unavailable. Your wallet was not charged.','နံပါတ်ဝယ်ယူမှု ခေတ္တ မရနိုင်ပါ။ ပိုက်ဆံအိတ်မှ နှုတ်မထားပါ။'],
  SUPPLIER_AUTH:['Number purchases are temporarily unavailable. Your wallet was not charged.','နံပါတ်ဝယ်ယူမှု ခေတ္တ မရနိုင်ပါ။ ပိုက်ဆံအိတ်မှ နှုတ်မထားပါ။'],
  SUPPLIER_RATING:['Number purchases are temporarily unavailable. Your wallet was not charged.','နံပါတ်ဝယ်ယူမှု ခေတ္တ မရနိုင်ပါ။ ပိုက်ဆံအိတ်မှ နှုတ်မထားပါ။'],
  SUPPLIER_BUSY:['The supplier is busy. Your wallet was not charged. Please try again shortly.','ပံ့ပိုးသူ ဝန်များနေပါသည်။ ပိုက်ဆံအိတ်မှ နှုတ်မထားပါ။ ခဏနေ ထပ်စမ်းပါ။'],
  SUPPLIER_UNAVAILABLE:['The supplier could not be reached. Please try again.','ပံ့ပိုးသူနှင့် ချိတ်ဆက်၍ မရပါ။ ထပ်စမ်းပါ။'],
  REVIEW:['Payment is held while support checks this order with the supplier. Check Orders for updates.','ငွေကို ခေတ္တထိန်းထားပြီး ပံ့ပိုးသူနှင့် စစ်ဆေးနေသည်။ အော်ဒါစာရင်းတွင် ကြည့်ပါ။'],
  CANCEL_NOT_ALLOWED:['This order can no longer be canceled.','ဤအော်ဒါကို ပယ်ဖျက်၍ မရတော့ပါ။'],
  SMS_ALREADY_RECEIVED:['An SMS has already arrived. Your code is shown in the order.','SMS ရောက်လာပြီဖြစ်၍ ကုဒ်ကို အော်ဒါတွင် ကြည့်ပါ။'],
  FINISH_NOT_ALLOWED:['This order cannot be finished yet.','ဤအော်ဒါကို ယခု မပြီးဆုံးသေးပါ။'],
  FINISH_FAILED:['Could not finish the order. Please try again.','အော်ဒါကို ပြီးဆုံး၍ မရပါ။ ထပ်စမ်းပါ။'],
  ORDER_NOT_FOUND:['Order not found.','အော်ဒါ မတွေ့ပါ။'],
  passwd:['Could not update password. Check your current password, use at least 12 characters and make sure both new passwords match.','စကားဝှက်ပြောင်း၍ မရပါ။ လက်ရှိစကားဝှက်ကို စစ်ပါ၊ အနည်းဆုံး ၁၂ လုံးသုံးပါ၊ စကားဝှက်အသစ်နှစ်ခု တူညီကြောင်း စစ်ပါ။'],
  google:['Google sign-in failed. Please try again.','Google အကောင့်ဝင်၍ မရပါ။']
 }
 const errorText=code=>{const m=errorMessages[code];return m?m[en?0:1]:t('Request failed. Check your details or try again later.','မအောင်မြင်ပါ။ အချက်အလက်ကို စစ်ပြီး ပြန်ကြိုးစားပါ။')}
 const liveSupplier=supplierReady(),purchasing=cfg.orders&&cfg.five&&liveSupplier&&!cfg.paused
 if(tab==='signup'&&!cfg.signup)tab='signin'
 const signup=tab==='signup'
 return <div className="portal">{user&&jar.has("otp_return")&&<ReturnToApp en={en} email={user.email}/>}{user&&<OrderUpdates active={activeOrders} revision={orderRevision}/>}<header><div className="wrap row"><Drawer label={t('Menu','မီနူး')} closeLabel={t('Close menu','ပိတ်ရန်')}>{user?<nav>{menus.filter(([id])=>id!=='inbox'&&(id!=='admin'||user.admin)).map(([id,label,Icon])=><a key={id} href={id==='admin'?'/admin':'/portal?tab='+id} aria-current={tab===id?'page':undefined}><Icon size={17}/>{label}</a>)}</nav>:<nav><a href="/portal">{t('Explore','ရှာရန်')}</a><a href="/portal?tab=signin">{t('Sign in','အကောင့်ဝင်ရန်')}</a><a href="/privacy">Privacy</a><a href="/terms">Terms</a></nav>}<form className="menuPreferences" action={update}>{base}<button name="op" value="theme"><Moon size={18}/>{t('Light / dark mode','အလင်း / အမှောင်')}</button>{user&&<button name="op" value="out"><LogOut size={18}/>{t('Sign out','အကောင့်ထွက်ရန်')}</button>}</form></Drawer><a className="brand" href="/portal"><Brand name={cfg.brand}/></a>
 {user&&<a className="walletQuick" href="/portal?tab=wallet"><Wallet size={16}/>{balance.toLocaleString('en-US')} MMK</a>}<div className="actions">{action('lang',en?'မြန်မာ':'EN')}{action('theme',<Moon size={17} aria-label="Theme"/>)}{user&&<a className="inboxBell" href="/portal?tab=inbox" aria-label={'Notifications, '+count+' unread'} title="Notifications"><Bell size={20}/>{count>0&&<span>{count>99?'99+':count}</span>}</a>}{user?action('out',<LogOut size={18} aria-label="Sign out"/>):<a className="primary" href="/portal?tab=signin">{t('Sign in','အကောင့်ဝင်ရန်')}</a>}</div></div></header>
 <main className="wrap">
 {user&&<nav>{menus.filter(([id])=>id!=='inbox'&&(id!=='admin'||user.admin)).map(([id,label,Icon])=><a key={id} href={id==='admin'?'/admin':'/portal?tab='+id} aria-current={tab===id?'page':undefined}><Icon size={17}/>{label}</a>)}</nav>}
 {failed&&<p role="alert">{t('Database unavailable. Please retry shortly.','ဒေတာဘေ့စ် ချိတ်ဆက်၍ မရသေးပါ။ ခဏနေ ပြန်ကြိုးစားပါ။')} <a href="/catalog">Catalog</a></p>}
 {q.error&&<p role="alert">{errorText(String(q.error))}</p>}
 {q.ok&&<p role="status">{tab==='orders'?(q.placed?t('Order placed. Keep this page open for live SMS updates.','အော်ဒါ တင်ပြီးပါပြီ။ SMS အလိုအလျောက် ပြရန် စာမျက်နှာကို ဖွင့်ထားပါ။'):t('Order updated.','အော်ဒါ အပ်ဒိတ်ဖြစ်ပြီး')):t('Saved','သိမ်းပြီးပါပြီ')}</p>}
 {user&&tab==='inbox'&&<Inbox sql={sql} uid={user.id} base={base} page={page}/>}
 {cfg.paused&&<p role="alert">{t('Maintenance in progress. Support is available.','ပြုပြင်နေပါသည်။ အကူအညီ ရယူနိုင်ပါသည်။')}</p>}
 {settings.notice&&<article>{settings.notice}</article>}

 {tab==='home'&&!user&&<div className="intro"><h1>{t('SMS services','SMS ဝန်ဆောင်မှုများ')}</h1>{cfg.signup&&<a href="/portal?tab=signup">{t('Create account','အကောင့်ဖွင့်ရန်')} ↗</a>}</div>}
 {!cfg.paused&&!purchasing&&<p className="note">{t('Number purchases are currently unavailable. Browsing and saved items remain available.','နံပါတ်ဝယ်ယူမှုကို ခေတ္တ မရနိုင်ပါ။ ကြည့်ရှုခြင်းနှင့် သိမ်းထားသည့်အရာများ ဆက်သုံးနိုင်ပါသည်။')}</p>}
 {((tab==='home'&&!cfg.paused)||tab==='orders'||tab==='saved')&&<Rules en={en}/>}
 {tab==='home'&&!cfg.paused&&<Explorer en={en} member={!!user} settings={publicSettings(settings)} ping={!!process.env.PING_API_KEY} live={liveSupplier}/>}
 {['signin','signup'].includes(tab)&&<article className="access"><h2>{signup?t('Create account','အကောင့်ဖွင့်ရန်'):t('Welcome back','အကောင့်ဝင်ရန်')}</h2>
 {process.env.GOOGLE_CLIENT_ID&&process.env.GOOGLE_CLIENT_SECRET&&<a className="oauth" href="/api/auth/google">{t('Continue with Google','Google ဖြင့် ဝင်ရန်')}</a>}
 <form action={update}>{base}<label>{t('Email','အီးမေးလ်')}<input type="email" name="email" autoComplete="email" required/></label>
 <label>{t('Password · 12 characters minimum','စကားဝှက် · အနည်းဆုံး ၁၂ လုံး')}<input name="password" type="password" autoComplete={signup?'new-password':'current-password'} minLength={12} maxLength={128} required/></label>
 {btn(signup?'signup':'signin',signup?t('Register','မှတ်ပုံတင်ရန်'):t('Sign in','ဝင်ရန်'))}</form>
 {cfg.signup&&<a href={'/portal?tab='+(signup?'signin':'signup')}>{signup?t('Sign in','ဝင်ရန်'):t('Create account','အကောင့်အသစ်ဖွင့်ရန်')} ↗</a>}</article>}
 {tab==='privacy'&&<article><h2>Privacy · ကိုယ်ရေးအချက်အလက်</h2><p>We store your account email, sign-in identifier, saved items, wallet activity, support messages and live order details in Neon. When you buy a number, the selected country, service and order status are shared with an external SMS provider to allocate the number and receive SMS; the SMS content is stored with your order. Session cookies keep you signed in for up to 24 hours. Uploaded transfer receipts are stored privately in Cloudflare R2 and accessible to their owner and administrators. Redact unrelated personal details. Request deletion through Support.</p><p>အကောင့်၊ ငွေစာရင်း၊ အကူအညီတောင်းစာနှင့် နံပါတ်အော်ဒါအချက်အလက်များကို သိမ်းဆည်းပါသည်။ နံပါတ်ဝယ်သောအခါ ပြင်ပ SMS ဝန်ဆောင်မှုပေးသူထံ နိုင်ငံ၊ ဝန်ဆောင်မှုနှင့် အော်ဒါအခြေအနေကို မျှဝေပြီး SMS ကို အော်ဒါတွင် သိမ်းဆည်းပါသည်။ ကိုယ်ရေးအချက်အလက်များကို ဖုံးထားပါ။ ဖျက်လိုပါက အကူအညီမှ ဆက်သွယ်ပါ။</p></article>}
 {tab==='terms'&&<Rules en={en} full/>}
 {user&&tab!=='home'&&tab!=='inbox'&&menus.some(x=>x[0]===tab)&&<>
 {tab!=='orders'&&tab!=='wallet'&&tab!=='security'&&<h2>{menus.find(x=>x[0]===tab)[1]}</h2>}
 {tab==='wallet'&&<TopUp receipts={configured()} en={en} balance={balance} requestKey={randomUUID()} paused={cfg.paused} options={cfg.deposits&&!cfg.paused?methods(cfg).filter(m=>m.enabled):[]}/>} 
 {tab==='support'&&<article><form action={update}>{base}{hidden('key',randomUUID())}<textarea maxLength={500} name="title" placeholder={t('Describe your issue. Never share passwords or codes.','အခက်အခဲကို ရေးပါ။ စကားဝှက်နှင့် ကုဒ်များ မပို့ပါနှင့်။')} required/>{btn('ticket',t('Open ticket','အကူအညီ တောင်းရန်'))}</form></article>}
 {tab==='security'&&security&&<MobileLink en={en}/>}
 {tab==='security'&&security&&<Security en={en} email={user.email} method={security.method} passwordSet={security.passwordSet} admin={user.admin} adminMember={security.adminMember} totpEnabled={security.totpEnabled} recoveryCount={security.recoveryCount}/>}

 {tab==='orders'&&<Orders en={en} orders={orderViews}/>}
 {tab!=='orders'&&tab!=='security'&&<>
 {tab==='wallet'&&rows.length>0&&<h3>{t('Top-up requests','ငွေဖြည့်မှတ်တမ်း')}</h3>}
 {tab!=='wallet'&&!rows.length&&<article>{t('No activity yet','မှတ်တမ်း မရှိသေးပါ')}<a href="/portal">{t('Explore services','ဝန်ဆောင်မှုများ ရှာရန်')} ↗</a></article>}
 {rows.slice(0,20).map(r=><article key={r.id}>
 <div className="row"><small>#{r.id} · {stamp(r.created)} MMT {admin&&' · '+r.email+' · '+r.kind}</small><em>{stateText(r.state)}</em></div>
 <h3>{['order','saved'].includes(r.kind)?customerTitle(r.title):r.title}</h3>{r.amount>0&&<strong>{r.amount.toLocaleString()} {'MMK'}</strong>}
 {r.kind==='order'&&<div className="orderLive">
 {r.phone&&<div className="numberLine"><span>{t('Number','နံပါတ်')}</span><strong>{r.phone}</strong><Copy text={r.phone} label={t('Copy number','နံပါတ်ကူးရန်')}/></div>}
 {['waiting','received'].includes(r.state)&&r.expires&&<small>{t('Expires','သက်တမ်းကုန်')} · {stamp(r.expires)} MMT</small>}
 {Array.isArray(r.sms)&&r.sms.map((m,i)=><div className="sms" key={i}>
 <small>{m.sender||'SMS'}{m.date?' · '+stamp(m.date):''}</small>
 {m.code&&<div className="codeLine"><code>{m.code}</code><Copy text={m.code} label={t('Copy code','ကုဒ်ကူးရန်')}/></div>}
 {m.text&&<p>{m.text}</p>}
 </div>)}
 {r.state==='waiting'&&<p>{t('Waiting for SMS. Keep this page open; the code appears here automatically.','SMS စောင့်နေသည်။ စာမျက်နှာကို ဖွင့်ထားပါ။ ကုဒ်ကို ဤနေရာတွင် အလိုအလျောက် ပြသပါမည်။')}</p>}
 {r.state==='received'&&<p>{t('Code received. Copy it, then finish the order.','ကုဒ်ရောက်ပြီ။ ကူးယူပြီး အော်ဒါကို ပြီးဆုံးပါ။')}</p>}
 {r.state==='review'&&<p>{t('Payment is held while support checks this order with the supplier. Check this page for updates.','ငွေကို ခေတ္တထိန်းထားပြီး ပံ့ပိုးသူနှင့် စစ်ဆေးနေသည်။ အပ်ဒိတ်အတွက် ဤစာမျက်နှာကို ပြန်ကြည့်ပါ။')}</p>}
 {r.state==='banned'&&<p>{t('The supplier rejected this number as already used. It is not refundable under supplier rules. Contact Support if you need help.','ပံ့ပိုးသူက ဤနံပါတ်ကို အသုံးပြုပြီးဟု ငြင်းပယ်ထားသည်။ ပံ့ပိုးသူစည်းမျဉ်းအရ ပြန်အမ်းမည်မဟုတ်ပါ။ အကူအညီလိုပါက Support သို့ ဆက်သွယ်ပါ။')}</p>}
 {r.state==='refunded'&&<p>{t('This order was refunded to your wallet.','ဤအော်ဒါအတွက် ငွေကို ပိုက်ဆံအိတ်သို့ ပြန်အမ်းပြီးပါပြီ။')}</p>}
 {r.state==='waiting'&&<form className="line" action={update}>{base}{hidden('id',r.id)}<Submit name="op" value="cancel" pending={t('Canceling…','ပယ်ဖျက်နေသည်…')}>{t('Request cancellation','ပယ်ဖျက်ရန် တောင်းဆိုမည်')}</Submit></form>}
 {r.state==='received'&&<form className="line" action={update}>{base}{hidden('id',r.id)}<Submit name="op" value="finish" pending={t('Finishing…','ပြီးဆုံးနေသည်…')}>{t('I have the code · Finish','ကုဒ်ရပြီ · ပြီးဆုံးရန်')}</Submit></form>}
 </div>}
 {r.receipt&&!r.receipt.startsWith('pending:')&&<a href={'/portal/receipt?id='+r.id}>{t('View receipt','ပြေစာကြည့်ရန်')}</a>}
 {r.state==='pending'&&!admin&&!r.receipt&&configured()&&<form className="line" action={update}>{base}{hidden('id',r.id)}<label>{t('Transfer receipt · hide private details','ငွေလွှဲပြေစာ')} · 800 KB<input type="file" name="image" accept="image/jpeg,image/png,image/webp" required/></label>{btn('receipt',t('Upload','တင်ရန်'))}</form>}
 {admin&&r.state==='pending'&&<div className="actions">{action('approve','Approve',r.id)}{action('reject','Reject',r.id)}</div>}
 {admin&&r.state==='simulated'&&action('refund','Refund',r.id)}
 {r.kind==='saved'&&<div className="actions">{cfg.orders&&liveSupplier&&r.title.startsWith('5SIM · ')&&r.currentPrice!=null&&offer(r.title,settings).visible&&<form action={update}>{base}{hidden('key',randomUUID())}{hidden('title',customerTitle(r.title))}{hidden('amount',r.currentPrice)}<Submit name="op" value="order" pending={t('Buying…','ဝယ်ယူနေသည်…')}>{t('Buy number','နံပါတ်ဝယ်ရန်')+' · '+r.currentPrice}</Submit></form>}{action('remove',t('Remove','ဖယ်ရန်'),r.id)}</div>}
 {r.kind==='ticket'&&<>{messages.filter(m=>m.record===r.id).map(m=><p key={m.id}><strong>{m.staff?'Admin':'User'}</strong> · {m.body}</p>)}
 {r.state==='open'&&<><form className="line" action={update}>{base}{hidden('id',r.id)}<input name="title" maxLength={500} placeholder={t('Reply','စာပြန်ရန်')} required/>{btn('reply',t('Send','ပို့ရန်'))}</form>{admin&&action('close','Close',r.id)}</>}</>}
 </article>)}
 <div className="row">{page>1&&<a href={'/portal?tab='+tab+'&p='+(page-1)}>← {t('Previous','ရှေ့သို့')}</a>}{rows.length>20&&<a href={'/portal?tab='+tab+'&p='+(page+1)}>{t('Next','နောက်သို့')} →</a>}</div>
 </>}
 {tab==='wallet'&&ledger.length>0&&<><h3>{t('Recent transactions','ငွေစာရင်းမှတ်တမ်း')}</h3>{ledger.map(l=><article key={l.id} className="row">#{l.record} · {l.reason} · {stamp(l.created)}<strong>{l.amount.toLocaleString()}</strong></article>)}</>}
 </>}
 {user&&<nav className="phoneDock" aria-label={t('Quick links','အမြန်သွားရန်')}>{['orders','saved','home','wallet','support'].map(key=>{const [,label,Icon]=menus.find(m=>m[0]===key);return <a key={key} href={'/portal?tab='+key} aria-current={tab===key?'page':undefined}><Icon size={21}/><span>{key==='wallet'?t('Top up','ငွေဖြည့်ရန်'):label}</span></a>})}</nav>}
 <footer className="row"><small>© {cfg.brand}</small><div className="actions"><a href="/privacy">Privacy</a><a href="/terms">Terms</a></div></footer>
 </main></div>
}
