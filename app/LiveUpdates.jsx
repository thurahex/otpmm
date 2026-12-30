'use client'
import {useEffect} from 'react'
import {useRouter} from 'next/navigation'

export default function LiveUpdates({staff=false,revision}){
 const router=useRouter()
 useEffect(()=>{
  if(!revision)return
  let busy=false,delay=15000,timer
  const controller=new AbortController()
  const schedule=()=>{clearTimeout(timer);timer=setTimeout(check,delay)}
  async function check(){
   if(document.hidden||busy||controller.signal.aborted)return
   busy=true
   try{
    const res=await fetch('/api/updates?scope='+(staff?'admin':'customer'),{cache:'no-store',signal:controller.signal})
    if(res.status===401||res.status===403){controller.abort();router.refresh();return}
    if(!res.ok)throw Error()
    const data=await res.json()
    if(!controller.signal.aborted&&data.revision!==revision)router.refresh()
    delay=15000
   }catch{delay=Math.min(delay*2,120000)}
   finally{busy=false;if(!controller.signal.aborted)schedule()}
  }
  schedule()
  document.addEventListener('visibilitychange',check)
  return ()=>{clearTimeout(timer);controller.abort();document.removeEventListener('visibilitychange',check)}
 },[router,staff,revision])
 return null
}
