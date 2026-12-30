import {cookies} from 'next/headers'
import {randomUUID} from 'node:crypto'
import {MessagesSquare,Moon,LogOut,Wallet,Bookmark,LifeBuoy,Settings2,LayoutGrid,ShoppingBag} from 'lucide-react'
import {database,current} from '../../lib/cloud.mjs'
import {configured} from '../../lib/receipts.mjs'
import {update} from './actions'
import Explorer from './Explorer'
import './portal.css'

export default async function Portal({searchParams}){
 const q=await searchParams,jar=await cookies(),en=jar.get('lang')?.value==='en'
 const t=(a,b)=>en?a:b,token=jar.get('otp_session')?.value
 let sql,user,failed=false,settings={price:500},balance=0,rows=[],messages=[],members=[],ledger=[],stats={},logs=[]
 const menus=[['home',t('Explore','ရှာရန်'),LayoutGrid],['saved',t('Saved','သိမ်းထားသည်'),Bookmark],['orders',t('Orders','အော်ဒါ'),ShoppingBag],['wallet',t('Wallet','ငွေစာရင်း'),Wallet],['support',t('Support','အကူအညီ'),LifeBuoy],['admin',t('Admin','စီမံရန်'),Settings2]]
 const requested=String(q.tab||'home'),page=Math.min(10000,Math.max(1,parseInt(q.p)||1)),offset=(page-1)*20
 let tab=['signin','signup','privacy','terms'].includes(requested)?requested:'home'
 try{
  if(token||['signin','signup'].includes(tab)){
   sql=await database()
   user=await current(sql,token)
   if(user){
    if(!['terms','privacy'].includes(tab))tab=menus.some(([key])=>key===requested&&(key!=='admin'||user.admin))?requested:'home'
    const [info]=await sql`SELECT price,notice,(SELECT coalesce(sum(amount),0) FROM otpmm.entries WHERE uid=${user.id}) AS balance FROM otpmm.settings WHERE id=1`
    settings=info;balance=Number(info.balance)
    if(['wallet','orders','saved','support','admin'].includes(tab)){
     const kind={wallet:'deposit',orders:'order',saved:'saved',support:'ticket'}[tab]
     rows=tab==='admin'?await sql`SELECT a.*,m.email FROM otpmm.activity a JOIN otpmm.members m ON m.id=a.uid WHERE kind<>'saved' ORDER BY (state IN ('pending','open')) DESC,a.id DESC LIMIT 21 OFFSET ${offset}`:
      await sql`SELECT * FROM otpmm.activity WHERE uid=${user.id} AND kind=${kind} ORDER BY id DESC LIMIT 21 OFFSET ${offset}`
     const ids=rows.filter(x=>x.kind==='ticket').map(x=>x.id)
     if(ids.length)messages=await sql`SELECT * FROM otpmm.messages WHERE record=ANY(${ids}::int[]) ORDER BY id`
     if(tab==='wallet')ledger=await sql`SELECT * FROM otpmm.entries WHERE uid=${user.id} ORDER BY id DESC LIMIT 30`
     if(tab==='admin'){
      members=await sql`SELECT id,email,active FROM otpmm.members WHERE email ILIKE ${'%'+String(q.email||'').slice(0,100)+'%'} ORDER BY id DESC LIMIT 30`
      ;[stats]=await sql`SELECT (SELECT count(*) FROM otpmm.members) AS users,count(*) FILTER(WHERE kind='order') AS orders,count(*) FILTER(WHERE state='pending') AS pending FROM otpmm.activity`
      logs=await sql`SELECT * FROM otpmm.log ORDER BY id DESC LIMIT 20`
     }
    }
   }
  }
 }catch(e){failed=true;user=null;tab='signin';console.error('Portal database error',e?.code||'unavailable')}
 const admin=tab==='admin'&&user?.admin
 const hidden=(name,value)=><input type="hidden" name={name} value={value}/>
 const base=hidden('tab',tab)
 const btn=(op,label)=><button name="op" value={op}>{label}</button>
 const action=(op,label,id=0)=><form action={update}>{base}{hidden('id',id)}{btn(op,label)}</form>
 const stamp=d=>new Date(d).toLocaleString('en-GB',{timeZone:'Asia/Yangon',dateStyle:'medium',timeStyle:'short'})
 const status={open:'ဖွင့်ထားသည်',closed:'ပိတ်ပြီး',pending:'စစ်ဆေးဆဲ',approved:'အတည်ပြုပြီး',rejected:'ငြင်းပယ်ပြီး',simulated:'စမ်းသပ်ပြီး',refunded:'ပြန်အမ်းပြီး',saved:'သိမ်းထားသည်'}
 const signup=tab==='signup'
 return <div className="portal"><header><div className="wrap row"><a className="brand" href="/portal"><MessagesSquare/>otpmm</a>
 <div className="actions">{action('lang',en?'မြန်မာ':'EN')}{action('theme',<Moon size={17} aria-label="Theme"/>)}{user?action('out',<LogOut size={18} aria-label="Sign out"/>):<a className="primary" href="/portal?tab=signin">{t('Sign in','အကောင့်ဝင်ရန်')}</a>}</div></div></header>
 <main className="wrap">
 {user&&<nav>{menus.filter(([id])=>id!=='admin'||user.admin).map(([id,label,Icon])=><a key={id} href={'/portal?tab='+id} aria-current={tab===id?'page':undefined}><Icon size={17}/>{label}</a>)}</nav>}
 {failed&&<p role="alert">{t('Database unavailable. Please retry shortly.','ဒေတာဘေ့စ် ချိတ်ဆက်၍ မရသေးပါ။ ခဏနေ ပြန်ကြိုးစားပါ။')} <a href="/catalog">Catalog</a></p>}
 {q.error&&<p role="alert">{q.error==='order'?t('Check your test balance, then refresh the price.','စမ်းသပ်လက်ကျန်ငွေနှင့် ဈေးနှုန်းကို စစ်ပါ။'):q.error==='google'?t('Google sign-in failed. Please try again.','Google အကောင့်ဝင်၍ မရပါ။'):t('Request failed. Check your details or try again later.','မအောင်မြင်ပါ။ အချက်အလက်ကို စစ်ပြီး ပြန်ကြိုးစားပါ။')}</p>}
 {q.ok&&<p role="status">{t('Saved','သိမ်းပြီးပါပြီ')}</p>}
 {settings.notice&&<article>{settings.notice}</article>}
 {user&&<section className="balance row"><div><small>{user.email}</small><h2>{balance.toLocaleString()} {t('test credits','စမ်းသပ်ငွေ')}</h2></div><a href="/portal?tab=wallet">{t('Add credits','စမ်းသပ်ငွေ ဖြည့်ရန်')} ↗</a></section>}
 {tab==='home'&&!user&&<section className="hero"><div><small>OTPMM　 /　 SMS DIRECTORY</small>
 <h1>{t('Find SMS services by country','နိုင်ငံအလိုက် SMS ဝန်ဆောင်မှုများ ရှာဖွေပါ')}</h1>
 <p>{t('Check availability, save services and try an order with test credits.','လက်ကျန်အရေအတွက် ကြည့်ပါ။ နှစ်သက်ရာ ဝန်ဆောင်မှုကို သိမ်းပြီး စမ်းသပ်ငွေဖြင့် ဝယ်ကြည့်ပါ။')}</p>
 <a href="/portal?tab=signup">{t('Create account','အကောင့်ဖွင့်ရန်')} ↗</a></div><MessagesSquare size={145} strokeWidth={1}/></section>}
 <p className="note">{t('Test mode · No real payments, phone numbers or SMS delivery.','စမ်းသပ်စနစ် · ငွေအစစ် မလွှဲပါနှင့်။ ဖုန်းနံပါတ်နှင့် SMS အစစ် မရရှိနိုင်သေးပါ။')}</p>
 {tab==='home'&&<Explorer en={en} member={!!user} price={settings.price} ping={!!process.env.PING_API_KEY}/>}
 {['signin','signup'].includes(tab)&&<article className="access"><h2>{signup?t('Create account','အကောင့်ဖွင့်ရန်'):t('Welcome back','အကောင့်ဝင်ရန်')}</h2>
 {process.env.GOOGLE_CLIENT_ID&&process.env.GOOGLE_CLIENT_SECRET&&<a className="oauth" href="/api/auth/google">{t('Continue with Google','Google ဖြင့် ဝင်ရန်')}</a>}
 <form action={update}>{base}<label>{t('Email','အီးမေးလ်')}<input type="email" name="email" autoComplete="email" required/></label>
 <label>{t('Password · 12 characters minimum','စကားဝှက် · အနည်းဆုံး ၁၂ လုံး')}<input name="password" type="password" autoComplete={signup?'new-password':'current-password'} minLength={12} maxLength={128} required/></label>
 {btn(signup?'signup':'signin',signup?t('Register','မှတ်ပုံတင်ရန်'):t('Sign in','ဝင်ရန်'))}</form>
 <p>{t('Use the same sign-in method each time. Google and password accounts are separate.','ဝင်ရောက်နည်း တစ်မျိုးတည်းကိုသာ အမြဲသုံးပါ။ Google နှင့် စကားဝှက်အကောင့် သီးခြားစီဖြစ်သည်။')}</p>
 <a href={'/portal?tab='+(signup?'signin':'signup')}>{signup?t('Sign in','ဝင်ရန်'):t('Create account','အကောင့်အသစ်ဖွင့်ရန်')} ↗</a></article>}
 {tab==='privacy'&&<article><h2>Privacy · ကိုယ်ရေးအချက်အလက်</h2><p>We store your account email, sign-in identifier, saved items, test activity and support messages in Neon. Session cookies keep you signed in for up to 24 hours. Uploaded test receipts are stored privately in Cloudflare R2 and accessible to their owner and administrators. Never upload real financial documents. Request deletion through Support.</p><p>အကောင့်၊ စမ်းသပ်မှတ်တမ်းနှင့် အကူအညီတောင်းစာများကို သိမ်းဆည်းပါသည်။ ငွေလွှဲပြေစာအစစ် မတင်ပါနှင့်။ ဖျက်လိုပါက အကူအညီမှ ဆက်သွယ်ပါ။</p></article>}
 {tab==='terms'&&<article><h2>Terms · အသုံးပြုမှုစည်းကမ်း</h2><p>Use only for authorized testing. No impersonation, account abuse or fraud. Credits have no cash value. Stock is indicative and no number is reserved. Use synthetic test data only.</p><p>ခွင့်ပြုထားသော စမ်းသပ်မှုအတွက်သာ သုံးပါ။ စမ်းသပ်ငွေကို ငွေအစစ်အဖြစ် ထုတ်၍ မရပါ။</p></article>}
 {user&&tab!=='home'&&menus.some(x=>x[0]===tab)&&<>
 <h2>{menus.find(x=>x[0]===tab)[1]}</h2>
 {tab==='wallet'&&<article><form className="line" action={update}>{base}{hidden('key',randomUUID())}<input type="number" min="1" max="1000000" name="amount" placeholder={t('Test credits','စမ်းသပ်ငွေ')} required/><input name="title" placeholder="Test ID • DEMO123" pattern="[A-Za-z0-9_]{5,40}" required/>{btn('deposit',t('Request review','စစ်ဆေးရန် တင်ပါ'))}</form></article>}
 {tab==='support'&&<article><form action={update}>{base}{hidden('key',randomUUID())}<textarea maxLength={500} name="title" placeholder={t('Describe your issue. Never share passwords or codes.','အခက်အခဲကို ရေးပါ။ စကားဝှက်နှင့် ကုဒ်များ မပို့ပါနှင့်။')} required/>{btn('ticket',t('Open ticket','အကူအညီ တောင်းရန်'))}</form></article>}
 {admin&&<><div className="grid">{Object.entries(stats).map(([key,value])=><article key={key}>{key}<h2>{value}</h2></article>)}</div>
 <details><summary>Announcement & test price</summary><form action={update}>{base}<input name="title" defaultValue={settings.notice} placeholder="Announcement"/><input type="number" name="amount" min={1} max={1000000} defaultValue={settings.price}/>{btn('settings','Save')}</form></details>
 <details open={!!q.email}><summary>Members</summary><form className="line">{base}<input name="email" placeholder="Search email" defaultValue={q.email}/><button>Search</button></form>{members.map(m=><div className="row" key={m.id}>#{m.id} · {m.email}{m.id!==user.id&&action('toggle',m.active?'Suspend':'Restore',m.id)}</div>)}</details>
 <details><summary>Admin activity</summary>{logs.map(l=><p key={l.id}>{stamp(l.created)} · #{l.actor} · {l.action} · #{l.target}</p>)}</details></>}
 {!rows.length&&<article>{t('No activity yet','မှတ်တမ်း မရှိသေးပါ')}<a href="/portal">{t('Explore services','ဝန်ဆောင်မှုများ ရှာရန်')} ↗</a></article>}
 {rows.slice(0,20).map(r=><article key={r.id}>
 <div className="row"><small>#{r.id} · {stamp(r.created)} MMT {admin&&' · '+r.email+' · '+r.kind}</small><em>{en?r.state:status[r.state]}</em></div>
 <h3>{r.title}</h3>{r.amount>0&&<strong>{r.amount.toLocaleString()} {t('test credits','စမ်းသပ်ငွေ')}</strong>}
 {r.receipt&&!r.receipt.startsWith('pending:')&&<a href={'/portal/receipt?id='+r.id}>{t('View receipt','ပြေစာကြည့်ရန်')}</a>}
 {r.state==='pending'&&!admin&&!r.receipt&&configured()&&<form className="line" action={update}>{base}{hidden('id',r.id)}<label>{t('Synthetic receipt only','စမ်းသပ်ပြေစာသာ')} · 800 KB<input type="file" name="image" accept="image/jpeg,image/png,image/webp" required/></label>{btn('receipt',t('Upload','တင်ရန်'))}</form>}
 {admin&&r.state==='pending'&&<div className="actions">{action('approve','Approve',r.id)}{action('reject','Reject',r.id)}</div>}
 {admin&&r.state==='simulated'&&action('refund','Refund',r.id)}
 {r.kind==='saved'&&<div className="actions"><form action={update}>{base}{hidden('key',randomUUID())}{hidden('title',r.title)}{hidden('amount',settings.price)}{btn('order',t('Test order','စမ်းဝယ်ရန်')+' · '+settings.price)}</form>{action('remove',t('Remove','ဖယ်ရန်'),r.id)}</div>}
 {r.kind==='ticket'&&<>{messages.filter(m=>m.record===r.id).map(m=><p key={m.id}><strong>{m.staff?'Admin':'User'}</strong> · {m.body}</p>)}
 {r.state==='open'&&<><form className="line" action={update}>{base}{hidden('id',r.id)}<input name="title" maxLength={500} placeholder={t('Reply','စာပြန်ရန်')} required/>{btn('reply',t('Send','ပို့ရန်'))}</form>{admin&&action('close','Close',r.id)}</>}</>}
 </article>)}
 <div className="row">{page>1&&<a href={'/portal?tab='+tab+'&p='+(page-1)}>← {t('Previous','ရှေ့သို့')}</a>}{rows.length>20&&<a href={'/portal?tab='+tab+'&p='+(page+1)}>{t('Next','နောက်သို့')} →</a>}</div>
 {tab==='wallet'&&<><h3>{t('Recent transactions','ငွေစာရင်းမှတ်တမ်း')}</h3>{ledger.map(l=><article key={l.id} className="row">#{l.record} · {l.reason} · {stamp(l.created)}<strong>{l.amount.toLocaleString()}</strong></article>)}</>}
 </>}
 <footer className="row"><small>© otpmm.com</small><div className="actions"><a href="/privacy">Privacy</a><a href="/terms">Terms</a></div></footer>
 </main></div>
}
