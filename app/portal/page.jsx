import Inbox from '../Inbox'
import LiveUpdates from '../LiveUpdates'
import {inboxStatus} from '../../lib/inbox.mjs'
import {Bell} from 'lucide-react'
import {methods} from '../../lib/payments.mjs'
import Drawer from '../Drawer'
import {customerTitle} from '../../lib/quotes.mjs'
import {snapshot} from '../../lib/feed.mjs'
import {redirect} from 'next/navigation'
import {preferences,offer,publicSettings} from '../../lib/directory.mjs'
import {cookies} from 'next/headers'
import {randomUUID} from 'node:crypto'
import {MessagesSquare,Moon,LogOut,Wallet,Bookmark,LifeBuoy,Settings2,LayoutGrid,ShoppingBag} from 'lucide-react'
import {database,current} from '../../lib/cloud.mjs'
import {configured} from '../../lib/receipts.mjs'
import {update} from './actions'
import Explorer from './Explorer'
import './portal.css'
import './market.css'

export default async function Portal({searchParams}){
 const q=await searchParams,jar=await cookies(),en=jar.get('lang')?.value==='en'
 const t=(a,b)=>en?a:b,token=jar.get('otp_session')?.value
 let count=0,revision,sql,user,failed=false,settings={price:500},balance=0,rows=[],messages=[],members=[],ledger=[],stats={},logs=[]
 const menus=[['home',t('Explore','ရှာရန်'),LayoutGrid],['saved',t('Saved','သိမ်းထားသည်'),Bookmark],['orders',t('Orders','အော်ဒါ'),ShoppingBag],['wallet',t('Wallet','ငွေစာရင်း'),Wallet],['inbox',t('Notifications','အသိပေးချက်'),Bell],['support',t('Support','အကူအညီ'),LifeBuoy],['admin',t('Admin','စီမံရန်'),Settings2]]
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
    ;({count,revision}=await inboxStatus(sql,user.id,false))
    settings=info;balance=Number(info.balance)
    if(['wallet','orders','saved','support'].includes(tab)){
     const kind={wallet:'deposit',orders:'order',saved:'saved',support:'ticket'}[tab]
     rows=tab==='admin'?await sql`SELECT a.*,m.email FROM otpmm.activity a JOIN otpmm.members m ON m.id=a.uid WHERE kind<>'saved' ORDER BY (state IN ('pending','open')) DESC,a.id DESC LIMIT 21 OFFSET ${offset}`:
      await sql`SELECT * FROM otpmm.activity WHERE uid=${user.id} AND kind=${kind} ORDER BY id DESC LIMIT 21 OFFSET ${offset}`
     if(tab==='saved')await Promise.all(rows.map(async r=>{try{r.currentPrice=(await snapshot(r.title,settings)).price}catch{r.currentPrice=null}}))
     const ids=rows.filter(x=>x.kind==='ticket').map(x=>x.id)
     if(ids.length)messages=await sql`SELECT * FROM otpmm.messages WHERE record=ANY(${ids}::int[]) ORDER BY id`
     if(tab==='wallet')ledger=await sql`SELECT * FROM otpmm.entries WHERE uid=${user.id} ORDER BY id DESC LIMIT 30`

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
 const status={adjusted:'ပြင်ဆင်ပြီး',open:'ဖွင့်ထားသည်',closed:'ပိတ်ပြီး',pending:'စစ်ဆေးဆဲ',approved:'အတည်ပြုပြီး',rejected:'ငြင်းပယ်ပြီး',simulated:'စမ်းသပ်ပြီး',refunded:'ပြန်အမ်းပြီး',saved:'သိမ်းထားသည်'}
 if(tab==='signup'&&!cfg.signup)tab='signin'
 const signup=tab==='signup'
 return <div className="portal">{user&&<LiveUpdates revision={revision}/>}<header><div className="wrap row"><Drawer label={t('Menu','မီနူး')} closeLabel={t('Close menu','ပိတ်ရန်')}>{user?<nav>{menus.filter(([id])=>id!=='inbox'&&(id!=='admin'||user.admin)).map(([id,label,Icon])=><a key={id} href={id==='admin'?'/admin':'/portal?tab='+id} aria-current={tab===id?'page':undefined}><Icon size={17}/>{label}</a>)}</nav>:<nav><a href="/portal">{t('Explore','ရှာရန်')}</a><a href="/portal?tab=signin">{t('Sign in','အကောင့်ဝင်ရန်')}</a><a href="/privacy">Privacy</a><a href="/terms">Terms</a></nav>}<form className="menuPreferences" action={update}>{base}<button name="op" value="theme"><Moon size={18}/>{t('Light / dark mode','အလင်း / အမှောင်')}</button>{user&&<button name="op" value="out"><LogOut size={18}/>{t('Sign out','အကောင့်ထွက်ရန်')}</button>}</form></Drawer><a className="brand" href="/portal"><MessagesSquare/>{cfg.brand}</a>
 <div className="actions">{action('lang',en?'မြန်မာ':'EN')}{action('theme',<Moon size={17} aria-label="Theme"/>)}{user&&<a className="inboxBell" href="/portal?tab=inbox" aria-label={'Notifications, '+count+' unread'} title="Notifications"><Bell size={20}/>{count>0&&<span>{count>99?'99+':count}</span>}</a>}{user?action('out',<LogOut size={18} aria-label="Sign out"/>):<a className="primary" href="/portal?tab=signin">{t('Sign in','အကောင့်ဝင်ရန်')}</a>}</div></div></header>
 <main className="wrap">
 {user&&<nav>{menus.filter(([id])=>id!=='inbox'&&(id!=='admin'||user.admin)).map(([id,label,Icon])=><a key={id} href={id==='admin'?'/admin':'/portal?tab='+id} aria-current={tab===id?'page':undefined}><Icon size={17}/>{label}</a>)}</nav>}
 {failed&&<p role="alert">{t('Database unavailable. Please retry shortly.','ဒေတာဘေ့စ် ချိတ်ဆက်၍ မရသေးပါ။ ခဏနေ ပြန်ကြိုးစားပါ။')} <a href="/catalog">Catalog</a></p>}
 {q.error&&<p role="alert">{q.error==='order'?t('SMS orders are paused.','အော်ဒါများ ခေတ္တရပ်ထားပါသည်။'):q.error==='google'?t('Google sign-in failed. Please try again.','Google အကောင့်ဝင်၍ မရပါ။'):t('Request failed. Check your details or try again later.','မအောင်မြင်ပါ။ အချက်အလက်ကို စစ်ပြီး ပြန်ကြိုးစားပါ။')}</p>}
 {q.ok&&<p role="status">{t('Saved','သိမ်းပြီးပါပြီ')}</p>}
 {user&&tab==='inbox'&&<Inbox sql={sql} uid={user.id} base={base} page={page}/>}
 {cfg.paused&&<p role="alert">{t('Maintenance in progress. Support is available.','ပြုပြင်နေပါသည်။ အကူအညီ ရယူနိုင်ပါသည်။')}</p>}
 {settings.notice&&<article>{settings.notice}</article>}
 {user&&<section className="balance row"><div><small>{user.email}</small><h2>{balance.toLocaleString()} {'MMK'}</h2></div><a href="/portal?tab=wallet">{t('Top up','ငွေဖြည့်ရန်')} ↗</a></section>}
 {tab==='home'&&!user&&<div className="intro"><h1>{t('SMS services','SMS ဝန်ဆောင်မှုများ')}</h1>{cfg.signup&&<a href="/portal?tab=signup">{t('Create account','အကောင့်ဖွင့်ရန်')} ↗</a>}</div>}
 <p className="note">{t('SMS orders are paused. Please wait before sending money.','SMS အော်ဒါများ ခေတ္တရပ်ထားပါသည်။ ငွေမလွှဲသေးပါနှင့်။')}</p>
 {tab==='home'&&!cfg.paused&&<Explorer en={en} member={!!user} settings={publicSettings(settings)} ping={!!process.env.PING_API_KEY}/>}
 {['signin','signup'].includes(tab)&&<article className="access"><h2>{signup?t('Create account','အကောင့်ဖွင့်ရန်'):t('Welcome back','အကောင့်ဝင်ရန်')}</h2>
 {process.env.GOOGLE_CLIENT_ID&&process.env.GOOGLE_CLIENT_SECRET&&<a className="oauth" href="/api/auth/google">{t('Continue with Google','Google ဖြင့် ဝင်ရန်')}</a>}
 <form action={update}>{base}<label>{t('Email','အီးမေးလ်')}<input type="email" name="email" autoComplete="email" required/></label>
 <label>{t('Password · 12 characters minimum','စကားဝှက် · အနည်းဆုံး ၁၂ လုံး')}<input name="password" type="password" autoComplete={signup?'new-password':'current-password'} minLength={12} maxLength={128} required/></label>
 {btn(signup?'signup':'signin',signup?t('Register','မှတ်ပုံတင်ရန်'):t('Sign in','ဝင်ရန်'))}</form>
 <p>{t('Use the same sign-in method each time. Google and password accounts are separate.','ဝင်ရောက်နည်း တစ်မျိုးတည်းကိုသာ အမြဲသုံးပါ။ Google နှင့် စကားဝှက်အကောင့် သီးခြားစီဖြစ်သည်။')}</p>
 {cfg.signup&&<a href={'/portal?tab='+(signup?'signin':'signup')}>{signup?t('Sign in','ဝင်ရန်'):t('Create account','အကောင့်အသစ်ဖွင့်ရန်')} ↗</a>}</article>}
 {tab==='privacy'&&<article><h2>Privacy · ကိုယ်ရေးအချက်အလက်</h2><p>We store your account email, sign-in identifier, saved items, wallet activity and support messages in Neon. Session cookies keep you signed in for up to 24 hours. Uploaded transfer receipts are stored privately in Cloudflare R2 and accessible to their owner and administrators. Redact unrelated personal details. Request deletion through Support.</p><p>အကောင့်၊ ငွေစာရင်းနှင့် အကူအညီတောင်းစာများကို သိမ်းဆည်းပါသည်။ ကိုယ်ရေးအချက်အလက်များကို ဖုံးထားပါ။ ဖျက်လိုပါက အကူအညီမှ ဆက်သွယ်ပါ။</p></article>}
 {tab==='terms'&&<article><h2>Terms · အသုံးပြုမှုစည်းကမ်း</h2><p>No impersonation, account abuse or fraud. Transfers require manual verification. SMS orders are paused. Contact Support about incorrect payments.</p><p>ငွေလွှဲမှုကို ဝန်ထမ်းမှ စစ်ဆေးပေးပါမည်။ ငွေလွှဲမှားပါက အကူအညီမှ ဆက်သွယ်ပါ။</p></article>}
 {user&&tab!=='home'&&tab!=='inbox'&&menus.some(x=>x[0]===tab)&&<>
 <h2>{menus.find(x=>x[0]===tab)[1]}</h2>
 {tab==='wallet'&&<section><h3>{t('Top up · MMK','ငွေဖြည့်ရန်')}</h3>
 {!cfg.paused&&cfg.deposits&&methods(cfg).some(m=>m.enabled)?methods(cfg).filter(m=>m.enabled).map(m=><article key={m.id}><details><summary style={{cursor:'pointer'}}><strong>{m.name}</strong> · {m.min.toLocaleString()} – {m.max.toLocaleString()} MMK</summary>
 <p>{m.recipient} · {m.account}</p><p>{m.note}</p><p>{t('Submit an existing transfer for manual review.','လွှဲပြီးသားငွေကို စစ်ဆေးရန် တင်ပါ။')}</p>
 <form className="line" action={update}>{base}{hidden('key',randomUUID())}{hidden('version',m.version)}<input name="amount" type="number" min={m.min} max={m.max} placeholder="MMK" required/><input name="title" placeholder="Transaction ID" pattern={"[A-Za-z0-9_\\-]{5,40}"} required/>{btn('deposit',t('Request review','စစ်ဆေးရန် တင်ပါ'))}</form></details></article>):<p>{t('No active payment methods.','ငွေဖြည့်နည်း မရှိသေးပါ။')} <a href="/portal?tab=support">Support ↗</a></p>}</section>}
 {tab==='support'&&<article><form action={update}>{base}{hidden('key',randomUUID())}<textarea maxLength={500} name="title" placeholder={t('Describe your issue. Never share passwords or codes.','အခက်အခဲကို ရေးပါ။ စကားဝှက်နှင့် ကုဒ်များ မပို့ပါနှင့်။')} required/>{btn('ticket',t('Open ticket','အကူအညီ တောင်းရန်'))}</form></article>}

 {!rows.length&&<article>{t('No activity yet','မှတ်တမ်း မရှိသေးပါ')}<a href="/portal">{t('Explore services','ဝန်ဆောင်မှုများ ရှာရန်')} ↗</a></article>}
 {rows.slice(0,20).map(r=><article key={r.id}>
 <div className="row"><small>#{r.id} · {stamp(r.created)} MMT {admin&&' · '+r.email+' · '+r.kind}</small><em>{en?r.state:status[r.state]}</em></div>
 <h3>{['order','saved'].includes(r.kind)?customerTitle(r.title):r.title}</h3>{r.amount>0&&<strong>{r.amount.toLocaleString()} {'MMK'}</strong>}
 {r.receipt&&!r.receipt.startsWith('pending:')&&<a href={'/portal/receipt?id='+r.id}>{t('View receipt','ပြေစာကြည့်ရန်')}</a>}
 {r.state==='pending'&&!admin&&!r.receipt&&configured()&&<form className="line" action={update}>{base}{hidden('id',r.id)}<label>{t('Transfer receipt · hide private details','ငွေလွှဲပြေစာ')} · 800 KB<input type="file" name="image" accept="image/jpeg,image/png,image/webp" required/></label>{btn('receipt',t('Upload','တင်ရန်'))}</form>}
 {admin&&r.state==='pending'&&<div className="actions">{action('approve','Approve',r.id)}{action('reject','Reject',r.id)}</div>}
 {admin&&r.state==='simulated'&&action('refund','Refund',r.id)}
 {r.kind==='saved'&&<div className="actions">{cfg.orders&&r.currentPrice!=null&&offer(r.title,settings).visible&&<form action={update}>{base}{hidden('key',randomUUID())}{hidden('title',customerTitle(r.title))}{hidden('amount',r.currentPrice)}{btn('order',t('Test order','စမ်းဝယ်ရန်')+' · '+r.currentPrice)}</form>}{action('remove',t('Remove','ဖယ်ရန်'),r.id)}</div>}
 {r.kind==='ticket'&&<>{messages.filter(m=>m.record===r.id).map(m=><p key={m.id}><strong>{m.staff?'Admin':'User'}</strong> · {m.body}</p>)}
 {r.state==='open'&&<><form className="line" action={update}>{base}{hidden('id',r.id)}<input name="title" maxLength={500} placeholder={t('Reply','စာပြန်ရန်')} required/>{btn('reply',t('Send','ပို့ရန်'))}</form>{admin&&action('close','Close',r.id)}</>}</>}
 </article>)}
 <div className="row">{page>1&&<a href={'/portal?tab='+tab+'&p='+(page-1)}>← {t('Previous','ရှေ့သို့')}</a>}{rows.length>20&&<a href={'/portal?tab='+tab+'&p='+(page+1)}>{t('Next','နောက်သို့')} →</a>}</div>
 {tab==='wallet'&&<><h3>{t('Recent transactions','ငွေစာရင်းမှတ်တမ်း')}</h3>{ledger.map(l=><article key={l.id} className="row">#{l.record} · {l.reason} · {stamp(l.created)}<strong>{l.amount.toLocaleString()}</strong></article>)}</>}
 </>}
 <footer className="row"><small>© {cfg.brand}</small><div className="actions"><a href="/privacy">Privacy</a><a href="/terms">Terms</a></div></footer>
 </main></div>
}
