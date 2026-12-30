'use client'
import {useEffect} from 'react'
import {useRouter} from 'next/navigation'

export default function OrderUpdates({active,revision}){
 const router=useRouter()
 useEffect(()=>{
  if(!active)return
  let busy=false,delay=2500,timer
  const controller=new AbortController()
  const schedule=()=>{clearTimeout(timer);timer=setTimeout(check,delay)}
  async function check(){
   if(document.hidden||busy||controller.signal.aborted)return
   busy=true
   try{
    const res=await fetch('/api/orders',{cache:'no-store',signal:controller.signal})
    if(res.status===401){controller.abort();router.refresh();return}
    if(!res.ok)throw Error()
    const data=await res.json()
    delay=2500
    if(!controller.signal.aborted&&String(data.revision)!==String(revision)){router.refresh();return}
   }catch{delay=Math.min(delay*2,15000)}
   finally{busy=false;if(!controller.signal.aborted)schedule()}
  }
  schedule()
  document.addEventListener('visibilitychange',check)
  return ()=>{clearTimeout(timer);controller.abort();document.removeEventListener('visibilitychange',check)}
 },[active,revision,router])
 return null
}
