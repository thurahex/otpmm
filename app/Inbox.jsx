import {Wallet,ShoppingBag,LifeBuoy,Megaphone,Settings2,CheckCheck,RefreshCw,Inbox as Tray,Send} from 'lucide-react'
import ReadPage from './ReadPage'
import './inbox.css'

function Notice({row}){
 const {body,created,fresh}=row
 const match=body.match(/^(Deposit|Order|Ticket) #(\d+) · ([a-z]+)(?: · (\d+) MMK)?$/)
 const type=match?.[1]||(body.startsWith('New reply · Ticket #')?'Ticket':body.startsWith('Maintenance ')?'Service':'Announcement')
 const Icon={Deposit:Wallet,Order:ShoppingBag,Ticket:LifeBuoy,Service:Settings2,Announcement:Megaphone}[type]
 const title=match?type+' '+match[3]:type==='Ticket'?'Support reply':type==='Service'?'Service update':type
 const detail=match?'#'+match[2]+(match[4]?' · '+Number(match[4]).toLocaleString('en-US')+' MMK':''):body
 const date=new Date(created)
 return <div className={'noticeCard '+type+(fresh?' fresh':'')}>
 <span className="noticeSymbol"><Icon size={19}/></span>
 <div className="noticeText"><strong>{title}{fresh&&<i aria-label="Unread"/>}</strong><p>{detail}</p></div>
 <time dateTime={date.toISOString()} title={date.toLocaleString('en-GB',{timeZone:'Asia/Yangon'})+' MMT'}>{date.toLocaleString('en-GB',{timeZone:'Asia/Yangon',month:'short',day:'numeric',...(date.getUTCFullYear()!==new Date().getUTCFullYear()?{year:'numeric'}:{}),hour:'2-digit',minute:'2-digit'})}</time>
 </div>
}
import {update} from './portal/actions'
import {randomUUID} from 'node:crypto'
export default async function Inbox({sql,uid,staff=false,base,page=1}){
 const url=staff?'/admin?section=inbox':'/portal?tab=inbox'
 const rows=await sql`SELECT id,body,created,NOT EXISTS(SELECT 1 FROM otpmm.notification_reads r WHERE r.uid=${uid} AND r.notice=notifications.id) AND id>coalesce((SELECT latest FROM otpmm.seen WHERE uid=${uid} AND staff=${staff}),0) AS fresh
 FROM otpmm.notifications WHERE staff=${staff} AND (uid IS NULL OR uid=${uid}) ORDER BY id DESC LIMIT 21 OFFSET ${(page-1)*20}`
 const visible=rows.slice(0,20)
 return <section className="noticeHub">
 <ReadPage staff={staff} ids={visible.filter(r=>r.fresh).map(r=>String(r.id))}/>
 {staff&&<details><summary><Send size={15}/> Send notification</summary>
 <form action={update} style={{display:'grid',gap:10,paddingBlock:14}}>{base}
 <input type="hidden" name="key" value={randomUUID()}/>
 <select name="audience" required><option value="one">One customer</option><option value="all">All current customers</option></select>
 <input name="customer" type="number" min="1" placeholder="Customer ID for one recipient"/>
 <textarea name="title" maxLength={500} required placeholder="Message"/>
 <button name="op" value="announce">Send in app</button></form></details>}
 <div className="noticeBar"><h2>{staff?'Activity':'Notifications'}</h2><a href={url} aria-label="Refresh notifications"><RefreshCw size={16}/></a>
 {page===1&&rows.length>0&&<form action={update}>{base}<input type="hidden" name="latest" value={rows[0].id}/><button name="op" value="read"><CheckCheck size={16}/> Mark all read</button></form>}</div>
 {visible.map(row=><Notice key={row.id} row={row}/>)}
 {!rows.length&&<div className="noticeEmpty"><Tray size={30}/>No notifications yet</div>}
 <div className="row">{page>1&&<a href={url+'&p='+(page-1)}>Newer</a>}{rows.length>20&&<a href={url+'&p='+(page+1)}>Older</a>}</div>
 </section>
}
