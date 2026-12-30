export const defaults={brand:'otpmm',country:'Thailand',buy:true,orders:true,deposits:true,signup:true,five:true,ping:true,manual:true,hidden:[],rules:[],usdtRate:0}
export function preferences(data){
 const cfg={...defaults,...data}
 return {...cfg,orders:cfg.buy!==false}
}
export function calculate(cost,markup,mode){
 if(!/^\d{1,7}$/.test(String(cost))||!/^\d{1,7}(\.\d{1,2})?$/.test(String(markup))||!['fixed','percent'].includes(mode))return null
 cost=Number(cost);markup=Number(markup)
 if(mode==='fixed'&&!Number.isInteger(markup))return null
 const profit=mode==='fixed'?markup:Math.round(cost*Math.round(markup*100)/10000)
 const price=cost+profit
 return price>=1&&price<=1000000?{cost,markup,mode,profit,price}:null
}
export function publicSettings(settings){
 const cfg=preferences(settings.options)
 const {country,buy,orders,five,ping,manual,hidden}=cfg
 const safe={country,buy,orders,five,ping,manual,hidden}
 return {price:settings.price,options:{...safe,rules:cfg.rules.filter(r=>!r.title.startsWith('5SIM · ')).map(({title,price,enabled})=>({title:title.replace(/^PingOTP · /,'Plus · '),price,enabled}))}}
}
export function offer(title,settings){
 const [source,area,name,...rest]=title.split(' · ')
 const cfg=preferences(settings.options)
 const rule=cfg.rules.find(x=>x.title.toLowerCase()===title.toLowerCase())
 const country=source==='PingOTP'?name:area
 const platform=source==='PingOTP'?area:name
 const enabled=!!(source==='5SIM'?cfg.five:source==='PingOTP'?cfg.ping:source==='Manual'&&cfg.manual&&rule)
 const hidden=cfg.hidden.some(x=>[country,platform].some(v=>v?.toLowerCase()===x.toLowerCase()))
 return {country,platform,visible:!!(enabled&&country&&platform&&!rest.length&&!hidden&&!cfg.edits?.[title.toLowerCase()]?.hidden&&rule?.enabled!==false),price:rule?.price??settings.price}
}
export function settingChange(form,previous){
 const cfg=preferences(previous)
 const field=k=>String(form.get(k)||'').trim()
 const op=field('op')
 if(op==='preferences'){
  const brand=field('brand'),country=field('country')
  if(!brand||brand.length>32||country.length>64)throw Error()
  const payment=cfg.payment||''
  if(payment.length>180)throw Error()
  const usdtText=field('usdtRate')
  if(usdtText&&(!/^\d{1,7}(\.\d{1,4})?$/.test(usdtText)||Number(usdtText)>1000000))throw Error('Invalid USDT rate')
  const next={...cfg,brand,country,payment,...Object.fromEntries(['buy','deposits','signup','five','ping','manual'].map(k=>[k,form.has(k)])),hidden:field('hidden').split(/[\n,]/).map(s=>s.trim()).filter(Boolean).slice(0,300)}
  return {...next,orders:next.buy,usdtRate:usdtText?Number(usdtText):0}
 }
 if(op==='rule'){
  const source=field('source'),country=field('country'),platform=field('platform')
  const pricing=calculate(field('cost'),field('markup'),field('mode'))
  const price=pricing?.price
  if(!['5SIM','PingOTP','Manual'].includes(source)||[country,platform].some(v=>!v||v.includes('·')||v.length>80)||!Number.isInteger(price)||price<1||price>1000000)throw Error()
  const title=[source,...(source==='PingOTP'?[platform,country]:[country,platform])].join(' · ')
  const rule={title,...pricing,enabled:form.has('enabled')}
  const original=field('original')
  if(cfg.rules.some(r=>r.title!==original&&r.title.toLowerCase()===title.toLowerCase()))throw Error()
  const rules=[rule,...cfg.rules.filter(r=>r.title!==original)]
  if(rules.length>500)throw Error()
  return {...cfg,rules}
 }
 if(op==='deleteRule')return {...cfg,rules:cfg.rules.filter(r=>r.title!==field('title'))}
 throw Error()
}
