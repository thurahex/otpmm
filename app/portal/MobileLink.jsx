'use client'
import {useState} from 'react'
export default function MobileLink({en}){
 const [message,set]=useState(''),[busy,lock]=useState(false)
 async function send(op){
  lock(true);set('')
  try{
   const res=await fetch('/api/mobile',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({op})})
   if(!res.ok)throw Error()
   const data=await res.json()
   set(data.code||(en?'Disconnected':'ဖြုတ်ပြီးပါပြီ'))
  }catch{set(en?'Please try again':'ထပ်စမ်းပါ')}finally{lock(false)}
 }
 return <article><h3>OTPMM Android</h3>
 <p>{en?'Only enter this private code in your own app. It expires in 5 minutes. Pairing replaces the previous phone.':'ကုဒ်ကို မိမိဖုန်းရှိ အက်ပ်တွင်သာ ထည့်ပါ။ ၅ မိနစ်အတွင်း အသုံးပြုပါ။ ဖုန်းဟောင်း၏ ချိတ်ဆက်မှု ပျက်သွားပါမည်။'}</p>
 <div className="actions"><button disabled={busy} onClick={()=>send('issue')}>{en?'Get pairing code':'ကုဒ်ရယူရန်'}</button>
 <button disabled={busy} onClick={()=>send('revoke')}>{en?'Disconnect phone':'ဖုန်းဖြုတ်ရန်'}</button></div>
 <output aria-live="polite" style={{userSelect:'all'}}>{message}</output></article>
}
