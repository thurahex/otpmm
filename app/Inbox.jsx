import {update} from './portal/actions'
import {randomUUID} from 'node:crypto'
export default async function Inbox({sql,uid,staff=false,base,page=1}){
 const url=staff?'/admin?section=inbox':'/portal?tab=inbox'
 const rows=await sql`SELECT id,body,created,id>coalesce((SELECT latest FROM otpmm.seen WHERE uid=${uid} AND staff=${staff}),0) AS fresh
 FROM otpmm.notifications WHERE staff=${staff} AND (uid IS NULL OR uid=${uid}) ORDER BY id DESC LIMIT 21 OFFSET ${(page-1)*20}`
 return <section style={{overflow:'auto',minHeight:0,padding:12,overflowWrap:'anywhere'}}>
 {staff&&<details><summary style={{cursor:'pointer'}}>Send notification</summary>
 <form action={update} style={{display:'grid',gap:10,paddingBlock:14}}>{base}
 <input type="hidden" name="key" value={randomUUID()}/>
 <select name="audience" required><option value="one">One customer</option><option value="all">All current customers</option></select>
 <input name="customer" type="number" min="1" placeholder="Customer ID for one recipient"/>
 <textarea name="title" maxLength={500} required placeholder="Message"/>
 <button name="op" value="announce">Send in app</button></form></details>}
 <div className="row"><h3>Notifications</h3><a href={url}>Refresh</a>
 {page===1&&rows.some(r=>r.fresh)&&<form action={update}>{base}<input type="hidden" name="latest" value={rows[0].id}/><button name="op" value="read">Mark all read</button></form>}</div>
 {rows.slice(0,20).map(r=><article key={r.id} style={{padding:'12px 0',borderBottom:'1px solid var(--line)'}}><small>{r.fresh?'● New · ':''}{new Date(r.created).toLocaleString('en-GB',{timeZone:'Asia/Yangon'})} MMT</small><div style={{whiteSpace:'pre-wrap'}}>{r.body}</div></article>)}
 {!rows.length&&<p>No notifications yet.</p>}
 <div className="row">{page>1&&<a href={url+'&p='+(page-1)}>Newer</a>}{rows.length>20&&<a href={url+'&p='+(page+1)}>Older</a>}</div>
 </section>
}
