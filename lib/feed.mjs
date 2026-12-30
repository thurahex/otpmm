import {catalog} from '../catalog/api/catalog.mjs'
import {flatten,priceRow} from './quotes.mjs'
let cache,loading
async function refresh(){
 const [countries,response]=await Promise.all([catalog('5sim'),fetch('https://5sim.net/v1/guest/prices',{headers:{Accept:'application/json'},cache:'no-store',signal:AbortSignal.timeout(18000)})])
 if(!response.ok)throw Error('Price feed unavailable')
 const names=new Map(countries.items.map(x=>[x.id,x]))
 const rows=flatten(await response.json()).map(r=>{
  const meta=names.get(r.country)
  return {...r,code:r.country,country:meta?.name||r.country,iso:meta?.iso||null}
 })
 if(!rows.length)throw Error('Empty supplier response')
 return {rows,at:Date.now()}
}
export async function feed(){
 if(cache&&Date.now()-cache.at<90000)return cache
 if(!loading)loading=refresh().then(x=>cache=x).finally(()=>{loading=null})
 return loading
}
export async function snapshot(title,settings,operator=''){
 if(!title.startsWith('5SIM · ')){
  const rule=settings.options.rules?.find(x=>x.title===title)
  return {price:rule?.price??settings.price,cost:rule?.cost??null}
 }
 const {rows,at}=await feed()
 const [,country,platform]=title.split(' · ')
 const row=rows.find(x=>x.country===country&&x.platform===platform)
 if(!row)throw Error('Unavailable')
 let offer=row,selected=row.operator
 if(operator){
  const chosen=row.offers?.find(x=>x.operator===operator)
  if(!chosen)throw Error('Unavailable')
  offer={...row,...chosen};selected=operator
 }
 const quote=priceRow(offer,settings)
 if(!quote?.visible)throw Error('Unavailable')
 return {...quote,at,code:row.code,operator:selected,iso:row.iso}
}
