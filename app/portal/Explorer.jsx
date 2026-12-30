'use client'
import Mark from '../Mark'
import {useEffect,useMemo,useRef,useState} from 'react'
import {Bookmark,Check,ChevronRight,Globe2,RotateCw,Search,ShoppingCart,SlidersHorizontal,Star} from 'lucide-react'
import {preferences,offer} from '../../lib/directory.mjs'
import {update} from './actions'
import Submit from '../Submit'

const SERVICE_LABELS={tiktok:'TikTok',telegram:'Telegram',whatsapp:'WhatsApp',google:'Google',facebook:'Facebook',instagram:'Instagram',discord:'Discord',twitter:'Twitter / X',amazon:'Amazon',microsoft:'Microsoft',apple:'Apple',uber:'Uber',tinder:'Tinder',bumble:'Bumble',openai:'OpenAI',chatgpt:'ChatGPT',yahoo:'Yahoo',gmail:'Gmail',paypal:'PayPal',steam:'Steam',snapchat:'Snapchat',linkedin:'LinkedIn',twitch:'Twitch',spotify:'Spotify',binance:'Binance',bybit:'Bybit',okx:'OKX',yandex:'Yandex',vk:'VK',avito:'Avito',ozon:'Ozon',wildberries:'Wildberries',line:'LINE',wechat:'WeChat',signal:'Signal'}
const serviceLabel=name=>{
 const key=String(name||'').toLowerCase()
 return SERVICE_LABELS[key]||String(name||'').replace(/[_-]+/g,' ').replace(/\b\w/g,letter=>letter.toUpperCase())
}
const operatorLabel=name=>{
 const text=String(name||'')
 return /^virtual\d+$/i.test(text)?'Virtual'+text.slice(7):serviceLabel(text)
}
const compact=value=>value==null||!Number.isFinite(Number(value))?'—':Number(value).toLocaleString('en-US')
const rateText=value=>value==null||!Number.isFinite(Number(value))?'—':Number(value).toFixed(2)+'%'
const glyph=name=>{
 const text=String(name||'').toLowerCase()
 const known={tiktok:'♪',telegram:'✈',whatsapp:'W',google:'G',facebook:'f',instagram:'◎',discord:'D',twitter:'X',amazon:'a',microsoft:'M',apple:'A',steam:'S',spotify:'♪',openai:'AI',chatgpt:'AI'}
 return known[text]||String(name||'?').replace(/[^a-zA-Z0-9]/g,'').slice(0,2).toUpperCase()||'·'
}
const hue=name=>[...String(name||'')].reduce((total,char)=>total+char.charCodeAt(0),0)%360
const flag=iso=>{
 const code=String(iso||'').toUpperCase()
 return /^[A-Z]{2}$/.test(code)?code:''
}

