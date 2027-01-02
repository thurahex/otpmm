'use client'
import {useState,useRef} from 'react'
import {useFormStatus} from 'react-dom'
import {Copy,Check,Wallet,ArrowUpRight} from 'lucide-react'
import {update} from './actions'
import './topup.css'

const money=n=>Number(n).toLocaleString('en-US')
function Send({t,busy}){
 const {pending}=useFormStatus()
 return <button disabled={pending||busy} name="op" value="deposit">{pending?t('Submitting…','တင်နေသည်…'):t('Submit for review','စစ်ဆေးရန် တင်ပါ')}<ArrowUpRight size={17}/></button>
}
export default function TopUp({receipts,en,balance,options,paused,requestKey}){
 const t=(a,b)=>en?a:b
 const fileInput=useRef(null),[filename,setFilename]=useState('')
 const [busy,wait]=useState(false),[problem,warn]=useState(false)
 async function prepare(e){
  const input=e.currentTarget,file=input.files[0]
  setFilename(file?.name||'');warn(false)
  if(!file)return
  if(!file.size){input.value="";setFilename("");warn(true);return}
  if(file.size<=800000)return
  wait(true)
  try{
   if(file.size>12000000)throw Error()
   const bitmap=await createImageBitmap(file)
   const canvas=document.createElement('canvas')
   const scale=Math.min(1,1800/Math.max(bitmap.width,bitmap.height))
   canvas.width=Math.round(bitmap.width*scale)
   canvas.height=Math.round(bitmap.height*scale)
   canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height)
   bitmap.close()
   const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',0.82))
   if(!blob||blob.size>800000)throw Error()
   const transfer=new DataTransfer()
   transfer.items.add(new File([blob],'receipt.webp',{type:blob.type}))
   input.files=transfer.files
  }catch{input.value='';warn(true)}
  finally{wait(false)}
 }
 const [version,select]=useState(''),[feedback,setFeedback]=useState(null)
 const m=options.find(x=>x.version===version)||options[0]
 const copy=async()=>{
  try{await navigator.clipboard.writeText(m.account);setFeedback({version:m.version,ok:true})}
  catch{setFeedback({version:m.version,ok:false})}
 }
 const status=feedback?.version===m?.version?feedback?.ok:undefined
 return <section className="fund">
  <div className="fundHead"><h2>{t('Top up','ငွေဖြည့်ရန်')}</h2><span><Wallet size={16}/>{money(balance)} MMK</span></div>
  {!receipts?<div className="fundOff">{t("Screenshot uploads are unavailable. Please wait before transferring.","ပြေစာတင်၍ မရသေးပါ။ ငွေမလွှဲပါနှင့်။")}</div>:!m?<div className="fundOff">{paused?t('Top-ups are paused.','ငွေဖြည့်ခြင်း ခေတ္တရပ်ထားပါသည်။'):t('No payment methods available.','ငွေဖြည့်နည်း မရှိသေးပါ။')} <a href="/portal?tab=support">{t('Contact support','အကူအညီတောင်းရန်')}</a></div>:
  <div className="fundGrid">
   <div className="fundInfo">
    <label>{t('Payment method','ငွေပေးချေမှုနည်းလမ်း')}
     <select value={m.version} disabled={busy} onChange={e=>{select(e.target.value);setFeedback(null);setFilename("");warn(false)}}>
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
   <form key={m.version} action={update}>
    <input type="hidden" name="tab" value="wallet"/><input type="hidden" name="key" value={requestKey}/><input type="hidden" name="version" value={m.version}/>
    <label>{t('Amount','ငွေပမာဏ')} · MMK
     <input type="number" name="amount" required min={m.min} max={m.max} inputMode="numeric" placeholder="0"/>
     <small>{money(m.min)} – {money(m.max)} MMK</small>
    </label>
    {receipts&&<label>{t('Payment screenshot (required)','ငွေလွှဲပြေစာပုံ ထည့်ရန် လိုအပ်ပါသည်')}
     <input ref={fileInput} style={{padding:7,fontSize:13}} type="file" name="image" required accept="image/png,image/jpeg,image/webp" disabled={busy} onChange={prepare}/>
     <small aria-live="polite">{busy?t('Preparing image…','ပုံပြင်ဆင်နေသည်…'):problem?t('Choose a smaller JPG, PNG or WebP screenshot.','ပိုသေးသော JPG၊ PNG သို့မဟုတ် WebP ပုံကို ရွေးပါ။'):t('Hide unrelated personal details. Large images are compressed.','မလိုအပ်သော ကိုယ်ရေးအချက်အလက်များကို ဖုံးထားပါ။')}</small>
    </label>}
    {receipts&&filename&&!busy&&<button type="button" style={{height:36,background:'var(--tint)',color:'var(--accent)'}} onClick={()=>{fileInput.current.value='';setFilename('');warn(false)}}>{t('Remove screenshot','ပြေစာဖယ်ရန်')}</button>}
    <Send t={t} busy={busy||problem||!filename}/>
    <small>{t('Your balance updates after staff verify the transfer.','ငွေလွှဲမှုကို စစ်ဆေးပြီးမှ လက်ကျန်ငွေ တိုးလာပါမည်။')}</small>
   </form>
  </div>}
 </section>
}