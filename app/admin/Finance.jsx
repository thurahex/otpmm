import {profile,configured} from '../../lib/fivesim.mjs'
const fmt=n=>Number(n).toLocaleString('en-US',{maximumFractionDigits:6})
export function totals(sql,days){
 return sql`WITH entries AS (
 SELECT *,kind='order' AND state IN ('received','completed') sold,
 (quote->>'cost')::numeric cost_mmk,
 coalesce(nullif((quote->>'supplierPrice')::numeric,0),(quote->>'raw')::numeric) api_cost
 FROM otpmm.activity WHERE kind IN ('order','deposit') AND (${days}::int=0 OR created>=now()-${days}::int*interval '1 day'))
 SELECT count(*) FILTER(WHERE kind='order') orders,count(*) FILTER(WHERE state='refunded') refunds,
 count(DISTINCT uid) FILTER(WHERE kind='order') buyers,count(*) FILTER(WHERE sold) sold,
 count(*) FILTER(WHERE state='received') received,count(*) FILTER(WHERE state='completed') completed,
 count(*) FILTER(WHERE sold AND cost_mmk IS NULL) missing,
 count(*) FILTER(WHERE sold AND (quote->>'supplierPrice' IS NULL OR quote->>'rate' IS NULL)) estimated,
 coalesce(sum(amount) FILTER(WHERE sold),0) sales,
 sum(cost_mmk) FILTER(WHERE sold) cost,sum(amount-cost_mmk) FILTER(WHERE sold) profit,
 coalesce(sum(amount) FILTER(WHERE state IN ('waiting','buying','review')),0) held,
 coalesce(sum(amount) FILTER(WHERE kind='deposit' AND state='approved'),0) deposits,
 (SELECT coalesce(sum(amount),0) FROM otpmm.entries) user_balances,
 coalesce(sum(amount) FILTER(WHERE state='refunded'),0) refunded,
 (SELECT jsonb_object_agg(unit,spent) FROM (SELECT coalesce(quote->>'currency','unknown') unit,sum(api_cost) spent FROM entries WHERE sold AND api_cost IS NOT NULL GROUP BY 1) grouped) spend
 FROM entries`
}
export function spend(s){
 return Object.entries(s.spend||{}).map(([unit,n])=>fmt(n)+' '+unit).join(' / ')||(Number(s.sold)?'Unavailable':'0')
}
export default async function Finance({sql,cfg}){
 const [[s],account]=await Promise.all([totals(sql,0),configured()?profile().catch(()=>null):null])
 const balance=account?.balance
 const usdtRate=Number(cfg.usdtRate)>0?Number(cfg.usdtRate):cfg.fx?.currency==='USD'?Number(cfg.fx.rate):0
 const toUsdt=mmk=>usdtRate>0?fmt(Number(mmk)/usdtRate):null
 return <><section className="financeStrip">
 <div><small>API balance</small><strong>{balance==null?'Unavailable':fmt(balance)+' '+(cfg.fx?.currency||'units')}</strong><a href="/admin?section=overview">{new Date().toLocaleTimeString("en-GB",{timeZone:"Asia/Yangon"})} MMT ↻</a></div>
 <div><small>API spend · sales</small><strong>{spend(s)}</strong><small>{s.estimated} estimated</small></div>
 <div><small>Sales · MMK</small><strong>{fmt(s.sales)}</strong><small>{s.sold} sold · {fmt(s.held)} held</small></div>
 <div><small>Gross profit · MMK</small><strong>{Number(s.missing)?'Incomplete':fmt(s.profit)}</strong><a href="/admin?section=reports&range=0">All-time report ↗</a></div>
 </section>
 <div className="treasuryStrip">
  <div><small>Approved deposits</small><strong>{fmt(s.deposits)} MMK</strong><em>{toUsdt(s.deposits)!=null?'≈ '+toUsdt(s.deposits)+' USDT':'Set a USDT rate in Settings'}</em></div>
  <div><small>User balances left</small><strong>{fmt(s.user_balances)} MMK</strong><em>{toUsdt(s.user_balances)!=null?'≈ '+toUsdt(s.user_balances)+' USDT':'Set a USDT rate in Settings'}</em></div>
 </div>
 </>
}