export default function Explorer({en,member,settings,ping,live}){
 const t=(a,b)=>en?a:b,cfg=preferences(settings.options)
 const sources=[cfg.five&&'Standard',cfg.ping&&ping&&'Plus',cfg.manual&&cfg.rules.some(x=>x.enabled&&x.title.startsWith('Manual · '))&&'Manual'].filter(Boolean)
 const [source,setSource]=useState(sources[0]||'')
 const [serviceList,setServiceList]=useState([]),[service,setService]=useState('')
 const [countryList,setCountryList]=useState([]),[country,setCountry]=useState('')
 const [operators,setOperators]=useState([]),[operator,selectOperator]=useState('')
 const [serviceQuery,findService]=useState(''),[countryQuery,findCountry]=useState('')
 const [sortBy,setSort]=useState('recommended'),[tick,refresh]=useState(0)
 const [loading,setLoading]=useState({services:false,countries:false,operators:false})
 const [errors,setErrors]=useState({})
 const [picker,setPicker]=useState('')
 const serviceListRef=useRef(null),countryListRef=useRef(null)
 const isStandard=source==='Standard'

 const mark=(key,value)=>setErrors(current=>({...current,[key]:value}))
 const loadingKey=(key,value)=>setLoading(current=>({...current,[key]:value}))
 const pickService=id=>{setService(id);findCountry('');findService('');setPicker('')}
 const pickCountry=id=>{setCountry(id);findCountry('');setPicker('')}

 useEffect(()=>{
  if(!source)return
  const abort=new AbortController()
  loadingKey('services',true);mark('services',false)
  async function load(){
   let items=[]
   if(source==='Standard'){
    const res=await fetch('/api/catalog?provider=standard&scope=services',{signal:abort.signal})
    const payload=await res.json()
    if(payload.status!=='ok')throw Error('Unavailable')
    items=payload.items
   }else if(source==='Plus'){
    const res=await fetch('/api/catalog?provider=plus',{signal:abort.signal})
    const payload=await res.json()
    if(payload.status!=='ok')throw Error('Unavailable')
    items=payload.items
   }else{
    const map=new Map()
    for(const rule of cfg.rules){
     if(!rule.title.startsWith('Manual · '))continue
     const item=offer(rule.title,settings)
     if(!item.visible)continue
     const current=map.get(item.platform)||{id:item.platform,name:item.platform,countries:0}
     current.countries++;map.set(item.platform,current)
    }
    items=[...map.values()].sort((a,b)=>a.name.localeCompare(b.name))
   }
   if(abort.signal.aborted)return
   setServiceList(items)
   setService(previous=>items.some(item=>item.id===previous)?previous:(items.find(item=>/tiktok/i.test(item.id)||/tiktok/i.test(item.name))?.id||items[0]?.id||''))
  }
  load().catch(()=>{if(!abort.signal.aborted)mark('services',true)}).finally(()=>{if(!abort.signal.aborted)loadingKey('services',false)})
  return ()=>abort.abort()
 },[source,tick,settings])

 useEffect(()=>{
  if(!source||!service){setCountryList([]);setCountry('');return}
  const abort=new AbortController()
  loadingKey('countries',true);mark('countries',false)
  async function load(){
   let items=[]
   if(source==='Standard'){
    const res=await fetch('/api/catalog?'+new URLSearchParams({provider:'standard',scope:'countries',product:service}),{signal:abort.signal})
    const payload=await res.json()
    if(payload.status!=='ok')throw Error('Unavailable')
    items=payload.items
   }else if(source==='Plus'){
    const res=await fetch('/api/catalog?'+new URLSearchParams({provider:'plus',id:service}),{signal:abort.signal})
    const payload=await res.json()
    if(payload.status!=='ok')throw Error('Unavailable')
    items=payload.items.map(item=>({...item,price:settings.price,rate:null,operators:1}))
   }else{
    const seen=new Set()
    for(const rule of cfg.rules){
     if(!rule.title.startsWith('Manual · '))continue
     const item=offer(rule.title,settings)
     if(!item.visible||item.platform!==service||seen.has(item.country))continue
     seen.add(item.country)
     items.push({id:item.country,name:item.country,iso:null,stock:null,rate:null,operator:'manual',price:item.price,operators:1})
    }
    items.sort((a,b)=>a.name.localeCompare(b.name))
   }
   if(abort.signal.aborted)return
   setCountryList(items)
   setCountry(previous=>items.some(item=>item.id===previous)?previous:(items.find(item=>item.name.toLowerCase()===String(cfg.country).toLowerCase())?.id||items.find(item=>item.id==='usa')?.id||items[0]?.id||''))
  }
  load().catch(()=>{if(!abort.signal.aborted)mark('countries',true)}).finally(()=>{if(!abort.signal.aborted)loadingKey('countries',false)})
  return ()=>abort.abort()
 },[source,service,tick,settings])

 useEffect(()=>{
  if(!source||!service||!country){setOperators([]);selectOperator('');return}
  const abort=new AbortController()
  loadingKey('operators',true);mark('operators',false)
  async function load(){
   let items=[]
   if(source==='Standard'){
    const res=await fetch('/api/catalog?'+new URLSearchParams({provider:'standard',scope:'operators',id:country,product:service}),{signal:abort.signal})
    const payload=await res.json()
    if(payload.status!=='ok')throw Error('Unavailable')
    items=payload.items
   }else{
    const current=countryList.find(item=>item.id===country)
    items=[{id:'standard',name:t('Standard listing','ပုံမှန်စာရင်း'),stock:current?.stock??null,rate:null,price:current?.price??settings.price,recommended:true}]
   }
   if(abort.signal.aborted)return
   const keyed=items.map(item=>({...item,key:crypto.randomUUID()}))
   setOperators(keyed)
   selectOperator(previous=>keyed.some(item=>item.id===previous)?previous:(keyed.find(item=>item.recommended)?.id||keyed[0]?.id||''))
  }
  load().catch(()=>{if(!abort.signal.aborted)mark('operators',true)}).finally(()=>{if(!abort.signal.aborted)loadingKey('operators',false)})
  return ()=>abort.abort()
 },[source,service,country,tick,settings])

 useEffect(()=>{
  const list=serviceListRef.current,item=list?.querySelector('button.active')
  if(list&&item)list.scrollTop=Math.max(0,item.offsetTop-(list.clientHeight-item.clientHeight)/2)
 },[service,serviceList])
 useEffect(()=>{
  const list=countryListRef.current,item=list?.querySelector('button.active')
  if(list&&item)list.scrollTop=Math.max(0,item.offsetTop-(list.clientHeight-item.clientHeight)/2)
 },[country,countryList])

 const serviceItem=serviceList.find(item=>item.id===service),countryItem=countryList.find(item=>item.id===country)
 const serviceName=serviceLabel(serviceItem?.name||service),countryName=countryItem?.name||''
 const visibleServices=useMemo(()=>{
  const query=serviceQuery.trim().toLowerCase()
  return serviceList.filter(item=>!query||serviceLabel(item.name).toLowerCase().includes(query)||item.id.toLowerCase().includes(query))
 },[serviceList,serviceQuery])
 const visibleCountries=useMemo(()=>{
  const query=countryQuery.trim().toLowerCase()
  return countryList.filter(item=>!query||item.name.toLowerCase().includes(query)||String(item.id).toLowerCase().includes(query))
 },[countryList,countryQuery])
 const sortedOperators=useMemo(()=>{
  const list=[...operators]
  const order={
   recommended:(a,b)=>Number(Boolean(b.recommended))-Number(Boolean(a.recommended))||(b.rate??-1)-(a.rate??-1)||a.price-b.price,
   price:(a,b)=>a.price-b.price||(b.rate??-1)-(a.rate??-1),
   rate:(a,b)=>(b.rate??-1)-(a.rate??-1)||a.price-b.price,
   stock:(a,b)=>(b.stock??-1)-(a.stock??-1)||(b.rate??-1)-(a.rate??-1)
  }[sortBy]
  return list.sort(order)
 },[operators,sortBy])
 const maxRate=operators.length?Math.max(...operators.map(item=>item.rate??-1)):-1
 const minPrice=operators.length?Math.min(...operators.map(item=>item.price??Infinity)):Infinity
 const totalStock=operators.reduce((total,item)=>total+(Number(item.stock)||0),0)
 const title=!serviceItem||!countryItem?'':source==='Plus'?['Plus',serviceItem.name,countryItem.name].join(' · '):[source,countryItem.name,serviceItem.name].join(' · ')
 const canOrder=isStandard&&live&&cfg.orders
 const failed=Object.values(errors).some(Boolean)
 const badge=item=>item.recommended?t('Recommended','အကြံပြုထားသည်'):operators.length>1&&item.rate!=null&&item.rate===maxRate?t('Best rate','အောင်မြင်မှုအမြင့်ဆုံး'):operators.length>1&&item.price===minPrice?t('Low price','ဈေးနည်းဆုံး'):''

 function chooseSource(next){
  if(next===source)return
  setSource(next);setService('');setCountry('');setServiceList([]);setCountryList([]);setOperators([]);selectOperator('');findService('');findCountry('');setErrors({});setSort('recommended')
 }
 function formFields(item){
  return <>{!isStandard&&<input type="hidden" name="operator" value=""/>}{isStandard&&<input type="hidden" name="operator" value={item.id}/>}<input type="hidden" name="key" value={item.key}/><input type="hidden" name="title" value={title}/><input type="hidden" name="amount" value={item.price??''}/></>
 }

 if(!sources.length)return <article className="marketEmpty">{t('No active listings','ဝန်ဆောင်မှု မရှိသေးပါ')}</article>
 return <section className="market">
 <div className="marketTop">
  <div><span className="marketKicker">{t('LIVE SUPPLIER PRICES','တိုက်ရိုက်ပံ့ပိုးသူဈေးနှုန်း')}</span><h2>{t('Choose service, country, then operator','ဝန်ဆောင်မှု၊ နိုင်ငံ၊ ပြီးနောက် အော်ပရေတာ ရွေးပါ')}</h2><p>{t('Every row shows live stock, delivery rate and price. «Recommended» skips low-delivery bargain operators automatically.','လက်ကျန်၊ ပေးပို့အောင်မြင်မှုနှုန်းနှင့် ဈေးနှုန်းကို တိုက်ရိုက်ပြသသည်။ «အကြံပြုထားသည်» သည် အောင်မြင်မှုနည်းသော ဈေးနှုန်းနိမ့်အော်ပရေတာများကို ရှောင်းပေးသည်။')}</p></div>
  <div className="marketTools"><div className="sourceSwitch" role="group" aria-label={t('Catalog source','စာရင်းရင်းမြစ်')}>{sources.map(item=><button type="button" key={item} aria-pressed={source===item} onClick={()=>chooseSource(item)}>{item}</button>)}</div><button type="button" className="refreshButton" aria-label={t('Refresh listings','စာရင်းပြန်လန်းရန်')} title={t('Refresh listings','စာရင်းပြန်လန်းရန်')} onClick={()=>refresh(tick+1)}><RotateCw size={17}/></button></div>
 </div>
 {failed&&<p role="alert" className="marketAlert">{t('Some live listings could not be loaded. Try refreshing.','စာရင်းအချို့ကို ရယူ၍ မရပါ။ ပြန်လန်းကြည့်ပါ။')}</p>}
 <div className="marketGrid">
 <aside className="marketRail" data-picker={picker} onKeyDown={e=>{if(e.key==='Escape')setPicker('')}}>
  <div className="quickPick">
   {['service','country'].map(k=>{
    const first=k==='service',label=first?t('Service','ဝန်ဆောင်မှု'):t('Country','နိုင်ငံ')
    const name=(first?serviceName:countryName)||label
    return <button key={k} type="button" aria-expanded={picker===k} aria-label={label+' · '+name} onClick={()=>{findService('');findCountry('');setPicker(picker===k?'':k)}}>
     {first?<Mark name={serviceItem?.name||name}/>:<Mark name={name} iso={countryItem?.iso}/>}<span>{name}</span><ChevronRight size={15}/>
    </button>
   })}
  </div>
  <div className="railStep serviceStep">
   <div className="stepHead"><span>1</span><h4>{t('Service','ဝန်ဆောင်မှု')}</h4><small>{serviceList.length}</small></div>
   <label className="railSearch"><Search size={15}/><input type="search" value={serviceQuery} onChange={event=>findService(event.target.value)} placeholder={t('Find a service','ဝန်ဆောင်မှု ရှာရန်')}/></label>
   <select className="railSelect" aria-label={t('Service','ဝန်ဆောင်မှု')} value={service} onChange={event=>pickService(event.target.value)}>{visibleServices.map(item=><option key={item.id} value={item.id}>{serviceLabel(item.name)}</option>)}</select>
   <div className="railList serviceList" ref={serviceListRef}>{loading.services&&!serviceList.length&&<p>{t('Loading…','ရယူနေသည်…')}</p>}{!loading.services&&!visibleServices.length&&<p>{t('No services found','ဝန်ဆောင်မှု မတွေ့ပါ')}</p>}{visibleServices.map(item=><button type="button" key={item.id} className={service===item.id?'active':''} aria-pressed={service===item.id} onClick={()=>pickService(item.id)}><span className="svcGlyph" style={{'--svc-h':hue(item.name)}}><Mark name={item.name} fallback={glyph(item.name)}/></span><span className="svcName">{serviceLabel(item.name)}</span>{isStandard&&item.countries>0&&<small>{item.countries}</small>}{service===item.id&&<Check size={15}/>}</button>)}</div>
  </div>
  <div className="railStep countryStep">
   <div className="stepHead"><span>2</span><h4>{t('Country','နိုင်ငံ')}</h4><small>{countryList.length}</small></div>
   <label className="railSearch"><Search size={15}/><input type="search" value={countryQuery} onChange={event=>findCountry(event.target.value)} placeholder={t('Find a country','နိုင်ငံ ရှာရန်')}/></label>
   <select className="railSelect" aria-label={t('Country','နိုင်ငံ')} value={country} onChange={event=>pickCountry(event.target.value)}>{visibleCountries.map(item=><option key={item.id} value={item.id}>{flag(item.iso)} {item.name}</option>)}</select>
   <div className="railList countryList" ref={countryListRef}>{loading.countries&&!countryList.length&&<p>{t('Loading…','ရယူနေသည်…')}</p>}{!loading.countries&&!visibleCountries.length&&<p>{t('No countries found','နိုင်ငံ မတွေ့ပါ')}</p>}{visibleCountries.map(item=><button type="button" key={item.id} className={country===item.id?'active':''} aria-pressed={country===item.id} onClick={()=>pickCountry(item.id)}><span className="flag"><Mark iso={item.iso} name={item.name} fallback={flag(item.iso)}/></span><span>{item.name}</span>{item.stock!=null&&<small>{compact(item.stock)}</small>}{country===item.id&&<Check size={15}/>}</button>)}</div>
  </div>
  <div className="railStep operatorStep">
   <div className="stepHead"><span>3</span><h4>{t('Operator','အော်ပရေတာ')}</h4><small>{operators.length}</small></div>
   <p className="stepHint">{t('Tap a card to compare it, or use the cart to buy that operator.','နှိုင်းယှဉ်ရန် ကတ်ကိုနှိပ်ပါ၊ ထိုအော်ပရေတာဝယ်ရန် ခြင်းတောင်းကိုနှိပ်ပါ။')}</p>
   <div className="operatorCards">{loading.operators&&!operators.length&&<p>{t('Loading operators…','အော်ပရေတာများ ရယူနေသည်…')}</p>}{!loading.operators&&!operators.length&&<p>{t('No operators in stock','လက်ကျန်ရှိ အော်ပရေတာ မရှိပါ')}</p>}{sortedOperators.map(item=><form action={update} key={item.id} className={`operatorCard ${operator===item.id?'active':''}`}>
    {formFields(item)}
    <button type="button" className="operatorSelect" aria-pressed={operator===item.id} onClick={()=>selectOperator(item.id)}><span className="operatorTitle"><strong>{isStandard?operatorLabel(item.name):item.name}</strong>{badge(item)&&<em>{badge(item)}</em>}</span><span className="operatorMeta"><span>{rateText(item.rate)} {t('delivery','အောင်မြင်မှု')}</span>{item.stock!=null&&<span>{compact(item.stock)} {t('numbers','နံပါတ်')}</span>}</span><span className="operatorPrice">{compact(item.price)} <small>MMK</small></span></button>
    {canOrder?<Submit name="op" value="order" className="cartButton" aria-label={t('Buy this operator','ဤအော်ပရေတာဝယ်ရန်')} pending={<span>…</span>}><ShoppingCart size={17}/></Submit>:member?<Submit name="op" value="saved" className="cartButton" aria-label={t('Save listing','စာရင်းသိမ်းရန်')}><Bookmark size={16}/></Submit>:<a className="cartButton" href="/portal?tab=signin" aria-label={t('Sign in','အကောင့်ဝင်ရန်')}><ChevronRight size={17}/></a>}
   </form>)}</div>
  </div>
 </aside>
 <section className="marketMain">
  <div className="marketHead">
   <div><small>{source==='Standard'?t('Standard','ပုံမှန်'):source==='Plus'?'PINGOTP':'MANUAL'}</small><h3><Mark name={serviceItem?.name||service}/> {serviceName} <span className="dot">·</span> {countryItem?.iso&&<Mark iso={countryItem.iso} name={countryName}/>} {countryName||t('Select a country','နိုင်ငံရွေးပါ')}</h3><p>{t('In-stock operators only. Delivery rate is the supplier’s measured success estimate.','လက်ကျန်ရှိသော အော်ပရေတာများသာ။ ပေးပို့အောင်မြင်မှုနှုန်းသည် ပံ့ပိုးသူ၏ လက်တွေ့အောင်မြင်မှု ခန့်မှန်းချက်ဖြစ်သည်။')}</p></div>
   <div className="marketStats">{isStandard&&<><span><small>{t('Operators','အော်ပရေတာ')}</small><strong>{operators.length}</strong></span><span><small>{t('Best delivery','အကောင်းဆုံးအောင်မြင်မှု')}</small><strong>{maxRate>=0?rateText(maxRate):'—'}</strong></span><span><small>{t('Total stock','စုစုပေါင်းလက်ကျန်')}</small><strong>{compact(totalStock)}</strong></span><span><small>{t('Lowest price','အနိမ့်ဆုံးဈေး')}</small><strong>{Number.isFinite(minPrice)?compact(minPrice)+' MMK':'—'}</strong></span></>}</div>
  </div>
  <div className="marketTableTools"><span className="stockPill"><Check size={13}/>{t('In stock','လက်ကျန်ရှိသည်')}</span><label><SlidersHorizontal size={15}/><select aria-label={t('Sort operators','အော်ပရေတာစီရန်')} value={sortBy} onChange={event=>setSort(event.target.value)}><option value="recommended">{t('Recommended first','အကြံပြုထားသည်အရင်')}</option><option value="price">{t('Lowest price','ဈေးနိမ့်ဆုံး')}</option><option value="rate">{t('Highest delivery','အောင်မြင်မှုအမြင့်ဆုံး')}</option><option value="stock">{t('Most stock','လက်ကျန်အများဆုံး')}</option></select></label></div>
  <div className="operatorTable">
   <div className="operatorRow operatorRowHead"><span>{t('Operator','အော်ပရေတာ')}</span><span>{t('Delivery','အောင်မြင်မှု')}</span><span>{t('Stock','လက်ကျန်')}</span><span>{t('Price','ဈေး')}</span><span/></div>
   {loading.operators&&!operators.length&&<p className="tableEmpty">{t('Loading live offers…','တိုက်ရိုက်ကမ်းလှမ်းချက်များ ရယူနေသည်…')}</p>}
   {!loading.operators&&!operators.length&&<p className="tableEmpty">{t('No in-stock operators for this selection. Try another country or service.','ဤရွေးချယ်မှုအတွက် လက်ကျန်ရှိအော်ပရေတာ မရှိပါ။ အခြားနိုင်ငံ သို့မဟုတ် ဝန်ဆောင်မှုကို စမ်းပါ။')}</p>}
   {sortedOperators.map(item=><form action={update} key={item.id} className={`operatorRow ${operator===item.id?'selected':''}`}>
    {formFields(item)}
    <button type="button" className="operatorPick" aria-pressed={operator===item.id} onClick={()=>selectOperator(item.id)}><span className="radioDot"><span/></span><span className="operatorIdentity"><strong>{isStandard?operatorLabel(item.name):item.name}</strong>{badge(item)&&<em>{badge(item)}</em>}{item.recommended&&<Star size={14} aria-label={t('Recommended','အကြံပြုထားသည်')}/>}</span></button>
    <span className="rateCell">{item.rate==null?<small>{t('No rate yet','နှုန်းမရှိသေးပါ')}</small>:<><span className="rateBar"><span className="rateFill" style={{width:`${Math.min(100,Math.max(0,Number(item.rate)||0))}%`}}/></span><strong>{rateText(item.rate)}</strong></>}</span>
    <span className="stockCell">{compact(item.stock)}</span>
    <strong className="priceCell">{compact(item.price)} <small>MMK</small></strong>
    <div className="rowActions">{canOrder?<>{member&&<Submit name="op" value="saved" className="iconButton" aria-label={t('Save listing','စာရင်းသိမ်းရန်')}><Bookmark size={15}/></Submit>}{member?<Submit name="op" value="order" className="buyButton" pending={t('Buying…','ဝယ်ယူနေသည်…')}>{t('Buy','ဝယ်ရန်')}</Submit>:<a className="buyButton" href="/portal?tab=signin">{t('Buy','ဝယ်ရန်')}</a>}</>:member?<Submit name="op" value="saved" className="iconButton" aria-label={t('Save listing','စာရင်းသိမ်းရန်')}><Bookmark size={15}/></Submit>:<a className="buyButton" href="/portal?tab=signin">{t('Sign in','ဝင်ရန်')}</a>}</div>
   </form>)}
  </div>
  <p className="marketFootnote"><Globe2 size={14}/>{t('Prices and stock can change. Checkout always uses the latest server quote for the chosen operator.','ဈေးနှုန်းနှင့် လက်ကျန် ပြောင်းလဲနိုင်ပါသည်။ ဝယ်ယူသောအခါ ရွေးထားသော အော်ပရေတာအတွက် နောက်ဆုံးဆာဗာဈေးကို အမြဲသုံးသည်။')}</p>
 </section>
 </div>
 </section>
}
