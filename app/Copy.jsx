'use client'
import {useState} from 'react'
import {Check,Copy as CopyIcon} from 'lucide-react'

export default function Copy({text,label='Copy'}){
 const [copied,setCopied]=useState(false)
 async function copy(){
  try{await navigator.clipboard.writeText(text)}
  catch{
   const area=document.createElement('textarea')
   area.value=text;area.style.position='fixed';area.style.opacity='0'
   document.body.appendChild(area);area.select();document.execCommand('copy');area.remove()
  }
  setCopied(true)
  setTimeout(()=>setCopied(false),1600)
 }
 return <button type="button" className="copy" onClick={copy} aria-label={copied?'Copied':label} title={label}>{copied?<Check size={15}/>:<CopyIcon size={15}/>}</button>
}
