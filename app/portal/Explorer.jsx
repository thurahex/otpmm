'use client'
import {useEffect,useState} from 'react'
import {Search,Bookmark,RotateCw,Globe2} from 'lucide-react'
import {update} from './actions'
export default function Explorer({en,member,price,ping}){
 const t=(a,b)=>en?a:b
 const [provider,setProvider]=useState('5sim'),[list,setList]=useState([]),[selected,select]=useState(''),[items,setItems]=useState([]),[term,search]=useState(''),[status,setStatus]=useState('loading'),[version,refresh]=useState(0),[limit,show]=useState(24)
 const five=provider==='5sim'
 useEffect(()=>{
  const ctrl=new AbortController()
  async function run(){
   setStatus('loading');setItems([]);show(24)
   const res=await fetch('/api/catalog?'+new URLSearchParams({provider,id:selected}),{signal:ctrl.signal})
   const data=await res.json()
   if(ctrl.signal.aborted)return
   if(data.status!=='ok'||!data.items?.length){setStatus('unavailable');return}
   if(!selected){
    setList(data.items)
    select((data.items.find(i=>/^(myanmar|burma)$/i.test(i.name))||data.items.find(i=>i.name==='Thailand')||data.items[0]).id)
   }else{
    setItems(data.items.map(row=>({...row,key:crypto.randomUUID()})))
    setStatus('ok')
   }
  }
  run().catch(()=>{if(!ctrl.signal.aborted)setStatus('unavailable')})
  return ()=>ctrl.abort()
 },[provider,selected,version])
 const filtered=items.filter(x=>x.name.toLowerCase().includes(term.trim().toLowerCase()))
 return <>
 <div className="row"><h2>{t('Service directory','ဝန်ဆောင်မှုစာရင်း')}</h2>
 <div className="actions">{(ping?['5sim','pingotp']:['5sim']).map(p=><button className={p===provider?'':'muted'} key={p} onClick={()=>{if(provider!==p){setProvider(p);select('');setList([]);search('')}}}>{p==='5sim'?'5SIM':'PingOTP'}</button>)}
 <button className="muted" aria-label="Refresh" onClick={()=>refresh(version+1)}><RotateCw size={17}/></button></div></div>
 <div className="filters"><label><Globe2 size={18}/><select aria-label={five?'Country':'Service'} value={selected} onChange={e=>{select(e.target.value);search('')}}>{list.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
 <label><Search size={18}/><input type="search" value={term} placeholder={five?t('Search services','ဝန်ဆောင်မှု ရှာရန်'):t('Search countries','နိုင်ငံ ရှာရန်')} onChange={e=>{search(e.target.value);show(24)}}/></label></div>
 <p role="status">{status==='loading'?t('Loading…','ရယူနေသည်…'):status==='ok'?filtered.length+t(' results',' ခု'):t('Unavailable. Try refreshing or choose another region.','ပြန်ကြည့်ပါ သို့မဟုတ် အခြားနိုင်ငံကို ရွေးပါ။')}</p>
 <div className="directory">{filtered.slice(0,limit).map(item=>{
 const area=list.find(x=>x.id===selected)?.name
 const title=[five?'5SIM':'PingOTP',area,item.name].join(' · ')
 return <article key={item.id}><div className="row"><div className="tile">{item.name.slice(0,2).toUpperCase()}</div><small>{item.stock==null?area:t('Stock ','လက်ကျန် ')+item.stock}</small></div>
 <h3>{item.name}</h3>
 {member?<form className="row" action={update}>
 <input type="hidden" name="key" value={item.key}/><input type="hidden" name="title" value={title}/><input type="hidden" name="amount" value={price}/>
 <button name="op" value="order">{t('Test order','စမ်းဝယ်ရန်')} · {price}</button>
 <button className="muted" name="op" value="saved" aria-label={'Save '+item.name}><Bookmark size={18}/></button></form>:<a href="/portal?tab=signin">{t('Sign in to save','သိမ်းရန် ဝင်ပါ')} ↗</a>}</article>
 })}</div>
 {limit<filtered.length&&<button className="more" onClick={()=>show(limit+24)}>{t('Show more','ထပ်ကြည့်ရန်')}</button>}
 </>
}
