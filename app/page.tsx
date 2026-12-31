import Brand from './Brand'
import {cookies} from 'next/headers'
import {redirect} from 'next/navigation'
import {randomUUID} from 'node:crypto'
import {MessagesSquare,Wallet,LayoutGrid,ShoppingBag,LifeBuoy,Settings2,Moon,LogOut,ArrowUpRight} from 'lucide-react'
import {connect} from '../lib/store.mjs'
import {submit} from './actions'
import {configured} from '../lib/receipts.mjs'
type Row=Record<string,any>
export default async function Page({searchParams}:{searchParams:Promise<Record<string,string>>}){
 if(process.env.VERCEL==='1') redirect('/portal')
 const q=await searchParams,jar=await cookies(),en=jar.get('lang')?.value==='en'
 const t=(a:string,b:string)=>en?a:b
 const db=connect(),u=db.user(jar.get('sid')?.value||'') as Row|undefined
 const one=(sql:string,...args:any[])=>db.one(sql,...args) as Row
 const all=(sql:string,...args:any[])=>db.all(sql,...args) as Row[]
 const brand=one('SELECT * FROM settings')
 const tabs=[['home',t('Services','ဝန်ဆောင်မှုများ'),LayoutGrid],['orders',t('Orders','အော်ဒါများ'),ShoppingBag],['wallet',t('Wallet','ပိုက်ဆံအိတ်'),Wallet],['support',t('Support','အကူအညီ'),LifeBuoy],['admin',t('Admin','စီမံရန်'),Settings2]] as const
 const nav=tabs.slice(0,u?.admin?5:4)
 const tab=u?(nav.find(x=>x[0]===q.tab)?.[0]||'home'):q.tab==='signup'?'signup':'signin'
 const admin=tab==='admin',signup=tab==='signup'
 const money=(n:number)=>n.toLocaleString('en-US')+' MMK'
 const field=(name:string,value:string|number)=><input type="hidden" name={name} value={value}/>
 const base=field('tab',tab)
 const button=(op:string,label:React.ReactNode)=><button name="op" value={op}>{label}</button>
 const action=(op:string,label:React.ReactNode,id=0)=><form action={submit}>{base}{field('id',id)}{button(op,label)}</form>
 const amount=(value?:number)=><input type="number" aria-label="MMK" name="amount" required min="1" max="10000000" defaultValue={value} placeholder={t('Amount in MMK','ငွေပမာဏ (ကျပ်)')}/>
 const title=(label:string,value?:string)=><input required name="title" placeholder={label} aria-label={label} defaultValue={value} maxLength={500}/>
 const services=all('SELECT * FROM services '+(admin?'':'WHERE enabled=1'))
 const statuses:Row={open:'ဖွင့်ထားသည်',closed:'ပိတ်ပြီး',pending:'စစ်ဆေးဆဲ',approved:'အတည်ပြုပြီး',rejected:'ငြင်းပယ်ပြီး',simulated:'စမ်းသပ်ပြီး',refunded:'ပြန်အမ်းပြီး'}
 const record=(r:Row)=><article key={r.id}>
 <div className="row"><small>#{r.id} · {r.created} UTC</small><em>{en?r.status:statuses[r.status]}</em></div>
 {admin&&<small>{r.email} · {r.kind}</small>}
 <h3>{r.title}</h3>{r.amount>0&&<strong>{money(r.amount)}</strong>}
 {r.kind==='deposit'&&configured()&&(one('SELECT rid FROM receipts WHERE rid=? AND ready=1',r.id)
  ? <a href={'/receipt?id='+r.id}>{t('View receipt','ပြေစာကြည့်ရန်')}</a>
  : !admin&&r.status==='pending'&&<form action={submit}>{base}{field('id',r.id)}
   <label>{t('Test receipt','စမ်းသပ်ပြေစာ')} · JPEG / PNG / WebP · 800 KB
    <input name="image" type="file" accept="image/jpeg,image/png,image/webp" required/>
   </label>{button('receipt',t('Attach receipt','ပြေစာတင်ရန်'))}</form>)}
 {admin&&r.status==='pending'&&<div className="actions">{action('approve',t('Approve','အတည်ပြု'),r.id)}{action('reject',t('Reject','ငြင်းပယ်'),r.id)}</div>}
 {admin&&r.status==='simulated'&&action('refund',t('Refund','ပြန်အမ်း'),r.id)}
 {r.kind==='ticket'&&<>{all('SELECT body,admin FROM messages JOIN users ON users.id=messages.uid WHERE rid=? ORDER BY messages.id',r.id).map((m,i)=><p key={i}>{m.admin?'Admin':'User'} · {m.body}</p>)}
 {r.status==='open'&&<><form className="line" action={submit}>{base}{field('id',r.id)}{title(t('Your reply','စာပြန်ပါ'))}{button('reply',t('Send','ပို့ရန်'))}</form>{admin&&action('close',t('Close','ပိတ်ရန်'),r.id)}</>}</>}
 </article>
 const history=(kind:string)=>{
 const rows=admin?all('SELECT records.*,email FROM records JOIN users ON users.id=uid ORDER BY records.id DESC'):all('SELECT * FROM records WHERE uid=? AND kind=? ORDER BY id DESC',u?.id,kind)
 return rows.length?rows.map(record):<article>{t('No activity yet','မှတ်တမ်း မရှိသေးပါ')}</article>
 }
 const edit=(s?:Row)=><form className="line" key={s?.id||0} action={submit}>{base}{field('id',s?.id||0)}{title(t('Service name','ဝန်ဆောင်မှုအမည်'),s?.title)}{amount(s?.price)}{s&&<label><input type="checkbox" name="enabled" defaultChecked={!!s.enabled}/> {t('Active','ဖွင့်ရန်')}</label>}{button('service',s?t('Save','သိမ်းရန်'):t('Add','ထည့်ရန်'))}</form>
 const page=<><header><div className="row wrap"><b><Brand name={brand.brand}/></b><div className="actions">{action('lang',en?'မြန်မာ':'EN')}{action('theme',<Moon aria-label="Theme" size={18}/>)}{u&&action('out',<LogOut aria-label="Sign out" size={18}/>)}</div></div></header>
 <main className="wrap">
 {q.uploadError&&<p role="alert">{t('Receipt upload failed. Check image size and storage settings.','ပြေစာတင်၍ မရပါ။ ပုံအရွယ်အစားကို စစ်ပါ။')}</p>}
 <small className="demo">● {t('Sandbox · Test credits only. Do not send money.','စမ်းသပ်စနစ် · ငွေအစစ် မလွှဲပါနှင့်။')}</small>
 {brand.notice&&<article>{brand.notice}</article>}
 {q.error&&<p role="alert">{t('Request failed. Check credentials, balance or duplicate reference.','မအောင်မြင်ပါ။ အကောင့်၊ လက်ကျန်ငွေနှင့် လွှဲငွေအမှတ်ကို စစ်ပါ။')}</p>}
 {q.ok&&<p role="status">{t('Saved successfully','အောင်မြင်ပါသည်')}</p>}
 {!u?<section className="login"><div><div className="art"><MessagesSquare size={66}/><i>SMS</i></div><h1>{t('Your SMS workspace','SMS ဝန်ဆောင်မှုများ')}</h1><p>{t('Explore services, track orders and manage your wallet in one place.','ဝန်ဆောင်မှု ရွေးချယ်ခြင်း၊ အော်ဒါနှင့် လက်ကျန်ငွေ စစ်ဆေးခြင်းတို့ကို တစ်နေရာတည်းတွင် လုပ်ဆောင်နိုင်ပါသည်။')}</p></div>
 <article><h2>{signup?t('Create account','အကောင့်ဖွင့်ရန်'):t('Sign in','အကောင့်ဝင်ရန်')}</h2>
 <form action={submit}>{base}<label>{t('Email','အီးမေးလ်')}<input name="email" type="email" autoComplete="email" required/></label><label>{t('Password · 12+ characters','စကားဝှက် · အနည်းဆုံး ၁၂ လုံး')}<input name="password" type="password" minLength={12} maxLength={128} autoComplete={signup?'new-password':'current-password'} required/></label>{button(tab,signup?t('Register','မှတ်ပုံတင်ရန်'):t('Sign in','ဝင်ရန်'))}</form>
 <a href={signup?'/':'/?tab=signup'}>{signup?t('Back to sign in','အကောင့်ဝင်ရန်'):t('Create an account','အကောင့်အသစ် ဖွင့်ရန်')} ↗</a></article></section>:
 <><nav>{nav.map(([key,label,Icon])=><a key={key} href={'/?tab='+key} aria-current={tab===key?'page':undefined}><Icon size={19}/>{label}</a>)}</nav>
 <section className="balance row"><div><small>{u.email}</small><h2>{money(Number(db.balance(u.id)))}</h2></div><a href="/?tab=wallet">{t('Add credits','ငွေဖြည့်ရန်')} <ArrowUpRight size={16}/></a></section>
 <h2>{nav.find(x=>x[0]===tab)?.[1]}</h2>
 {tab==='home'&&<div className="grid">{services.map(s=><article key={s.id}><MessagesSquare/><h3>{s.title}</h3><form className="row" action={submit}>{base}{field('id',s.id)}{field('key',randomUUID())}{field('amount',s.price)}<strong>{money(s.price)}</strong>{button('buy',t('Test purchase','စမ်းဝယ်ရန်'))}</form></article>)}{!services.length&&t('No services available','ဝန်ဆောင်မှု မရှိသေးပါ')}</div>}
 {tab==='orders'&&history('order')}
 {tab==='wallet'&&<><article><form action={submit} className="line">{base}{amount()}{title(t('Test reference e.g. DEMO123','စမ်းသပ်အမှတ် ဥပမာ DEMO123'))}{button('deposit',t('Request credits','ငွေဖြည့်ရန် တင်ပြမည်'))}</form></article>{history('deposit')}
 <h3>{t('Ledger','ငွေစာရင်း')}</h3>{all('SELECT * FROM ledger WHERE uid=? ORDER BY id DESC',u.id).map(l=><article className="row" key={l.id}>#{l.rid} · {l.created} UTC <strong>{money(l.amount)}</strong></article>)}</>}
 {tab==='support'&&<><article><form className="line" action={submit}>{base}{title(t('How can we help?','ဘာအကူအညီ လိုအပ်ပါသလဲ'))}{button('ticket',t('Open ticket','အကူအညီတောင်းရန်'))}</form></article>{history('ticket')}</>}
 {admin&&<><div className="grid">{['users','records','ledger'].map((name,i)=><article key={name}>{[t('Accounts','အကောင့်များ'),t('Requests & orders','တောင်းဆိုမှုနှင့် အော်ဒါများ'),t('Wallet total','စုစုပေါင်းလက်ကျန်')][i]}<h2>{i===2?money(one('SELECT coalesce(sum(amount),0) n FROM ledger').n):one('SELECT count(*) n FROM '+name).n}</h2></article>)}</div>
 <details><summary>{t('Brand & announcement','အမည်နှင့် ကြေညာချက်')}</summary><form action={submit}>{base}{title('Brand',brand.brand)}<input name="notice" placeholder="Announcement" defaultValue={brand.notice}/>{button('brand',t('Save','သိမ်းရန်'))}</form></details>
 <details><summary>{t('Catalog & pricing','ဝန်ဆောင်မှုနှင့် ဈေးနှုန်း')}</summary>{services.map(edit)}{edit()}</details>
 <details><summary>{t('Customers','သုံးစွဲသူများ')}</summary>{all('SELECT id,email,active FROM users WHERE admin=0').map(c=><div key={c.id} className="row">{c.email} · {money(Number(db.balance(c.id)))}{action('toggle',c.active?t('Suspend','ပိတ်ရန်'):t('Restore','ပြန်ဖွင့်ရန်'),c.id)}</div>)}</details>
 <details><summary>{t('Recent audit log','လုပ်ဆောင်ချက်မှတ်တမ်း')}</summary>{all('SELECT * FROM audit ORDER BY id DESC LIMIT 50').map(a=><p key={a.id}>{a.created} UTC · #{a.uid} · {a.action} · {a.target}</p>)}</details>
 <h3>{t('Review queue & history','စစ်ဆေးရန်နှင့် မှတ်တမ်းများ')}</h3>{history('')}</>}
 </>}
 </main></>
 db.close()
 return page
}

