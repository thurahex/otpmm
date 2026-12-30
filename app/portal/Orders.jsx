'use client'
import {useEffect,useMemo,useState} from 'react'
import {useRouter} from 'next/navigation'
import {ChevronDown,Clock,History,Inbox,RotateCw,Search,ShoppingBag} from 'lucide-react'
import {update} from './actions'
import Submit from '../Submit'
import Copy from '../Copy'

const SERVICE_LABELS={tiktok:'TikTok',telegram:'Telegram',whatsapp:'WhatsApp',google:'Google',facebook:'Facebook',instagram:'Instagram',discord:'Discord',twitter:'Twitter / X',amazon:'Amazon',microsoft:'Microsoft',apple:'Apple',uber:'Uber',tinder:'Tinder',bumble:'Bumble',openai:'OpenAI',chatgpt:'ChatGPT',yahoo:'Yahoo',gmail:'Gmail',paypal:'PayPal',steam:'Steam',snapchat:'Snapchat',linkedin:'LinkedIn',twitch:'Twitch',spotify:'Spotify',binance:'Binance',bybit:'Bybit',okx:'OKX',yandex:'Yandex',vk:'VK',avito:'Avito',ozon:'Ozon',wildberries:'Wildberries',line:'LINE',wechat:'WeChat',signal:'Signal'}
const serviceLabel=name=>{
 const key=String(name||'').toLowerCase()
 return SERVICE_LABELS[key]||String(name||'').replace(/[_-]+/g,' ').replace(/\b\w/g,letter=>letter.toUpperCase())
}
const operatorLabel=name=>{
 const text=String(name||'')
 return /^virtual\d+$/i.test(text)?'Virtual'+text.slice(7):text?serviceLabel(text):'—'
}
const glyph=name=>{
 const text=String(name||'').toLowerCase()
 const known={tiktok:'♪',telegram:'✈',whatsapp:'W',google:'G',facebook:'f',instagram:'◎',discord:'D',twitter:'X',amazon:'a',microsoft:'M',apple:'A',steam:'S',spotify:'♪',openai:'AI',chatgpt:'AI'}
 return known[text]||String(name||'?').replace(/[^a-zA-Z0-9]/g,'').slice(0,2).toUpperCase()||'·'
}
const hue=name=>[...String(name||'')].reduce((total,char)=>total+char.charCodeAt(0),0)%360
const stamp=iso=>new Date(iso).toLocaleString('en-GB',{timeZone:'Asia/Yangon',day:'2-digit',month:'2-digit',year:'2-digit',hour:'2-digit',minute:'2-digit'})
const dateKey=iso=>{
 const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Yangon',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(iso))
 const part=type=>parts.find(item=>item.type===type)?.value||''
 return `${part('year')}-${part('month')}-${part('day')}`
}
const pageButtons=(total,current)=>{
 if(total<=7)return Array.from({length:total},(_,i)=>i+1)
 const pages=[1]
 if(current>4)pages.push('…')
 for(let n=Math.max(2,current-2);n<=Math.min(total-1,current+2);n++)pages.push(n)
 if(current<total-3)pages.push('…')
 pages.push(total)
 return pages
}

const HISTORY_TABS=[['pending','Pending','စောင့်ဆိုင်းနေသည်'],['received','Received','လက်ခံရရှိပြီး'],['finished','Finished','ပြီးဆုံးပြီး'],['timeout','Timeout','သက်တမ်းကုန်'],['canceled','Canceled','ပယ်ဖျက်ပြီး'],['banned','Banned','ပိတ်ပင်ခံရ'],['review','Review','စစ်ဆေးနေသည်'],['all','All','အားလုံး']]
const STATUS_LABELS={pending:['Pending','စောင့်ဆိုင်းနေသည်'],received:['Received','လက်ခံရရှိပြီး'],finished:['Finished','ပြီးဆုံးပြီး'],timeout:['Timeout','သက်တမ်းကုန်'],canceled:['Canceled','ပယ်ဖျက်ပြီး'],banned:['Banned','ပိတ်ပင်ခံရ'],review:['Review','စစ်ဆေးနေသည်']}

