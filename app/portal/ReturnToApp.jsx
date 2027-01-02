'use client'
import {useState} from 'react'

export default function ReturnToApp({en,email}){
 const [link,setLink]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(false)
 async function finish(){
  setBusy(true)
  try{
   const res=await fetch('/api/mobile',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({op:'finish'})})
   if(!res.ok)throw Error()
   const {code,challenge}=await res.json()
   const url='com.otpmm.app://login?'+new URLSearchParams({code,challenge})
   setLink(url)
   window.location.assign(url)
  }catch{setError(true)}finally{setBusy(false)}
 }
 return <div style={{position:'fixed',inset:0,zIndex:9999,display:'grid',placeItems:'center',background:'#0b192dc9',padding:20}}>
  <section role="dialog" aria-modal="true" style={{maxWidth:400,padding:24,background:'var(--card)',borderRadius:18}}>
   <h2>OTPMM Android</h2><strong>{email}</strong>
   <p>{en?'Continue on this phone? This replaces the previous phone linked to your account.':'ဤဖုန်းဖြင့် ဆက်သုံးမည်လား။ ယခင်ဖုန်း ချိတ်ဆက်မှုကို အစားထိုးပါမည်။'}</p>
   {error?<p>{en?'Start sign-in again from the app.':'အက်ပ်မှ ပြန်ဝင်ပါ။'}</p>:link?<a href={link}>{en?'Open OTPMM':'အက်ပ်ဖွင့်ရန်'}</a>:<button disabled={busy} onClick={finish}>{en?'Continue in OTPMM':'အက်ပ်တွင် ဆက်သုံးရန်'}</button>}
   <p><button onClick={async()=>{await fetch('/api/mobile',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({op:'dismiss'})});location.reload()}}>{en?'Stay on website':'ဝဘ်ဆိုက်တွင် ဆက်သုံးရန်'}</button></p>
  </section>
 </div>
}
