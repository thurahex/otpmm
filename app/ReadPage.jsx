'use client'
import {useEffect,useState} from 'react'
import {useRouter} from 'next/navigation'
import {readPage} from './portal/actions'

export default function ReadPage({staff,ids}){
 const router=useRouter(),key=ids.join(',')
 const [failed,setFailed]=useState(false)
 useEffect(()=>{
  if(!key)return
  let active=true,started=false
  function mark(){
   if(started||document.hidden)return
   started=true
   readPage(staff,key.split(',')).then(()=>{if(active)router.refresh()}).catch(()=>{if(active)setFailed(true)})
  }
  document.addEventListener('visibilitychange',mark)
  const timer=setTimeout(mark,250)
  return ()=>{active=false;clearTimeout(timer);document.removeEventListener('visibilitychange',mark)}
 },[staff,key,router])
 return failed?<p role="alert">Could not update unread count. Refresh to retry.</p>:null
}
