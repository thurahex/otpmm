import Brand from '../Brand'
import Seo from './Seo'
export const metadata={title:'Admin | OTPmm',description:'OTPmm administration',robots:{index:false,follow:false}}
import Finance from './Finance'
import {hash} from '../../lib/cloud.mjs'
import './manager.css'
import Inbox from '../Inbox'
import Copy from '../Copy'
import {unread} from '../../lib/inbox.mjs'
import {Bell,LogOut} from 'lucide-react'
import Payments from './Payments'
import Drawer from '../Drawer'
import {cookies} from 'next/headers'
import {redirect} from 'next/navigation'
import {randomUUID} from 'node:crypto'
import {LayoutDashboard,Users,ShoppingBag,Wallet,LifeBuoy,Settings2,Library,History,BookOpen,ArrowUpRight,Search,X,ChevronRight,Plus,Moon,ShieldCheck} from 'lucide-react'
import {database,current} from '../../lib/cloud.mjs'
import {preferences,offer} from '../../lib/directory.mjs'
import {configured as supplierReady} from '../../lib/fivesim.mjs'
import {update} from '../portal/actions'
import Rates from './Rates'
import Reports from './Reports'
import {ChartColumn,Calculator} from 'lucide-react'
import './reports.css'
import Price from './Price'
import './admin.css'

export const maxDuration=60

