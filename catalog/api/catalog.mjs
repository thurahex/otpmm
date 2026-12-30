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
  items=Object.entries(body).filter(([,v])=>v&&typeof v==='object'&&(!id||v.Category==='activation'||v.category==='activation'||v.Category==null)).map(([code,v])=>({id:code,name:id?code:v.text_en||v.english||code,stock:v.Qty??v.qty??null}))
 }
 return {status:'ok',items:items.map(x=>({...x,stock:Number.isInteger(x.stock)?x.stock:null})).sort((a,b)=>a.name.localeCompare(b.name))}
}
export default async function handler(req,res){
 if(req.method!=='GET')return res.status(405).end()
 const {provider,id=''}=req.query
 if(!['5sim','pingotp'].includes(provider)||typeof id!=='string'||!/^[\w.:-]{0,96}$/.test(id)||['.','..'].includes(id))return res.status(400).json({status:'invalid'})
 try{
  const result=await catalog(provider,id)
  if(result.status==='ok')res.setHeader('Cache-Control','public, s-maxage=300, stale-while-revalidate=60')
  return res.status(200).json(result)
 }catch{return res.status(503).json({status:'unavailable',items:[]})}
}
