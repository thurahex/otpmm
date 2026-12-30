'use client'
import {useState} from 'react'
import {useFormStatus} from 'react-dom'
import {Copy,Check,Wallet,ArrowUpRight} from 'lucide-react'
import {update} from './actions'
import './topup.css'

const money=n=>Number(n).toLocaleString('en-US')
function Send({t}){
 const {pending}=useFormStatus()
 return <button disabled={pending} name="op" value="deposit">{pending?t('Submitting…','တင်နေသည်…'):t('Submit for review','စစ်ဆေးရန် တင်ပါ')}<ArrowUpRight size={17}/></button>
}
export default function TopUp({en,balance,options,paused,requestKey}){
 const t=(a,b)=>en?a:b
 const [version,select]=useState(''),[feedback,setFeedback]=useState(null)
 const m=options.find(x=>x.version===version)||options[0]
 const copy=async()=>{
  try{await navigator.clipboard.writeText(m.account);setFeedback({version:m.version,ok:true})}
  catch{setFeedback({version:m.version,ok:false})}
 }
 const status=feedback?.version===m?.version?feedback?.ok:undefined
 return <section className="fund">
  <div className="fundHead"><h2>{t('Top up','ငွေဖြည့်ရန်')}</h2><span><Wallet size={16}/>{money(balance)} MMK</span></div>
  {!m?<div className="fundOff">{paused?t('Top-ups are paused.','ငွေဖြည့်ခြင်း ခေတ္တရပ်ထားပါသည်။'):t('No payment methods available.','ငွေဖြည့်နည်း မရှိသေးပါ။')} <a href="/portal?tab=support">{t('Contact support','အကူအညီတောင်းရန်')}</a></div>:
  <div className="fundGrid">
   <div className="fundInfo">
    <label>{t('Payment method','ငွေပေးချေမှုနည်းလမ်း')}
     <select value={m.version} onChange={e=>{select(e.target.value);setFeedback(null)}}>
      {options.map(x=><option key={x.id} value={x.version}>{x.name}{options.filter(y=>y.name===x.name).length>1?' · '+x.account.slice(-4):''}</option>)}
     </select>
    </label>
    <div className="fundAccount">
     <small>{t('Transfer to','ငွေလွှဲရန်')}</small>
     {m.recipient&&<strong>{m.recipient}</strong>}
     <div><span>{m.account}</span><button type="button" onClick={copy} aria-label={t('Copy account number','အကောင့်နံပါတ် ကူးရန်')}>{status?<Check size={17}/>:<Copy size={17}/>}</button></div>
     <small aria-live="polite">{status===false?t('Select the number to copy it.','နံပါတ်ကို ရွေးပြီး ကူးပါ။'):status?t('Copied','ကူးပြီးပါပြီ'):m.name}</small>
    </div>
    {m.note&&<p>{m.note}</p>}
   </div>
   <form action={update}>
    <input type="hidden" name="tab" value="wallet"/><input type="hidden" name="key" value={requestKey}/><input type="hidden" name="version" value={m.version}/>
    <label>{t('Amount','ငွေပမာဏ')} · MMK
     <input type="number" name="amount" required min={m.min} max={m.max} inputMode="numeric" placeholder="0"/>
     <small>{money(m.min)} – {money(m.max)} MMK</small>
    </label>
    <label>{t('Transaction ID','ငွေလွှဲအမှတ်')}
     <input key={m.version} name="title" required minLength={5} maxLength={40} pattern={"[A-Za-z0-9_\\-]{5,40}"} autoComplete="off" placeholder={t('Reference from your receipt','ပြေစာပါ ငွေလွှဲအမှတ်')}/>
    </label>
    <Send t={t}/>
    <small>{t('Your balance updates after staff verify the transfer.','ငွေလွှဲမှုကို စစ်ဆေးပြီးမှ လက်ကျန်ငွေ တိုးလာပါမည်။')}</small>
   </form>
  </div>}
 </section>
}