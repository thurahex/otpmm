'use client'
import {MIN_TOP_UP} from '../../lib/payments.mjs'
import {useRef,useState} from 'react'
import {Pencil,Plus,X} from 'lucide-react'
import {update} from '../portal/actions'

export default function MethodEditor({m={},base}){
 const ref=useRef(null)
 const [min,setMin]=useState(m.min??MIN_TOP_UP)
 const close=()=>ref.current.close()
 return <>
  <button type="button" className={m.id?'payOutline':'payAdd'} aria-label={m.id?'Edit '+m.name:'Add method'} onClick={()=>ref.current.showModal()}>
   {m.id?<><Pencil size={14}/> Edit</>:<><Plus size={17}/> Add method</>}
  </button>
  <dialog ref={ref} className="payDialog" aria-label={m.id?'Edit payment method':'Add payment method'} onClose={()=>{ref.current.querySelector('form').reset();setMin(m.min??MIN_TOP_UP)}}>
   <form action={update} onSubmit={()=>ref.current.close()}>
    {base}<input type="hidden" name="method" value={m.id||''}/><input type="hidden" name="version" value={m.version||''}/>
    <div className="paySection"><h2>{m.id?'Edit':'Add'} payment method</h2><button type="button" className="payOutline" aria-label="Close" onClick={close}><X size={18}/></button></div>
    <div className="payFields">
     <small>Customers see these transfer details. Only enter public information.</small>
     <label>Wallet or bank name<input required name="name" maxLength={50} placeholder="KBZPay, WavePay or bank name" defaultValue={m.name}/></label>
     <label>Account holder<input required name="recipient" maxLength={80} defaultValue={m.recipient}/></label>
     <label>Account or phone number<input name="account" required maxLength={180} defaultValue={m.account}/></label>
     <div className="payPair">
      <label>Minimum MMK<input type="number" name="min" inputMode="numeric" min={MIN_TOP_UP} max="1000000" required defaultValue={m.min??MIN_TOP_UP} onChange={e=>setMin(Math.max(MIN_TOP_UP,Number(e.target.value)||0))}/></label>
      <label>Maximum MMK<input type="number" name="max" inputMode="numeric" min={min} max="1000000" required defaultValue={m.max??1000000}/></label>
     </div>
     <label>Instructions (optional)<textarea rows={2} name="note" maxLength={240} defaultValue={m.note}/></label>
     <label className="payEnable"><input type="checkbox" name="enabled" defaultChecked={m.enabled}/> Enable this method</label>
     {m.enabled&&<small>To remove this method, disable it and save first.</small>}
    </div>
    <div className="payButtons">
     {m.id&&!m.enabled&&<button className="danger" name="op" value="removeMethod" formNoValidate onClick={e=>{if(!window.confirm('Remove '+m.name+' from payment methods?'))e.preventDefault()}}>Remove</button>}
     <button type="button" className="payOutline" onClick={close}>Cancel</button>
     <button name="op" value="saveMethod">Save method</button>
    </div>
   </form>
  </dialog>
 </>
}
