'use client'
import {useEffect,useMemo,useState} from 'react'
import {update} from '../portal/actions'
import {publish} from './publish'
import Mark from '../Mark'
import {offer} from '../../lib/directory.mjs'
import {keyOf,revised,change} from '../../lib/adjust.mjs'
import {priceRow} from '../../lib/quotes.mjs'

export default function Rates({fx,rules,edits,hidden,five,revision}){
 const [rate,setRate]=useState(fx?.rate??''),[currency,setCurrency]=useState(fx?.currency||'USD'),[mode,setMode]=useState(fx?.mode||'percent'),[markup,setMarkup]=useState(fx?.markup??'')
 const [data,setData]=useState(null),[query,search]=useState(''),[country,select]=useState(''),[page,go]=useState(0),[version,refresh]=useState(0)
 useEffect(()=>{
  const controller=new AbortController()
  setData(null)
  fetch('/api/rates',{cache:'no-store',signal:controller.signal}).then(r=>r.json()).then(setData).catch(()=>{if(!controller.signal.aborted)setData({error:true})})
  return ()=>controller.abort()
 },[version])
 const rows=data?.rows||[]
 const [platform,setPlatform]=useState('')
 const platforms=useMemo(()=>[...new Set(rows.map(x=>x[1]))].sort(),[data])
 const countries=useMemo(()=>[...new Set(rows.map(x=>x[0]))].sort(),[data])
 const valid=Number(rate)>0&&markup!==''&&Number(markup)>=0
 const settings={options:{fx:{currency,rate:Number(rate),markup:Number(markup),mode},rules,edits,hidden,five}}
 const changed=!fx||currency!==fx.currency||mode!==fx.mode||Number(rate)!==fx.rate||Number(markup)!==fx.markup
 const [picked,pick]=useState(new Set()),[action,act]=useState('add'),[value,amount]=useState('1'),[status,filter]=useState('')
 const key=r=>keyOf(r[0],r[1])
 const visible=r=>offer('5SIM'+key(r).slice(4),settings).visible
 const filtered=rows.filter(r=>(!platform||r[1]===platform)&&(!country||r[0]===country)&&(!status||status===(visible(r)?'Listed':'Hidden'))&&(r[0]+' '+r[1]).toLowerCase().includes(query.trim().toLowerCase()))
 const pageRows=filtered.slice(page*50,page*50+50)
 const quote=r=>valid?priceRow({country:r[0],platform:r[1],raw:r[2],currency:r[4]},settings):null
 const pricing=['add','set'].includes(action)
 const selected=rows.filter(r=>picked.has(key(r)))
 function preview(r){
  const q=quote(r)
  try{return q?revised(q.base,q.cost,change(edits[key(r)],action,Number(value))):null}catch{return null}
 }
 const invalid=selected.length>5000||!selected.length||pricing&&(changed||selected.some(r=>!preview(r)))
 function toggle(items,on){
  const next=new Set(picked)
  for(const r of items)on?next.add(key(r)):next.delete(key(r))
  pick(next)
 }
 const checked=pageRows.length>0&&pageRows.every(r=>picked.has(key(r)))
 return <section className="tableBox rates">
 <form className="rateEdit" action={update}>
 <input type="hidden" name="tab" value="admin"/><input type="hidden" name="section" value="rates"/>
 <label>5SIM currency<select name="currency" value={currency} onChange={e=>setCurrency(e.target.value)}><option>USD</option><option>RUB</option></select></label>
 <label>MMK per {currency}<input required type="number" min=".0001" max="999999" step=".0001" name="rate" placeholder="Rate" value={rate} onChange={e=>setRate(e.target.value)}/></label>
 <label>Profit type<select name="mode" value={mode} onChange={e=>setMode(e.target.value)}><option value="percent">Markup %</option><option value="fixed">Fixed MMK</option></select></label>
 <label>{mode==='percent'?'Markup %':'Profit MMK'}<input required type="number" min="0" max="999999" name="markup" step={mode==='percent'?'.01':'1'} value={markup} onChange={e=>setMarkup(e.target.value)}/></label>
 <button disabled={!valid||!changed} name="op" value="rates">Apply to all</button></form>
 <small className="hint">{changed?'Preview only. Confirm feed currency before applying.':'Published · '+new Date(fx.updated).toLocaleString('en-GB',{timeZone:'Asia/Yangon'})+' MMT.'} Lowest in-stock quote. Individual markups marked * take priority.</small>
 <div className="tools"><form onSubmit={e=>e.preventDefault()}><input type="search" placeholder="Find platform or country" value={query} onChange={e=>{search(e.target.value);pick(new Set());go(0)}}/><select aria-label="Country" value={country} onChange={e=>{select(e.target.value);pick(new Set());go(0)}}><option value="">All countries</option>{countries.map(c=><option key={c}>{c}</option>)}</select></form><button className="ghost" onClick={()=>{go(0);refresh(version+1)}}>Refresh</button></div>
 <div className="batchLine">
 <select aria-label="Platform" style={{maxWidth:'100%'}} value={platform} onChange={e=>{setPlatform(e.target.value);pick(new Set());go(0)}}><option value="">All platforms</option>{platforms.map(p=><option key={p}>{p}</option>)}</select>
 <select aria-label="Visibility" value={status} onChange={e=>{filter(e.target.value);pick(new Set());go(0)}}><option value="">Any status</option><option>Listed</option><option>Hidden</option></select>
 <button type="button" className="ghost" disabled={!filtered.length||filtered.length>5000} onClick={()=>pick(new Set(filtered.map(key)))}>Select {filtered.length.toLocaleString()}</button>
 <button type="button" className="ghost" onClick={()=>pick(new Set())}>Clear</button>
 <form action={publish} onSubmit={e=>{if(!confirm('Apply '+action+(pricing?' '+value+' MMK':'')+' to '+selected.length+' selected listings across all pages?'))e.preventDefault()}}>
 <input type="hidden" name="revision" value={revision}/>
 <input type="hidden" name="selection" value={JSON.stringify(selected.map(r=>{const q=quote(r);return [key(r),q?.price??null,q?.cost??null]}))}/>
 <select name="action" aria-label="Operation" value={action} onChange={e=>{act(e.target.value);amount(e.target.value==='add'?'1':'')}}><option value="add">Raise by MMK</option><option value="set">Set price MMK</option><option value="reset">Reset price</option><option value="hide">Hide</option><option value="show">List</option></select>
 {pricing&&<input type="number" name="value" aria-label="MMK" required min="1" max="1000000" value={value} onChange={e=>amount(e.target.value)}/>}
 <button disabled={invalid}>Apply · {selected.length}</button>
 </form></div>
 <small className="hint">{filtered.length>5000?'Filter to 5,000 rows or fewer. ':''}{pricing&&changed?'Save the global rate before editing prices.':pricing&&selected.length&&invalid?'Check the amount and cost floor.':'Select rows to preview. Reset restores the underlying markup. Listing respects global blocks.'}</small>
 <div className="scrollTable"><div className="manageLine th"><input type="checkbox" aria-label="Select page" checked={checked} onChange={e=>toggle(pageRows,e.target.checked)}/><span>Service</span><span>Status</span><span>{currency}</span><span>Cost</span><span>Profit</span><span>Sell · MMK</span></div>
 {pageRows.map(r=>{
 const id=key(r),q=quote(r),chosen=picked.has(id),next=chosen?preview(r):q?.price
 return <label className="manageLine" key={id} data-picked={chosen}>
 <input type="checkbox" checked={chosen} onChange={e=>toggle([r],e.target.checked)}/>
 <span className="listingName"><Mark name={r[1]}/><span>{r[1]}{q?.custom||edits[id]?.fixed||edits[id]?.add?' *':''}<small>{r[6]&&<Mark iso={r[6]} name={r[0]}/>} {r[0]}</small></span></span>
 <span className={visible(r)?'listed':''}>{visible(r)?'Listed':'Hidden'}</span><span data-label="API">{r[2]} {r[4]||currency}</span>
 <span data-label="Cost">{q?.cost.toLocaleString()??'—'}</span><span data-label="Profit">{next!=null&&q?(next-q.cost).toLocaleString():'—'}</span>
 <strong>{chosen&&next!==q?.price&&<del>{q?.price.toLocaleString()} → </del>}{next?.toLocaleString()??'—'}</strong>
 </label>
 })}
 {!filtered.length&&<p className="empty">{!data?'Loading supplier prices…':data.error?'Price feed unavailable. Try refreshing.':'No matching listings.'}</p>}</div>
 <div className="foot"><small>{filtered.length.toLocaleString()} rows · {countries.length} countries · Page {page+1}</small><div>{page>0&&<button onClick={()=>go(page-1)}>Previous</button>}{(page+1)*50<filtered.length&&<button onClick={()=>go(page+1)}>Next →</button>}</div></div>
 </section>
}


