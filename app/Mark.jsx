'use client'
import {useState} from 'react'
import {brand} from '../lib/marks.mjs'
export default function Mark({name,iso,fallback}){
 const [failed,setFailed]=useState('')
 const code=String(iso||'').toLowerCase()
 const id=iso?(/^[a-z]{2}$/.test(code)?'flag-'+code:null):brand(name)
 if(!id||failed===id)return fallback||<span className="initialMark">{String(name).slice(0,2).toUpperCase()}</span>
 return <img alt="" loading="lazy" decoding="async" width={iso?24:20} height={iso?17:20} style={{objectFit:'contain',verticalAlign:'middle',borderRadius:3}} src={'/api/mark?id='+id} onError={()=>setFailed(id)}/>
}