const pages=[['overview','Overview',LayoutDashboard],['inbox','Notifications',Bell],['reports','Reports',ChartColumn],['rates','All prices',Calculator],['payments','Payments',Wallet],['deposit','Deposits',Wallet],['order','Orders',ShoppingBag],['ticket','Support',LifeBuoy],['members','Customers',Users],['catalog','Pricing',Library],['ledger','Ledger',BookOpen],['log','Audit log',History],['settings','Settings',Settings2]]
const states={deposit:['pending','approved','rejected','adjusted'],order:['buying','waiting','received','completed','refunded','banned','review'],ticket:['open','closed'],members:['active','suspended'],catalog:['enabled','hidden']}
const date=d=>new Date(d).toLocaleString('en-GB',{timeZone:'Asia/Yangon',month:'short',day:'2-digit',hour:'2-digit',minute:'2-digit'})
const num=n=>Number(n).toLocaleString('en-US')
export default async function Admin({searchParams}){
 const token=(await cookies()).get('otp_session')?.value
 if(!token)redirect('/portal?tab=signin')
 const sql=await database(),user=await current(sql,token)
 if(!user?.admin)redirect('/portal')
 const count=await unread(sql,user.id,true)
 const q=await searchParams
 const [section,label]=pages.find(x=>x[0]===q.section)||pages[0]
 const p=Math.max(1,Math.min(99999,parseInt(q.p)||1)),offset=(p-1)*10,search=String(q.search||'').trim().slice(0,100),pattern='%'+search+'%'
 const status=states[section]?.includes(q.status)?q.status:''
 const groups=[['Overview','overview','reports'],['Listings','rates','catalog'],['Payments','payments','deposit','ledger'],['Orders','order'],['Customers','members'],['Support','ticket','inbox'],['Settings','settings','log']]
 const group=groups.find(g=>g.slice(1).includes(section))
 const navigation=groups.map(([title,key,...rest])=>[key,title,pages.find(p=>p[0]===key)[2]])
 const filters={section,p,search,status}
 const url=extra=>'/admin?'+new URLSearchParams({...filters,...extra})
 const base=<><input type="hidden" name="tab" value="admin"/>{Object.entries(filters).map(([name,value])=><input key={name} type="hidden" name={name} value={value}/>)}</>
 const [settings]=await sql`SELECT * FROM otpmm.settings WHERE id=1`
 const cfg=preferences(settings.options)
 const hasSupplierKey=supplierReady()
 const customerInfo=section==='members'&&q.view?(await sql`SELECT count(*) FILTER(WHERE kind='order') volume,count(*) FILTER(WHERE kind='ticket' AND state='open') tickets,coalesce(sum(amount) FILTER(WHERE kind='order' AND state IN ('received','completed')),0) spent FROM otpmm.activity WHERE uid=${Number(q.view)||0}`)[0]:null
 const [counts]=await sql`SELECT (SELECT count(*) FROM otpmm.members) members,count(*) FILTER(WHERE kind='order') AS orders,count(*) FILTER(WHERE state='pending') AS pending,count(*) FILTER(WHERE state='open') AS tickets FROM otpmm.activity`
 let rows=[],headers=['Reference','Customer','MMK','Status','Time · MMT'],thread=[]
 if(section==='members'){
  headers=['Customer','Method','Balance','Status','Joined · MMT']
  rows=await sql`SELECT m.id,m.email,m.created,split_part(identity,':',1) AS method,CASE WHEN active THEN 'active' ELSE 'suspended' END AS state,
  (SELECT coalesce(sum(amount),0) FROM otpmm.entries WHERE uid=m.id) AS amount FROM otpmm.members m WHERE (email ILIKE ${pattern} OR id::text=${search}) AND (${!status} OR active=${status==='active'}) ORDER BY id DESC LIMIT 11 OFFSET ${offset}`
 }else if(section==='catalog'){
  headers=['Platform · Country','Source','Cost','Profit','Selling price']
  rows=cfg.rules.map((r,i)=>({...r,...offer(r.title,settings),id:i+1,source:r.title.split(' · ')[0],state:r.enabled?'enabled':'hidden'})).filter(r=>r.title.toLowerCase().includes(search.toLowerCase())&&(!status||status===r.state)).slice(offset,offset+11)
 }else if(section==='ledger'){
  headers=['Entry','Customer','MMK','Type','Time · MMT']
  rows=await sql`SELECT e.*,m.email FROM otpmm.entries e JOIN otpmm.members m ON m.id=e.uid WHERE m.email ILIKE ${pattern} OR e.record::text=${search} ORDER BY e.id DESC LIMIT 11 OFFSET ${offset}`
 }else if(section==='log'){
  headers=['Event','Staff','Target','Action','Time · MMT']
  rows=await sql`SELECT l.*,m.email FROM otpmm.log l JOIN otpmm.members m ON l.actor=m.id WHERE action ILIKE ${pattern} OR m.email ILIKE ${pattern} ORDER BY l.id DESC LIMIT 11 OFFSET ${offset}`
 }else if(!['settings','reports','rates','payments','inbox'].includes(section)){
  rows=await sql`SELECT a.id,a.title,a.kind,a.amount,a.created,a.state,a.receipt,a.quote,m.email FROM otpmm.activity a JOIN otpmm.members m ON m.id=a.uid WHERE
  ((${section==='overview'} AND a.state IN ('pending','open')) OR a.kind=${section}) AND (${!status} OR a.state=${status}) AND
  (a.title ILIKE ${pattern} OR m.email ILIKE ${pattern} OR a.id::text=${search}) ORDER BY a.id DESC LIMIT 11 OFFSET ${offset}`
 }
 const row=rows.slice(0,10).find(x=>x.id===Number(q.view))
 const releaseableOrder=!!row&&row.kind==='order'&&!row.provider_id&&(row.state==='review'||(row.state==='buying'&&Date.now()-new Date(row.created).getTime()>120000))
 if(row?.kind==='ticket')thread=await sql`SELECT staff,body,created FROM otpmm.messages WHERE record=${row.id} ORDER BY id`
 const catalog=section==='catalog',adding=catalog&&q.view==='new'
 function action(op,text,danger=false){
  return <form action={update}>{base}<input type="hidden" name="id" value={row.id}/><input type="hidden" name="title" value={row.title||''}/>{op==='approve'&&<label><input type="checkbox" name="verified" required/> I matched the screenshot to a payment in the receiving account and confirmed it has not been credited before.</label>}<button className={danger?'danger':''} name="op" value={op}>{text}</button></form>
 }
 const cards=[['members','Customers',counts.members],['order','Orders',counts.orders],['deposit','Pending deposits',counts.pending],['ticket','Open tickets',counts.tickets]]
 return <div className="desk">
 <aside><a className="logo" href="/admin"><Brand name={cfg.brand} inverse/></a><small>WORKSPACE</small>
 <nav>{navigation.map(([key,title,Icon])=><a key={key} aria-current={key===group[1]?'page':undefined} href={'/admin?section='+key}><Icon size={17}/>{title}{key==='payments'&&Number(counts.pending)>0&&<i>{counts.pending}</i>}</a>)}</nav>
 <a href="/portal?tab=security">Account security <ShieldCheck size={16}/></a>
 <a className="back" href="/portal">Customer portal <ArrowUpRight size={16}/></a></aside>
 <main><form id="serviceControl" style={{display:"none"}} hidden action={update}>{base}<input type="hidden" name="op" value="service"/><input type="hidden" name="mode" value={cfg.paused?'resume':'pause'}/></form><div className="top"><Drawer label="Admin menu"><nav>{navigation.map(([key,title,Icon])=><a key={key} aria-current={key===group[1]?'page':undefined} href={'/admin?section='+key}><Icon size={17}/>{title}{key==='payments'&&Number(counts.pending)>0&&<i>{counts.pending}</i>}</a>)}</nav><a href="/portal">Customer portal <ArrowUpRight size={16}/></a><a href="/portal?tab=security">Account security <ShieldCheck size={16}/></a><form className="menuPreferences" action={update}>{base}<button name="op" value="theme"><Moon size={18}/>Light / dark mode</button><button name="op" value="out"><LogOut size={18}/>Sign out</button></form></Drawer><h1>{label}</h1><div><a href="/admin?section=settings" className="pill">{cfg.paused?'Paused':'Open'}</a><form className="desktopAccount" action={update}>{base}<button className="ghost" name="op" value="theme" aria-label="Theme"><Moon size={16}/></button></form><a className="inboxBell" href="/admin?section=inbox" aria-label={'Notifications, '+count+' unread'} title="Notifications"><Bell size={20}/>{count>0&&<span>{count>99?'99+':count}</span>}</a><b title={user.email}>{user.email[0].toUpperCase()}</b></div></div>
 {group.length>2&&<div className="subTabs">{group.slice(1).map(k=><a key={k} aria-current={k===section?'page':undefined} href={'/admin?section='+k}>{({rates:'Price manager',catalog:'Custom rules',payments:'Methods',overview:'Summary',settings:'General'})[k]||pages.find(p=>p[0]===k)[1]}</a>)}</div>}
 {q.error&&<div role="alert">{q.error==='batch'?'No changes saved. Refresh prices and check source availability, hidden countries and price limits.':q.error==='supplierCheck'?'Supplier check failed. Check the API key, account status and connection.':'Could not apply change. Check the values and current status.'}</div>}
 {q.ok&&<div className="success" role="status">Changes saved</div>}
 {section==='overview'&&<Finance sql={sql} cfg={cfg}/>}
 {section==='overview'&&<div className="metrics">{cards.map(([key,title,value])=><a key={key} href={'/admin?section='+key+(key==='deposit'?'&status=pending':key==='ticket'?'&status=open':'')}><small>{title}</small><strong>{num(value)}</strong><ArrowUpRight size={15}/></a>)}</div>}
 {section==='inbox'?<Inbox sql={sql} uid={user.id} staff base={base} page={p}/>:section==='payments'?<Payments cfg={cfg} pending={counts.pending} base={base}/>:section==='rates'?<Rates key={hash(JSON.stringify(settings.options))} revision={hash(JSON.stringify(settings.options))} fx={cfg.fx} rules={cfg.rules} edits={cfg.edits||{}} hidden={cfg.hidden} five={cfg.five}/>:section==='reports'?<Reports sql={sql} range={q.range}/>:section==='settings'?<><form className="settingsBox" action={update}>{base}
 <div className="settingCols"><section><h3>Storefront</h3>
 <label>Display name<input name="brand" required maxLength={32} defaultValue={cfg.brand}/></label>
 <label>Default country<input name="country" defaultValue={cfg.country}/></label>
 <label>Default selling price · MMK<input name="amount" type="number" min="1" max="1000000" required defaultValue={settings.price}/></label>
  <label>USDT summary rate · MMK per 1 USDT<input name="usdtRate" type="number" min="0" max="1000000" step="0.0001" defaultValue={cfg.usdtRate||''} placeholder={cfg.fx?.currency==='USD'?String(cfg.fx.rate||''):'e.g. 4500'}/><small>Admin summary only. Leave blank to use the USD rate from All prices when its currency is USD.</small></label>
 <label>Announcement<textarea name="title" maxLength={500} defaultValue={settings.notice}/></label></section>
 <section><h3>Emergency controls</h3><button type="submit" form="serviceControl" className={cfg.paused?'':'danger'}>{cfg.paused?'Resume services':'Pause services'}</button><p>Pauses the catalog and new top-ups. Support and pending reviews stay open. Number purchases are stopped.</p><h3>Availability</h3><a href="/admin?section=payments">Manage payment methods ↗</a>{[['signup','Password registration'],['deposits','Manual top-ups'],['buy','Live number purchases'],['five','5SIM listings'],['ping','PingOTP listings'],['manual','Manual listings']].map(([key,name])=><label className="toggle" key={key}>{name}<input type="checkbox" name={key} defaultChecked={cfg[key]}/></label>)}
 {!process.env.PING_API_KEY&&<small>PingOTP needs an API key.</small>}
 <h3>5SIM live supplier</h3>
 {!hasSupplierKey?<p>Set <code>FIVESIM_API_KEY</code> in the deployment environment, then redeploy before enabling live purchases.</p>:<p>{cfg.supplier?.connected?<>Connected · balance {num(cfg.supplier.balance)} {cfg.fx?.currency||''} · rating {cfg.supplier.rating??'—'} · checked {date(cfg.supplier.checkedAt)} MMT</>:cfg.supplier?.checkedAt?<>Last check failed ({cfg.supplier.error||'unavailable'}). Check the API key and 5SIM account.</>:'Not checked yet. Run a connection check before enabling purchases.'}</p>}
 <button type="submit" name="op" value="supplierCheck" formNoValidate disabled={!hasSupplierKey}>Check 5SIM connection</button>
 <small>Purchases use the live quote, the lowest in-stock operator and a supplier price cap. Customer payments are still manually reviewed.</small>
 <label>Hide countries or platforms<textarea name="hidden" placeholder="Comma-separated names" defaultValue={cfg.hidden.join(', ')}/></label>
 </section></div><div className="foot"><small>Live purchases spend your 5SIM balance. Configure exchange rates and profit before enabling them.</small><button name="op" value="preferences">Save settings</button></div></form><Seo seo={cfg.seo} base={base} update={update}/></>:
 <section className="tableBox">
 <div className="tools">{section==='overview'&&<h3>Needs review</h3>}
 <form><input type="hidden" name="section" value={section}/><label><Search size={16}/><input name="search" type="search" placeholder={catalog?'Platform or country':'Search…'} defaultValue={search}/></label>
 {states[section]&&<select name="status" aria-label="Filter status" defaultValue={status}><option value="">All statuses</option>{states[section].map(s=><option key={s}>{s}</option>)}</select>}<button>Filter</button>{(search||status)&&<a href={'/admin?section='+section}>Reset</a>}</form>
 {catalog&&<a className="add" href={url({view:'new'})}><Plus size={16}/> Add listing</a>}</div>
 <div className="scrollTable"><div className="tr th">{headers.map(h=><span key={h}>{h}</span>)}<span/></div>
 {rows.slice(0,10).map(r=>{
 const data=catalog?[r.platform+' · '+r.country+(r.enabled?'':' (hidden)'),r.source,num(r.cost),'+'+num(r.profit),num(r.price)]:section==='members'?[r.email,r.method,num(r.amount),r.state,date(r.created)]:section==='log'?['#'+r.id,r.email,r.target,r.action,date(r.created)]:section==='ledger'?['#'+r.record,r.email,num(r.amount),r.reason,date(r.created)]:['#'+r.id+' · '+r.title,r.email,r.amount?num(r.amount):'—',r.state,date(r.created)]
 return <a key={r.id} href={url({view:r.id})} className="tr">{data.map((x,i)=><span key={i} title={String(x)}>{i===3?<em data-state={x}>{x}</em>:x}</span>)}<ChevronRight size={15}/></a>
 })}
 {!rows.length&&<div className="empty">{catalog?'Add a manual listing or set a price for a provider listing.':section==='overview'?'No pending deposits or open tickets.':'No matching records.'}</div>}</div>
 <div className="foot"><small>{catalog?'Manual estimates & individual markups':'Page '+p}</small><div>{p>1&&<a href={url({p:p-1})}>Previous</a>}{rows.length>10&&<a href={url({p:p+1})}>Next →</a>}</div></div></section>}
 </main>
 {(row||adding)&&<><a className="veil" href={url({})} aria-label="Close panel"/><section className="drawer" aria-label="Details">
 <div className="top"><h2>{adding?'New listing':label+' #'+row.id}</h2><a href={url({})} aria-label="Close"><X size={20}/></a></div>
 {catalog?<><form action={update}>{base}<label>Source<select name="source" defaultValue={row?.source||'Manual'}>{['Manual','5SIM','PingOTP'].map(x=><option key={x}>{x}</option>)}</select></label>
 <label>Country<input required name="country" maxLength={80} defaultValue={row?.country}/></label>
 <label>Platform<input required name="platform" maxLength={80} defaultValue={row?.platform}/></label>
 <Price rule={row} price={settings.price}/>
 <label className="toggle">Visible<input type="checkbox" name="enabled" defaultChecked={row?.enabled??true}/></label>
 <small>5SIM uses the live feed cost plus this markup. The manual cost above is for illustration only for 5SIM.</small>
 <input type="hidden" name="original" value={row?.title||''}/><button name="op" value="rule">Save listing</button></form>{row&&action('deleteRule','Remove listing or override',true)}</>:<>
 <strong>{row.email}</strong><p>{date(row.created)} MMT</p><h3>{row.title||row.action||row.reason||row.method}</h3>
 {row.kind==='order'&&<div className="orderFacts">
  {row.phone&&<p><small>Number</small><span className="factRow"><strong>{row.phone}</strong><Copy text={row.phone} label="Copy number"/></span></p>}
  {row.provider_id&&<p><small>5SIM order</small><strong>#{row.provider_id}</strong></p>}
  {row.quote?.operator&&<p><small>5SIM operator</small><strong>{row.quote.operator}</strong></p>}
  {row.provider_status&&<p><small>Supplier status</small><strong>{row.provider_status}</strong></p>}
  {row.expires&&<p><small>Number expires</small><strong>{date(row.expires)} MMT</strong></p>}
 </div>}
 {Array.isArray(row.sms)&&row.sms.length>0&&<div className="adminSms">{row.sms.map((m,i)=><p key={i}><small>{m.sender||'SMS'}{m.date?' · '+date(m.date)+' MMT':''}</small><span className="factRow"><code>{m.code||'Received'}</code>{m.code&&<Copy text={m.code} label="Copy code"/>}</span><span>{m.text}</span></p>)}</div>}
 {row.quote?.cost!=null&&<output><small>Cost {num(row.quote.cost)} MMK {row.quote.raw&&' · '+row.quote.raw+' '+row.quote.currency+' × '+row.quote.rate}</small><strong>{row.state==='refunded'?'Refunded · 0 profit':row.state==='completed'?'Gross profit '+num(row.amount-row.quote.cost)+' MMK':row.state==='banned'?'Not refunded · margin '+num(row.amount-row.quote.cost)+' MMK':'Projected profit '+num(row.amount-row.quote.cost)+' MMK'}</strong></output>}
 {row.amount!=null&&<p>{num(row.amount)} MMK</p>}<p>{row.state}</p>
 {row.receipt&&!row.receipt.startsWith('pending:')&&<a href={'/portal/receipt?id='+row.id} target="_blank" rel="noreferrer">View private receipt ↗</a>}
 {row.quote?.method&&<p>{row.quote.method.name} · {row.quote.method.recipient} · {row.quote.method.account}</p>}{row.state==='pending'&&<>{action('approve','Approve MMK')}{action('reject','Reject request',true)}</>}
 {row.kind==='order'&&row.state==='review'&&row.provider_id&&<p>Supplier response was unclear. The number is attached to this order; check the SMS or finish it from the customer flow. Do not release funds while a supplier order is linked.</p>}
 {row.kind==='order'&&row.state==='buying'&&!row.provider_id&&!releaseableOrder&&<p>Purchase is still in progress. Wait at least two minutes before releasing funds.</p>}
 {releaseableOrder&&<form action={update}>{base}<input type="hidden" name="id" value={row.id}/><label><input type="checkbox" name="verified" required/> I checked 5SIM and no number or order exists for this wallet charge.</label><button className="danger" name="op" value="release">Release held funds</button></form>}
 {section==='members'&&<><p>ID #{row.id} · {customerInfo.volume} orders · {num(customerInfo.spent)} MMK volume · {customerInfo.tickets} open tickets</p><div className="row">{['order','deposit','ticket','ledger'].map(k=><a key={k} href={'/admin?section='+k+'&search='+encodeURIComponent(row.email)}>{k} ↗</a>)}</div>{row.state==='active'&&<form action={update}>{base}<input type="hidden" name="id" value={row.id}/><input type="hidden" name="key" value={randomUUID()}/>
 <label><input type="checkbox" name="verified" required/> I verified this balance change and any incoming transfer.</label><label>Wallet entry · MMK<select name="direction"><option value="deposit">Manual deposit</option><option value="credit">Credit</option><option value="debit">Debit</option></select></label>
 <input name="amount" type="number" min="1" max="1000000" placeholder="Amount" required/><input name="title" placeholder="Deposit reference or adjustment reason" required maxLength={200}/><button name="op" value="adjust">Record transaction</button></form>}
 {row.id!==user.id&&action('toggle',row.state==='active'?'Suspend account':'Restore account',row.state==='active')}</>}
 {thread.map((m,i)=><p key={i}><strong>{m.staff?'Staff':'Customer'}</strong> · {date(m.created)}<br/>{m.body}</p>)}
 {row.state==='open'&&<><form action={update}>{base}<input type="hidden" name="id" value={row.id}/><textarea required maxLength={500} name="title" placeholder="Reply to customer"/><button name="op" value="reply">Send reply</button></form>{action('close','Close ticket')}</>}
 </>}
 </section></>}
 </div>
}
