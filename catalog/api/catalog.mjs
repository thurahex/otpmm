export async function catalog(provider,id='',request=fetch,key=process.env.PING_API_KEY){
 if(!/^[a-zA-Z0-9_.:-]{0,96}$/.test(id)) throw Error('Invalid selection')
 const ping=provider==='pingotp'
 if(!ping&&provider!=='5sim') throw Error('Invalid provider')
 if(ping&&!key)return {status:'setup',items:[]}
 const url=ping?'https://pingotp.com/api/v1/catalog/'+(id?'countries?serviceId='+encodeURIComponent(id):'services'):
 'https://5sim.net/v1/guest/'+(id?'products/'+encodeURIComponent(id)+'/any':'countries')
 const res=await request(url,{redirect:'error',signal:AbortSignal.timeout(8000),headers:{Accept:'application/json',...(ping?{Authorization:'Bearer '+key}:{})}})
 if(!res.ok)throw Error('Unavailable')
 const body=await res.json()
 let items
 if(ping){
  const data=body.ok&&body.data
  const rows=Array.isArray(data)?data:data?.[id?'countries':'services']
  if(!Array.isArray(rows))throw Error('Invalid response')
  items=rows.filter(x=>x?.id!=null).map(x=>({id:String(x.id),name:String(x.name||x.title||x.id),stock:x.stock_count??null}))
 }else{
  if(!body||typeof body!=='object'||Array.isArray(body))throw Error('Invalid response')
  items=Object.entries(body).filter(([,v])=>v&&typeof v==='object'&&(!id||v.Category==='activation'||v.category==='activation'||v.Category==null)).map(([code,v])=>{
   const iso=!id&&v.iso&&typeof v.iso==='object'?Object.keys(v.iso).find(x=>/^[a-z]{2}$/i.test(x))?.toUpperCase()||null:null
   return {id:code,name:id?code:v.text_en||v.english||code,stock:v.Qty??v.qty??null,iso}
  })
 }
 return {status:'ok',items:items.map(x=>({...x,stock:Number.isInteger(x.stock)?x.stock:null})).sort((a,b)=>a.name.localeCompare(b.name))}
}
export default async function handler(req,res){
 if(req.method!=='GET')return res.status(405).end()
  const {id=''}=req.query
  const scope=typeof req.query.scope==='string'?req.query.scope:''
  const product=typeof req.query.product==='string'?req.query.product:''
 const provider=({standard:'5sim',plus:'pingotp'})[req.query.provider]||req.query.provider
 if(!['5sim','pingotp'].includes(provider)||typeof id!=='string'||!/^[\w.:-]{0,96}$/.test(id)||['.','..'].includes(id))return res.status(400).json({status:'invalid'})
 try{
  const {database}=await import('../../lib/cloud.mjs')
  const sql=await database()
  const [settings]=await sql`SELECT price,options FROM otpmm.settings WHERE id=1`
  res.setHeader('Cache-Control','private, no-store')
  if(settings.options?.paused)return res.status(503).json({status:'paused',items:[]})
  let result
  if(provider==='5sim'&&(scope||id)){
   const {feed}=await import('../../lib/feed.mjs')
   const {priceRow}=await import('../../lib/quotes.mjs')
   const {offer}=await import('../../lib/directory.mjs')
   const {rows}=await feed()
   const visible=r=>offer('5SIM · '+r.country+' · '+r.platform,settings).visible
   if(scope==='services'){
    const map=new Map()
    for(const r of rows){
     if(!visible(r))continue
     const item=map.get(r.platform)||{id:r.platform,name:r.platform,countries:0,stock:0}
     item.countries++;item.stock+=r.stock;map.set(r.platform,item)
    }
    const items=[...map.values()].sort((a,b)=>a.name.localeCompare(b.name))
    return res.status(200).json({status:'ok',items})
   }
   if(scope==='countries'&&(!/^[\w.:-]{1,96}$/.test(product)||['.','..'].includes(product)))return res.status(400).json({status:'invalid',items:[]})
   if(scope==='countries'){
    const items=rows.filter(r=>r.platform===product&&visible(r)).map(r=>{
     const quote=priceRow(r,settings)
     return quote?{id:r.code,name:r.country,iso:r.iso||null,stock:r.stock,rate:r.rate,operator:r.operator,price:quote.price,operators:r.offers?.length||1}:null
    }).filter(Boolean).sort((a,b)=>b.stock-a.stock||a.name.localeCompare(b.name))
    return res.status(200).json({status:'ok',items})
   }
   if(scope==='operators'&&(!id||!/^[\w.:-]{1,96}$/.test(product)||['.','..'].includes(product)))return res.status(400).json({status:'invalid',items:[]})
   if(scope==='operators'){
    const row=rows.find(r=>r.code===id&&r.platform===product)
    const items=row&&visible(row)?(row.offers||[]).map(o=>{
     const quote=priceRow({...row,...o},settings)
     return quote?{id:o.operator,name:o.operator,stock:o.stock,rate:o.rate,price:quote.price,recommended:o.operator===row.operator}:null
    }).filter(Boolean).sort((a,b)=>(b.rate??-1)-(a.rate??-1)||a.price-b.price):[]
    return res.status(200).json({status:'ok',items})
   }
   const items=rows.filter(r=>r.code===id&&visible(r))
    .map(r=>({id:r.platform,name:r.platform,stock:r.stock,rate:r.rate,operator:r.operator,price:priceRow(r,settings)?.price??null}))
    .sort((a,b)=>a.name.localeCompare(b.name))
   res.setHeader('Cache-Control','private, no-store')
   return res.status(200).json({status:'ok',items})
  }
  result=await catalog(provider,id)
  if(result.status==='ok')res.setHeader('Cache-Control','private, no-store')
  return res.status(200).json(result)
 }catch{return res.status(503).json({status:'unavailable',items:[]})}
}
