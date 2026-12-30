'use client'
import {useEffect,useState} from 'react'
import {Bookmark,Search,RotateCw,ChevronRight,Check} from 'lucide-react'
import {preferences,offer} from '../../lib/directory.mjs'
import {update} from './actions'
import Submit from '../Submit'

export default function Explorer({en,member,settings,ping,live}){
 const t=(a,b)=>en?a:b,cfg=preferences(settings.options)
 const sources=[cfg.five&&'Standard',cfg.ping&&ping&&'Plus',cfg.manual&&cfg.rules.some(x=>x.enabled&&x.title.startsWith('Manual · '))&&'Manual'].filter(Boolean)
 const [source,choose]=useState(sources[0]),[areas,setAreas]=useState([]),[active,select]=useState(''),[items,setItems]=useState([])
 const [filter,find]=useState(''),[term,search]=useState(''),[state,status]=useState('loading'),[tick,refresh]=useState(0)
 const reverse=source==='Plus',manual=source==='Manual',region=t('Country','နိုင်ငံ'),service=t('Platform','ဝန်ဆောင်မှု')
 const match=(a,b)=>a.toLowerCase().includes(b.trim().toLowerCase())
 useEffect(()=>{
  if(!source)return
  const abort=new AbortController()
  async function load(){
   setItems([]);status('loading')
   let data
   if(manual){
    const valid=cfg.rules.filter(x=>x.title.startsWith('Manual · ')&&offer(x.title,settings).visible).map(x=>offer(x.title,settings))
    const names=active?valid.filter(x=>x.country===active).map(x=>x.platform):valid.map(x=>x.country)
    data=[...new Set(names)].sort().map(name=>({name,id:name}))
   }else{
    const res=await fetch('/api/catalog?'+new URLSearchParams({provider:source.toLowerCase(),id:active}),{signal:abort.signal})
    const payload=await res.json()
    if(payload.status!=='ok')throw Error()
    data=payload.items
   }
   if(abort.signal.aborted)return
   if(!active){
    const list=data.filter(x=>!cfg.hidden.some(n=>n.toLowerCase()===x.name.toLowerCase()))
    setAreas(list)
    const initial=list.find(x=>x.name.toLowerCase()===cfg.country.toLowerCase())||list[0]
    if(initial)select(initial.id);else status('empty')
   }else{
    const parent=areas.find(x=>x.id===active)?.name
    setItems(data.map(x=>{
     const title=[source,parent,x.name].join(' · ')
     return { ...x,title,key:crypto.randomUUID(),...(manual?offer(title,settings):{visible:true,price:reverse?settings.price:x.price})}
    }).filter(x=>x.visible))
    status('ready')
   }
  }
  load().catch(()=>{if(!abort.signal.aborted)status('failed')})
  return ()=>abort.abort()
 },[active,source,tick,settings])
 const visible=items.filter(x=>match(x.name,term))
 const countries=areas.filter(x=>match(x.name,filter))
 const selected=areas.find(x=>x.id===active)?.name
 const change=id=>{select(id);search('');document.getElementById('platformRows')?.scrollTo(0,0)}
 if(!sources.length)return <p>{t('No active listings','ဝန်ဆောင်မှု မရှိသေးပါ')}</p>
 return <section className="market">
 <div className="row switcher"><div className="actions">{sources.map(s=><button key={s} aria-pressed={source===s} onClick={()=>{if(s!==source){choose(s);setAreas([]);change('');find('')}}}>{s}</button>)}</div><button aria-label="Refresh" onClick={()=>refresh(tick+1)}><RotateCw size={16}/></button></div>
 <div className="twopanels">
 <section className="countries"><h3>{reverse?service:region}<small>{countries.length}</small></h3>
 <label><Search size={16}/><input type="search" value={filter} onChange={e=>find(e.target.value)} placeholder={reverse?t('Find platform','ဝန်ဆောင်မှု ရှာရန်'):t('Find country','နိုင်ငံ ရှာရန်')}/></label>
 <div className="countrylist">{countries.map(x=><button key={x.id} aria-pressed={x.id===active} onClick={()=>change(x.id)}>{x.name}{x.id===active?<Check size={16}/>:<ChevronRight size={14}/>}</button>)}</div>
 <select value={active} aria-label={reverse?service:region} onChange={e=>change(e.target.value)}>{areas.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></section>
 <section><h3>{selected||'…'}<small>{visible.length} {reverse?t('countries','နိုင်ငံ'):t('platforms','ခု')}</small></h3>
 <label><Search size={16}/><input type="search" value={term} onChange={e=>search(e.target.value)} placeholder={reverse?t('Find country','နိုင်ငံ ရှာရန်'):t('Find platform','ဝန်ဆောင်မှု ရှာရန်')}/></label>
 <div className="offer head"><span>{reverse?region:service}</span><span>{t('Stock','လက်ကျန်')}</span><span>MMK</span><span/></div>
 <div id="platformRows">{!visible.length&&<p role="status">{state==='loading'?t('Loading…','ရယူနေသည်…'):state==='failed'?t('Unable to load. Try refresh.','ပြန်ကြိုးစားပါ။'):t('No results','မတွေ့ပါ')}</p>}
 {visible.map(x=><form className="offer" key={x.id} action={update}>
 <input type="hidden" name="key" value={x.key}/><input type="hidden" name="title" value={x.title}/><input type="hidden" name="amount" value={x.price??''}/>
 <strong>{x.name}</strong><span>{x.stock?.toLocaleString()??'—'}</span><span className={x.price==null?'unpriced':''}>{x.price?.toLocaleString()??t('Unavailable','မရနိုင်ပါ')}</span>
 <div>{member?<><Submit name="op" value="saved" aria-label={'Save '+x.name}><Bookmark size={16}/></Submit>{cfg.orders&&live&&source==='Standard'&&x.price!=null&&<Submit name="op" value="order" pending={t('Buying…','ဝယ်ယူနေသည်…')}>{t('Buy','ဝယ်ရန်')}</Submit>}</>:<a href="/portal?tab=signin">{cfg.orders&&live&&source==='Standard'&&x.price!=null?t('Buy','ဝယ်ရန်'):t('Sign in','ဝင်ရန်')} ↗</a>}</div></form>)}</div></section></div></section>
}
