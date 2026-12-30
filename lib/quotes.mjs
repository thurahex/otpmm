import {offer,preferences} from './directory.mjs'
export function rateConfig(form){
 const currency=form.get('currency'),mode=form.get('mode'),rate=String(form.get('rate')||''),markup=String(form.get('markup')??'')
 if(!['USD','RUB'].includes(currency)||!['percent','fixed'].includes(mode)||!/^\d{1,6}(\.\d{1,4})?$/.test(rate)||Number(rate)<=0||!/^\d{1,6}(\.\d{1,2})?$/.test(markup)||mode==='fixed'&&!Number.isInteger(Number(markup)))throw Error('Invalid rate')
 return {currency,mode,rate:Number(rate),markup:Number(markup),updated:new Date().toISOString()}
}
export function flatten(body){
 const rows=[]
 for(const [country,services] of Object.entries(body||{})){
  if(!services||typeof services!=='object')continue
  for(const [platform,operators] of Object.entries(services)){
   if(!operators||typeof operators!=='object')continue
   const offers=(operators.cost!=null?[operators]:Object.values(operators)).filter(v=>v&&Number(v.count)>0&&Number.isFinite(Number(v.cost))&&Number(v.cost)>0)
   if(!offers.length)continue
   const cheapest=offers.reduce((a,b)=>Number(a.cost)<=Number(b.cost)?a:b)
   rows.push({country,platform,raw:Number(cheapest.cost),stock:Number(cheapest.count),currency:cheapest.currency?.toUpperCase?.()||null})
  }
 }
 return rows
}
export function toMmk(raw,rate){
 const value=Number(raw),price=Number(rate)
 if(!Number.isFinite(value)||value<=0||!Number.isFinite(price)||price<=0)return null
 const units=Math.round(value*1e8),scaled=Math.round(price*1e4)
 if(!Number.isSafeInteger(units)||!Number.isSafeInteger(scaled)||!units)return null
 return Number((BigInt(units)*BigInt(scaled)+999999999999n)/1000000000000n)
}
export function priceRow(row,settings){
 const cfg=preferences(settings.options),fx=cfg.fx
 if(!row||!fx||!fx.rate||row.currency&&row.currency!==fx.currency||!Number.isFinite(row.raw)||row.raw<=0)return null
 const name='5SIM · '+row.country+' · '+row.platform
 const custom=cfg.rules.find(r=>r.title.toLowerCase()===name.toLowerCase())
 const {mode,markup}=custom||fx
 const cost=toMmk(row.raw,fx.rate)
 if(cost==null)return null
 const profit=mode==='fixed'?markup:Math.round(cost*Math.round(markup*100)/10000)
 const price=cost+profit
 if(!Number.isSafeInteger(price)||price<1||price>1000000)return null
 return {cost,profit,price,currency:fx.currency,rate:fx.rate,raw:row.raw,custom:!!custom,visible:offer(name,settings).visible}
}
export function customerTitle(title){
 return title.replace(/^5SIM · /i,'Standard · ').replace(/^PingOTP · /i,'Plus · ')
}
export function internalTitle(title){
 return title.replace(/^Standard · /i,'5SIM · ').replace(/^Plus · /i,'PingOTP · ')
}
