import {catalog} from '../catalog/api/catalog.mjs'
import {flatten,priceRow} from './quotes.mjs'
let cache,loading
async function refresh(){
 const [countries,response]=await Promise.all([catalog('5sim'),fetch('https://5sim.net/v1/guest/prices',{headers:{Accept:'application/json'},cache:'no-store',signal:AbortSignal.timeout(18000)})])
 if(!response.ok)throw Error('Price feed unavailable')
 const names=new Map(countries.items.map(x=>[x.id,x.name]))
 const rows=flatten(await response.json()).map(r=>({...r,code:r.country,country:names.get(r.country)||r.country}))
 if(!rows.length)throw Error('Empty supplier response')
 return {rows,at:Date.now()}
}
export async function feed(){
 if(cache&&Date.now()-cache.at<90000)return cache
 if(!loading)loading=refresh().then(x=>cache=x).finally(()=>{loading=null})
 return loading
}
export async function snapshot(title,settings){
 if(!title.startsWith('5SIM · ')){
  const rule=settings.options.rules?.find(x=>x.title===title)
  return {price:rule?.price??settings.price,cost:rule?.cost??null}
 }
 const {rows,at}=await feed()
 const [,country,platform]=title.split(' · ')
 const row=rows.find(x=>x.country===country&&x.platform===platform)
 const quote=priceRow(row,settings)
 if(!quote?.visible)throw Error('Unavailable')
 return {...quote,at,code:row.code,operator:row.operator}
}
