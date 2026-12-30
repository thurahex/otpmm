'use client'
import {useEffect,useMemo,useState} from 'react'
import {update} from '../portal/actions'
import {priceRow} from '../../lib/quotes.mjs'

export default function Rates({fx,rules}){
 const [rate,setRate]=useState(fx?.rate??''),[currency,setCurrency]=useState(fx?.currency||'USD'),[mode,setMode]=useState(fx?.mode||'percent'),[markup,setMarkup]=useState(fx?.markup??'')
 const [data,setData]=useState(null),[query,search]=useState(''),[country,select]=useState(''),[page,go]=useState(0),[version,refresh]=useState(0)
 useEffect(()=>{
  const controller=new AbortController()
  setData(null)
  fetch('/api/rates',{cache:'no-store',signal:controller.signal}).then(r=>r.json()).then(setData).catch(()=>{if(!controller.signal.aborted)setData({error:true})})
  return ()=>controller.abort()
 },[version])
 const rows=data?.rows||[]
 const countries=useMemo(()=>[...new Set(rows.map(x=>x[0]))].sort(),[data])
 const filtered=useMemo(()=>rows.filter(x=>(!country||x[0]===country)&&(x[0]+' '+x[1]).toLowerCase().includes(query.trim().toLowerCase())),[data,country,query])
 const valid=Number(rate)>0&&markup!==''&&Number(markup)>=0
 const settings={options:{fx:{currency,rate:Number(rate),markup:Number(markup),mode},rules}}
 const changed=!fx||currency!==fx.currency||mode!==fx.mode||Number(rate)!==fx.rate||Number(markup)!==fx.markup
 return <section className="tableBox rates">
 <form className="rateEdit" action={update}>
 <input type="hidden" name="tab" value="admin"/><input type="hidden" name="section" value="rates"/>
 <label>5SIM currency<select name="currency" value={currency} onChange={e=>setCurrency(e.target.value)}><option>USD</option><option>RUB</option></select></label>
 <label>MMK per {currency}<input required type="number" min=".0001" max="999999" step=".0001" name="rate" placeholder="Rate" value={rate} onChange={e=>setRate(e.target.value)}/></label>
 <label>Profit type<select name="mode" value={mode} onChange={e=>setMode(e.target.value)}><option value="percent">Markup %</option><option value="fixed">Fixed MMK</option></select></label>
 <label>{mode==='percent'?'Markup %':'Profit MMK'}<input required type="number" min="0" max="999999" name="markup" step={mode==='percent'?'.01':'1'} value={markup} onChange={e=>setMarkup(e.target.value)}/></label>
 <button disabled={!valid||!changed} name="op" value="rates">Apply to all</button></form>
 <small className="hint">{changed?'Preview only. Confirm feed currency before applying.':'Published · '+new Date(fx.updated).toLocaleString('en-GB',{timeZone:'Asia/Yangon'})+' MMT.'} Lowest in-stock quote. Individual markups marked * take priority.</small>
 <div className="tools"><form onSubmit={e=>e.preventDefault()}><input type="search" placeholder="Find platform or country" value={query} onChange={e=>{search(e.target.value);go(0)}}/><select aria-label="Country" value={country} onChange={e=>{select(e.target.value);go(0)}}><option value="">All countries</option>{countries.map(c=><option key={c}>{c}</option>)}</select></form><button className="ghost" onClick={()=>{go(0);refresh(version+1)}}>Refresh</button></div>
 <div className="scrollTable"><div className="priceLine th"><span>Platform · country</span><span>API · {currency}</span><span>Cost</span><span>Profit</span><span>Sell · MMK</span></div>
 {filtered.slice(page*50,page*50+50).map(([country,platform,raw,stock,unit,custom])=>{
 const row=valid&&priceRow({country,platform,raw,stock,currency:unit},settings)
 return <div className="priceLine" key={country+':'+platform}><span>{platform} · {country}{custom?' *':''}</span><span>{raw}{unit&&unit!==currency?' '+unit:''}</span><span>{row?.cost?.toLocaleString()??'—'}</span><span>{row?'+'+row.profit.toLocaleString():'—'}</span><strong>{row?.price?.toLocaleString()??'—'}</strong></div>
 })}
 {!filtered.length&&<p className="empty">{!data?'Loading supplier prices…':data.error?'Price feed unavailable. Try refreshing.':'No matching listings.'}</p>}</div>
 <div className="foot"><small>{filtered.length.toLocaleString()} rows · {countries.length} countries · Page {page+1}</small><div>{page>0&&<button onClick={()=>go(page-1)}>Previous</button>}{(page+1)*50<filtered.length&&<button onClick={()=>go(page+1)}>Next →</button>}</div></div>
 </section>
}
