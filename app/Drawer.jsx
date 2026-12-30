'use client'
import {useEffect,useRef,useState} from 'react'
import {Menu,X} from 'lucide-react'
import './drawer.css'

export default function Drawer({children,label='Menu',closeLabel='Close menu'}){
 const dialog=useRef(null)
 const [open,setOpen]=useState(false)
 useEffect(()=>{
  if(!open)return
  const wide=matchMedia('(min-width:721px)')
  const close=()=>dialog.current?.close()
  wide.addEventListener('change',close)
  window.addEventListener('pagehide',close)
  return ()=>{
   wide.removeEventListener('change',close)
   window.removeEventListener('pagehide',close)
  }
 },[open])
 return <>
  <button type="button" className="menuToggle" aria-label={label} aria-expanded={open} aria-haspopup="dialog" onClick={()=>{const pos=dialog.current.previousElementSibling.getBoundingClientRect();dialog.current.style.setProperty("--menu-left",pos.left+"px");dialog.current.style.setProperty("--menu-top",pos.top+"px");dialog.current.showModal();setOpen(true)}}><Menu size={21}/></button>
  <dialog className="mobileDrawer" ref={dialog} aria-label={label} onClose={()=>setOpen(false)} onClick={e=>{
   if(e.target.closest('a')||e.clientX>e.currentTarget.getBoundingClientRect().right)e.currentTarget.close()
  }}>
   <div><button type="button" aria-label={closeLabel} onClick={()=>dialog.current.close()}><X size={21}/></button><strong>{label}</strong></div>
   {children}
  </dialog>
 </>
}
