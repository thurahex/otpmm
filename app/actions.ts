'use server'
import {cookies} from 'next/headers'
import {redirect} from 'next/navigation'
import {connect,digest} from '../lib/store.mjs'
import {uploadReceipt,configured} from '../lib/receipts.mjs'
export async function submit(form:FormData){
 if(process.env.VERCEL==='1') redirect('/catalog')
 const jar=await cookies(),data=Object.fromEntries(form),op=String(data.op)
 const tab=encodeURIComponent(String(data.tab||'home'))
 let url='/?tab='+tab
 if(op==='lang'||op==='theme'){
  const alt=op==='lang'?'en':'dark'
  jar.set(op,jar.get(op)?.value===alt?'':alt,{sameSite:'lax'})
 }else{
  const db=connect()
  try{
   const token=jar.get('sid')?.value||''
   if(op==='signin'||op==='signup'){
    const sid=db.auth(String(data.email),String(data.password),op==='signup')
    jar.set('sid',sid,{httpOnly:true,sameSite:'lax',maxAge:86400,secure:process.env.APP_URL?.startsWith('https:')})
    url='/'
   }else if(op==='receipt'){
    if(!configured())throw Error()
    await uploadReceipt(db,token,Number(data.id),data.image)
    url='/?tab=wallet&ok=1'
   }else if(op==='out'){
    db.run('DELETE FROM sessions WHERE token=?',digest(token))
    jar.delete('sid')
    url='/'
   }else{
    db.act(token,op,data)
    url='/?tab='+(op==='buy'?'orders':tab)+'&ok=1'
   }
  }catch{url+=op==='receipt'?'&uploadError=1':'&error=1'}finally{db.close()}
 }
 redirect(url)
}