export default function Orders({en,orders}){
 const t=(a,b)=>en?a:b,router=useRouter()
 const [tab,setTab]=useState('active')
 const [activeSearch,searchActive]=useState('')
 const [historyStatus,setHistoryStatus]=useState('all')
 const [search,setSearch]=useState('')
 const [service,setService]=useState('')
 const [date,setDate]=useState('')
 const [size,setSize]=useState(10)
 const [page,setPage]=useState(1)
 const [now,setNow]=useState(0)

 useEffect(()=>{
  setNow(Date.now())
  const timer=setInterval(()=>setNow(Date.now()),1000)
  return ()=>clearInterval(timer)
 },[])
 useEffect(()=>{setPage(1)},[tab,historyStatus,search,service,date,size])

 const activeAll=useMemo(()=>orders.filter(order=>['buying','waiting','received','review'].includes(order.state)),[orders])
 const services=useMemo(()=>[...new Map(orders.map(order=>[order.service,serviceLabel(order.service)])).entries()].sort((a,b)=>a[1].localeCompare(b[1])),[orders])
 const activeFiltered=useMemo(()=>{
  const query=activeSearch.trim().toLowerCase()
  if(!query)return activeAll
  return activeAll.filter(order=>[String(order.id),order.phone||'',order.service||'',order.country||'',order.operator||'',...(order.sms||[]).map(sms=>sms.code||'')].join(' ').toLowerCase().includes(query))
 },[activeAll,activeSearch])
 const historyFiltered=useMemo(()=>{
  const query=search.trim().toLowerCase()
  return orders.filter(order=>
   (!query||[String(order.id),order.phone||'',order.service||'',order.country||'',order.operator||'',...(order.sms||[]).map(sms=>sms.code||'')].join(' ').toLowerCase().includes(query))&&
   (!service||order.service===service)&&
   (!date||dateKey(order.created)===date)&&
   (historyStatus==='all'||order.displayStatus===historyStatus)
  )
 },[orders,search,service,date,historyStatus])
 const totalPages=Math.max(1,Math.ceil(historyFiltered.length/size))
 const safePage=Math.min(page,totalPages)
 const paged=historyFiltered.slice((safePage-1)*size,safePage*size)
 const statusText=status=>{const labels=STATUS_LABELS[status];return labels?t(labels[0],labels[1]):status}
 const stateText=order=>order.state==='buying'?t('Preparing','ပြင်ဆင်နေသည်'):order.state==='waiting'?t('Waiting for SMS','SMS စောင့်နေသည်'):order.state==='received'?t('SMS received','SMS ရောက်ပြီး'):t('Under review','စစ်ဆေးနေသည်')
 const minutesLeft=expires=>{
  if(!now||!expires)return null
  const diff=new Date(expires).getTime()-now
  return diff<=0?0:Math.ceil(diff/60000)
 }

 return <section className="ordersHub">
 <div className="ordersTabs" role="tablist" aria-label={t('Orders','အော်ဒါ')}>
  <button type="button" role="tab" aria-selected={tab==='active'} onClick={()=>setTab('active')}>{t('Active orders','လက်ရှိအော်ဒါများ')}<small>{activeAll.length}</small></button>
  <button type="button" role="tab" aria-selected={tab==='history'} onClick={()=>setTab('history')}>{t('Order History','အော်ဒါမှတ်တမ်း')}<small>{orders.length}</small></button>
 </div>

 {tab==='active'&&<>
  <div className="ordersToolbar activeToolbar"><label className="ordersSearch"><Search size={16}/><input type="search" value={activeSearch} onChange={event=>searchActive(event.target.value)} placeholder={t('Search by number or order ID','နံပါတ် သို့မဟုတ် အော်ဒါအမှတ်ဖြင့် ရှာရန်')}/></label><button type="button" className="ordersRefresh" aria-label={t('Refresh active orders','လက်ရှိအော်ဒါများ ပြန်လန်းရန်')} onClick={()=>router.refresh()}><RotateCw size={17}/></button><span className="livePill"><span className="liveDot"/>{t('Live updates','တိုက်ရိုက်အပ်ဒိတ်')}</span><a className="ordersHelpLink" href="/portal?tab=support">{t('Need help?','အကူအညီလိုပါသလား?')}</a></div>
  {!activeFiltered.length&&<div className="ordersEmpty"><span><Inbox size={26}/></span><strong>{activeSearch?t('No matching active orders','ကိုက်ညီသော လက်ရှိအော်ဒါ မရှိပါ'):t('No active orders','လက်ရှိအော်ဒါ မရှိသေးပါ')}</strong><p>{t('When you buy a number, it appears here with its SMS code and timer.','နံပါတ်ဝယ်သောအခါ နံပါတ်၊ SMS ကုဒ်နှင့် အချိန်တို့ကို ဤနေရာတွင် ပြသပါမည်။')}</p>{orders.length>0&&<button type="button" className="emptyAction" onClick={()=>setTab('history')}><History size={15}/>{t('Open order history','အော်ဒါမှတ်တမ်း ကြည့်ရန်')}</button>}<a className="emptyAction primaryAction" href="/portal"><ShoppingBag size={15}/>{t('Browse numbers','နံပါတ်များ ကြည့်ရန်')}</a></div>}
  <div className="activeOrders">{activeFiltered.map(order=>{
   const sms=Array.isArray(order.sms)?order.sms:[]
   const latestCode=[...sms].reverse().find(message=>message.code)?.code||''
   const left=minutesLeft(order.expires)
   const hasPhone=Boolean(order.phone)
   const isReceived=order.state==='received'
   const isWaiting=order.state==='waiting'
   return <article key={order.id} className="activeCard" data-state={order.state}>
    <div className="activeHead"><div><span className="activeId">#{order.id}</span><em className="orderBadge" data-status={order.state==='buying'?'pending':order.state}>{stateText(order)}</em></div><div className="activeWhen"><small>{stamp(order.created)} MMT</small>{left!=null&&<span className={`orderTimer ${left===0?'expired':''}`}><Clock size={14}/>{left===0?t('Expired','သက်တမ်းကုန်ပြီ'):left+' '+t('min','မိနစ်')}</span>}</div></div>
    <div className="activeTop"><div className="activeService"><span className="svcGlyph" style={{'--svc-h':hue(order.service)}}>{glyph(order.service)}</span><div><strong>{serviceLabel(order.service)}</strong><small>{order.country} · {operatorLabel(order.operator)}</small></div></div><div className="activeTopRight"><span className="activePrice">{Number(order.amount).toLocaleString('en-US')} MMK</span>{isReceived&&<form action={update} className="orderActionForm"><input type="hidden" name="tab" value="orders"/><input type="hidden" name="id" value={order.id}/><Submit name="op" value="finish" className="completeButton" pending={t('Finishing…','ပြီးဆုံးနေသည်…')}>{t('Complete order','အော်ဒါ ပြီးဆုံးရန်')}</Submit></form>}</div></div>
    {hasPhone&&<div className={`activeNumberGrid ${latestCode?'':'one'}`}>
     <div className="numberField"><small>{t('Number','နံပါတ်')}</small><div className="numberStrip"><span className="phoneValue">{order.phone}</span><Copy text={order.phone} label={t('Copy number','နံပါတ်ကူးရန်')}/></div></div>
     {latestCode&&<div className="numberField"><small>{t('Received SMS','ရရှိသော SMS')}</small><div className="numberStrip smsStrip"><code>{latestCode}</code><Copy text={latestCode} label={t('Copy code','ကုဒ်ကူးရန်')}/></div></div>}
    </div>}
    {isWaiting&&<div className="waitingStrip"><span className="waitingDot"/>{t('Waiting for SMS. Keep this page open; the code appears here automatically.','SMS စောင့်နေသည်။ စာမျက်နှာကို ဖွင့်ထားပါ။ ကုဒ်ကို ဤနေရာတွင် အလိုအလျောက် ပြသပါမည်။')}</div>}
    {order.state==='buying'&&<div className="waitingStrip"><span className="waitingDot"/>{t('Preparing your number with the supplier…','ပံ့ပိုးသူထံမှ နံပါတ်ကို ပြင်ဆင်နေသည်…')}</div>}
    {order.state==='review'&&<div className="reviewStrip"><History size={16}/><span>{t('Support is checking this order with the supplier. Funds are held safely; no action is needed right now.','ဤအော်ဒါကို ပံ့ပိုးသူနှင့် စစ်ဆေးနေသည်။ ငွေကို လုံခြုံစွာ ထိန်းထားပြီး ယခု ဘာမှလုပ်ရန် မလိုပါ။')}</span></div>}
    {sms.length>0&&<div className="smsBubbles">{sms.map((message,index)=><div className="smsBubble" key={index}><small>{message.sender||'SMS'}{message.date?' · '+stamp(message.date)+' MMT':''}</small><p>{message.text||t('SMS received','SMS ရောက်ပြီး')}</p></div>)}</div>}
    {isWaiting&&<details className="smsHelp"><summary>{t("Can't receive SMS?",'SMS မရောက်ပါသလား?')}<ChevronDown size={16}/></summary><div className="smsHelpBody"><p>{t('If no SMS arrives, you can request cancellation. A wallet refund requires confirmation that the order ended without an SMS.','SMS မရောက်ပါက ပယ်ဖျက်ရန် တောင်းဆိုနိုင်ပါသည်။ SMS မရဘဲ အော်ဒါပယ်ဖျက်ပြီးကြောင်း သို့မဟုတ် သက်တမ်းကုန်ကြောင်း အတည်ပြုပြီးမှ ပိုက်ဆံအိတ်သို့ ငွေပြန်အမ်းပါမည်။')}</p><form action={update} className="orderActionForm"><input type="hidden" name="tab" value="orders"/><input type="hidden" name="id" value={order.id}/><Submit name="op" value="cancel" className="refundButton" pending={t('Canceling…','ပယ်ဖျက်နေသည်…')}>{t('Request cancellation','ပယ်ဖျက်ရန် တောင်းဆိုမည်')}</Submit></form></div></details>}
    {isReceived&&<details className="smsHelp"><summary>{t('Need help with this order?','ဤအော်ဒါအတွက် အကူအညီလိုပါသလား?')}<ChevronDown size={16}/></summary><div className="smsHelpBody"><p>{t('Your SMS is shown above. Copy the code, use it in the app, then press Complete order.','သင့် SMS ကို အပေါ်တွင် ပြထားသည်။ ကုဒ်ကို ကူးယူပြီး အက်ပ်တွင် အသုံးပြုကာ Complete order ကို နှိပ်ပါ။')}</p><a href="/portal?tab=support">{t('Contact support','အကူအညီတောင်းရန်')} ↗</a></div></details>}
   </article>
  })}</div>
 </>}

 {tab==='history'&&<>
  <div className="ordersNotice"><History size={17}/><span>{t('Order history keeps your numbers and SMS records. Use the status tabs, service, date and number search to find an order.','အော်ဒါမှတ်တမ်းတွင် နံပါတ်နှင့် SMS မှတ်တမ်းများ သိမ်းထားသည်။ အော်ဒါရှာရန် အခြေအနေ၊ ဝန်ဆောင်မှု၊ ရက်စွဲနှင့် နံပါတ်ဖြင့် ရှာပါ။')}</span></div>
  <div className="ordersToolbar">
   <label className="ordersSearch"><Search size={16}/><input type="search" value={search} onChange={event=>setSearch(event.target.value)} placeholder={t('Search by number or order ID','နံပါတ် သို့မဟုတ် အော်ဒါအမှတ်ဖြင့် ရှာရန်')}/></label>
   <button type="button" className="ordersRefresh" aria-label={t('Refresh order history','အော်ဒါမှတ်တမ်း ပြန်လန်းရန်')} onClick={()=>router.refresh()}><RotateCw size={17}/></button>
   <select aria-label={t('Service','ဝန်ဆောင်မှု')} value={service} onChange={event=>setService(event.target.value)}><option value="">{t('All services','ဝန်ဆောင်မှုအားလုံး')}</option>{services.map(([id,label])=><option key={id} value={id}>{label}</option>)}</select>
   <label className="dateFilter"><small>{t('Date','ရက်စွဲ')}</small><input type="date" value={date} onChange={event=>setDate(event.target.value)} aria-label={t('Date','ရက်စွဲ')}/></label>
   <label className="sizeFilter"><small>{t('Page size','စာမျက်နှာအရွယ်')}</small><select value={size} onChange={event=>setSize(Number(event.target.value))} aria-label={t('Page size','စာမျက်နှာအရွယ်')}><option value={10}>10</option><option value={20}>20</option><option value={50}>50</option></select></label>
  </div>
  <div className="orderStatusTabs" role="tablist" aria-label={t('Order status','အော်ဒါအခြေအနေ')}>{HISTORY_TABS.map(([id,label,mm])=><button type="button" role="tab" key={id} aria-selected={historyStatus===id} onClick={()=>setHistoryStatus(id)}>{t(label,mm)}</button>)}</div>
  <div className="historyMeta"><span>{t('Latest 500 orders are loaded.','နောက်ဆုံးအော်ဒါ ၅၀၀ အထိ ဖတ်ထားသည်။')}</span><span>{historyFiltered.length.toLocaleString('en-US')} {t('results','ရလဒ်')}</span></div>
  <div className="ordersTableWrap">
   <div className="historyRow historyHead"><span>ID</span><span>{t('Date','ရက်စွဲ')}</span><span>{t('Service','ဝန်ဆောင်မှု')}</span><span>{t('Country','နိုင်ငံ')}</span><span>{t('Price / Operator','ဈေး / အော်ပရေတာ')}</span><span>{t('Number / SMS','နံပါတ် / SMS')}</span><span>{t('Status','အခြေအနေ')}</span></div>
   {!paged.length&&<div className="historyEmpty"><strong>{t('No orders match these filters','ဤစစ်ထုတ်မှုနှင့် ကိုက်ညီသော အော်ဒါ မရှိပါ')}</strong><span>{t('Try another status, service or date.','အခြားအခြေအနေ၊ ဝန်ဆောင်မှု သို့မဟုတ် ရက်စွဲကို စမ်းပါ။')}</span></div>}
   {paged.map(order=>{
    const sms=Array.isArray(order.sms)?order.sms:[]
    const latestCode=[...sms].reverse().find(message=>message.code)?.code||''
    const code=order.iso||String(order.country||'').slice(0,2).toUpperCase()
    return <div className="historyRow" key={order.id}>
     <strong className="historyId">#{order.id}</strong>
     <span className="historyDate">{stamp(order.created)}<small>MMT</small></span>
     <span className="historyService"><span className="svcGlyph" style={{'--svc-h':hue(order.service)}}>{glyph(order.service)}</span><span>{serviceLabel(order.service)}</span></span>
     <span className="historyCountry"><span className="flag">{code||'··'}</span>{order.country}</span>
     <span className="historyPrice"><strong>{Number(order.amount).toLocaleString('en-US')} MMK</strong><small>{operatorLabel(order.operator)}</small></span>
     <span className="historyNumber">{order.phone?<strong>{order.phone}</strong>:<small>—</small>}{latestCode&&<small>SMS · <strong>{latestCode}</strong></small>}</span>
     <span><em className="orderBadge" data-status={order.displayStatus}>{statusText(order.displayStatus)}</em></span>
    </div>
   })}
  </div>
  {historyFiltered.length>0&&<div className="ordersPager"><small>{t('Showing','ပြသနေသည်')} {(safePage-1)*size+1}–{Math.min(safePage*size,historyFiltered.length)} {t('of',' / ')} {historyFiltered.length}</small><div><button type="button" disabled={safePage<=1} onClick={()=>setPage(safePage-1)}>←</button>{pageButtons(totalPages,safePage).map((number,index)=>number==='…'?<span key={'dots'+index}>…</span>:<button type="button" key={number} aria-current={number===safePage?'page':undefined} className={number===safePage?'active':''} onClick={()=>setPage(number)}>{number}</button>)}<button type="button" disabled={safePage>=totalPages} onClick={()=>setPage(safePage+1)}>→</button></div></div>}
 </>}
 </section>
}
