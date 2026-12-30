import {totals,spend} from './Finance'
const fmt=n=>Number(n).toLocaleString('en-US')
export default async function Reports({sql,range}){
 const days=[0,1,7,30,90].includes(Number(range))?Number(range):30
 const [summary,products,daysList]=await sql.transaction([
 totals(sql,days),
 sql`SELECT title,count(*) volume,sum(amount) revenue,CASE WHEN count(quote->>'cost')=count(*) THEN sum(amount-(quote->>'cost')::int) END profit FROM otpmm.activity
 WHERE kind='order' AND state IN ('received','completed') AND (${days}::int=0 OR created>=now()-${days}::int*interval '1 day') GROUP BY title ORDER BY volume DESC,revenue DESC LIMIT 30`,
 sql`SELECT to_char(created AT TIME ZONE 'Asia/Yangon','YYYY-MM-DD') title,count(*) volume,sum(amount) revenue,CASE WHEN count(quote->>'cost')=count(*) THEN sum(amount-(quote->>'cost')::int) END profit FROM otpmm.activity
 WHERE kind='order' AND state IN ('received','completed') AND (${days}::int=0 OR created>=now()-${days}::int*interval '1 day') GROUP BY 1 ORDER BY 1 DESC`])
 const s=summary[0]
 return <div className="reportView"><div className="row"><strong>Activity · MMK</strong><div className="actions">{[1,7,30,90,0].map(d=><a key={d} aria-current={days===d?'page':undefined} href={'/admin?section=reports&range='+d}>{d===0?'All time':d===1?'24h':d+'d'}</a>)}</div></div>
 <div className="metrics">{[['Order volume',s.orders],['Buyers',s.buyers],['Approved deposits',s.deposits],['Refunds · '+s.refunds,s.refunded],['Net sales',s.sales],['Known cost',s.cost],['Gross profit',Number(s.missing)?'Incomplete':s.profit],['SMS received',s.received],['Completed',s.completed],['Held MMK',s.held],['API spend',spend(s)],['Avg. sale',Math.round(Number(s.sales)/Math.max(1,Number(s.sold)))]].map(([name,value])=><article key={name}><small>{name}</small><strong>{name==='API spend'||value==='Incomplete'?value:fmt(value)}</strong></article>)}</div>
 <small>By order creation date. Sales include received and completed orders. {s.estimated} costs estimated from quotes. {s.missing} missing costs. API spend covers sold orders only. Profit excludes fees.</small>
 <div className="reportTables">{[products,daysList].map((rows,i)=><section key={i}><h3>{i?'Daily volume · MMT':'Top services'}</h3>
 <div className="summaryLine th"><span>{i?'Date':'Service'}</span><span>Qty</span><span>Sales</span><span>Profit</span></div>
 {rows.map(r=><div key={r.title} className="summaryLine"><span>{r.title}</span><span>{fmt(r.volume)}</span><span>{fmt(r.revenue)}</span><span>{r.profit==null?'—':fmt(r.profit)}</span></div>)}{!rows.length&&<p>No orders in this period.</p>}</section>)}</div></div>
}
