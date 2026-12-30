const fmt=n=>Number(n).toLocaleString('en-US')
export default async function Reports({sql,range}){
 const days=[1,7,30,90].includes(Number(range))?Number(range):30
 const [summary,products,daysList]=await sql.transaction([
 sql`SELECT count(*) FILTER(WHERE kind='order') orders,count(*) FILTER(WHERE state='refunded') refunds,
 count(DISTINCT uid) FILTER(WHERE kind='order') buyers,
 count(*) FILTER(WHERE state='simulated' AND quote->>'cost' IS NULL) missing,
 coalesce(sum(amount) FILTER(WHERE state='simulated'),0) sales,
 coalesce(sum((quote->>'cost')::int) FILTER(WHERE state='simulated'),0) cost,
 coalesce(sum(amount-(quote->>'cost')::int) FILTER(WHERE state='simulated'),0) profit,
 coalesce(sum(amount) FILTER(WHERE state='approved'),0) deposits,
 coalesce(sum(amount) FILTER(WHERE state='refunded'),0) refunded
 FROM otpmm.activity WHERE created >= now()-${days}::int*interval '1 day'`,
 sql`SELECT title,count(*) volume,sum(amount) revenue,sum(amount-(quote->>'cost')::int) profit FROM otpmm.activity
 WHERE state='simulated' AND created>=now()-${days}::int*interval '1 day' GROUP BY title ORDER BY volume DESC,revenue DESC LIMIT 30`,
 sql`SELECT to_char(created AT TIME ZONE 'Asia/Yangon','YYYY-MM-DD') title,count(*) volume,sum(amount) revenue,sum(amount-(quote->>'cost')::int) profit FROM otpmm.activity
 WHERE state='simulated' AND created>=now()-${days}::int*interval '1 day' GROUP BY 1 ORDER BY 1 DESC`])
 const s=summary[0]
 return <div className="reportView"><div className="row"><strong>Test activity · MMK</strong><div className="actions">{[1,7,30,90].map(d=><a key={d} aria-current={days===d?'page':undefined} href={'/admin?section=reports&range='+d}>{d===1?'24h':d+'d'}</a>)}</div></div>
 <div className="metrics">{[['Order volume',s.orders],['Buyers',s.buyers],['Approved deposits',s.deposits],['Refunds · '+s.refunds,s.refunded],['Net sales',s.sales],['Known cost',s.cost],['Gross profit',s.profit],['Avg. sale',Math.round(Number(s.sales)/Math.max(1,s.orders-s.refunds))]].map(([name,value])=><article key={name}><small>{name}</small><strong>{fmt(value)}</strong></article>)}</div>
 <small>By order creation date. Refunded orders excluded from sales and profit. {s.missing} orders without cost excluded from profit. Deposits are not revenue.</small>
 <div className="reportTables">{[products,daysList].map((rows,i)=><section key={i}><h3>{i?'Daily volume · MMT':'Top services'}</h3>
 <div className="summaryLine th"><span>{i?'Date':'Service'}</span><span>Qty</span><span>Sales</span><span>Profit</span></div>
 {rows.map(r=><div key={r.title} className="summaryLine"><span>{r.title}</span><span>{fmt(r.volume)}</span><span>{fmt(r.revenue)}</span><span>{r.profit==null?'—':fmt(r.profit)}</span></div>)}{!rows.length&&<p>No orders in this period.</p>}</section>)}</div></div>
}
