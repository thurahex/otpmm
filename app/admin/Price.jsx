'use client'
import {useState} from 'react'
import {calculate} from '../../lib/directory.mjs'
export default function Price({rule,price}){
 const [cost,setCost]=useState(rule?.cost??price),[markup,setMarkup]=useState(rule?.markup??0),[mode,setMode]=useState(rule?.mode||'fixed')
 const result=calculate(cost,markup,mode)
 return <>
 <label>Original cost · MMK (manual estimate)<input name="cost" required type="number" min="0" max="1000000" value={cost} onChange={e=>setCost(e.target.value)}/></label>
 <div className="pair"><label>Profit type<select name="mode" value={mode} onChange={e=>setMode(e.target.value)}><option value="fixed">Fixed amount</option><option value="percent">Markup %</option></select></label>
 <label>{mode==='percent'?'Markup (%)':'Profit'}<input type="number" name="markup" required min="0" step={mode==='percent'?'0.01':'1'} value={markup} onChange={e=>setMarkup(e.target.value)}/></label></div>
 <output aria-live="polite">{result?<><small>Cost {result.cost.toLocaleString()} + profit {result.profit.toLocaleString()} MMK</small><strong>Selling price · {result.price.toLocaleString()} MMK</strong></>:'Enter a valid selling price between 1 and 1,000,000.'}</output></>
}
