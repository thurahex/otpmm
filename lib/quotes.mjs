import {revised} from './adjust.mjs'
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
   const entries=operators.cost!=null?[['any',operators]]:Object.entries(operators)
   const offers=entries.map(([operator,v])=>({
    operator,
    cost:Number(v?.cost),
    count:Number(v?.count),
    rate:Number.isFinite(Number(v?.rate))?Number(v.rate):null,
    currency:v?.currency?.toUpperCase?.()||null
   })).filter(v=>v.count>0&&Number.isFinite(v.cost)&&v.cost>0)
   const chosen=chooseOperator(offers)
   if(!chosen)continue
   rows.push({
    country,platform,operator:chosen.operator,raw:chosen.cost,stock:chosen.count,currency:chosen.currency,rate:chosen.rate,
    offers:offers.map(v=>({operator:v.operator,raw:v.cost,stock:v.count,currency:v.currency,rate:v.rate}))
   })
  }
 }
 return rows
}
export function chooseOperator(offers,minDelivery=30){
 const valid=offers.filter(v=>Number(v.count)>0&&Number.isFinite(v.cost)&&v.cost>0)
 if(!valid.length)return null
 const cheapest=list=>list.reduce((a,b)=>b.cost<a.cost||(b.cost===a.cost&&(b.rate??-1)>(a.rate??-1))?b:a)
 const rated=valid.filter(v=>Number.isFinite(v.rate)&&v.rate>=0)
 const reliable=rated.filter(v=>v.rate>=minDelivery)
 const stocked=reliable.filter(v=>v.count>=10)
 if(stocked.length)return cheapest(stocked)
 if(reliable.length)return cheapest(reliable)
 if(rated.length)return [...rated].sort((a,b)=>b.rate-a.rate||a.cost-b.cost)[0]
 return cheapest(valid)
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
 const base=cost+profit,price=revised(base,cost,cfg.edits?.[name.toLowerCase()])
 if(!Number.isSafeInteger(price)||price<1||price>1000000)return null
 return {cost,profit:price-cost,base,price,currency:fx.currency,rate:fx.rate,raw:row.raw,custom:!!custom,visible:offer(name,settings).visible}
}
export function customerTitle(title){
 return title.replace(/^5SIM · /i,'Standard · ').replace(/^PingOTP · /i,'Plus · ')
}
export function internalTitle(title){
 return title.replace(/^Standard · /i,'5SIM · ').replace(/^Plus · /i,'PingOTP · ')
}
