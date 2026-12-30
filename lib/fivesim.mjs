const BASE='https://5sim.net/v1'
const TIMEOUT=20000

export function configured(env=process.env){
 const key=String(env.FIVESIM_API_KEY||'').trim()
 return key.length>=8&&key.length<=4096
}

export class SupplierError extends Error{
 constructor(code,message,{status=0,ambiguous=false,retryable=false}={}){
  super(message||code)
  this.name='SupplierError'
  this.code=code
  this.status=status
  this.ambiguous=ambiguous
  this.retryable=retryable
 }
}

function classify(status,raw){
 const message=String(raw??'').trim()
 const text=message.toLowerCase()
 let code='SUPPLIER_ERROR'
 let definite=false
 if(status===401||status===403||/unauthorized|invalid.*(token|jwt)|jwt.*(invalid|expired)/.test(text)){code='AUTH';definite=true}
 else if(status===429){code='RATE_LIMIT';definite=true}
 else if(text.includes('no free phones')||text.includes('no numbers')||text.includes('not available')){code='NO_NUMBERS';definite=true}
 else if(text.includes('not enough user balance')){code='BALANCE';definite=true}
 else if(text.includes('not enough rating')){code='RATING';definite=true}
 else if(text.includes('bad country')||text.includes('bad operator')||text.includes('no product')||text.includes('select country')||text.includes('select operator')||text.includes('server offline')){code='UNAVAILABLE';definite=true}
 else if(text.includes('order has sms')){code='HAS_SMS';definite=true}
 else if(text.includes('order expired')){code='EXPIRED';definite=true}
 else if(text.includes('order not found')){code='NOT_FOUND';definite=true}
 else if(status===400&&/invalid|bad request|not enough|unsupported|hosting order/.test(text)){code='INVALID_REQUEST';definite=true}
 const ambiguous=!definite
 return {code,ambiguous,retryable:ambiguous||code==='RATE_LIMIT',message:message||`HTTP ${status}`}
}

function validName(value){
 const text=String(value||'')
 return /^[A-Za-z0-9_.:-]{1,64}$/.test(text)&&!/^\.+$/.test(text)
}

function validId(value){
 const text=String(value??'')
 if(!/^\d{1,19}$/.test(text)||text==='0')throw new SupplierError('INVALID_REQUEST','Invalid supplier order id',{status:400})
 return text
}

async function call(path,{key,fetchImpl=fetch,timeout=TIMEOUT,allowAnonymous=false}={}){
 const token=String(key??process.env.FIVESIM_API_KEY??'').trim()
 if(!allowAnonymous&&!token)throw new SupplierError('AUTH','Supplier API key is not configured',{status:401})
 const headers={Accept:'application/json'}
 if(token)headers.Authorization='Bearer '+token
 let response
 try{
  response=await (fetchImpl||fetch)(BASE+path,{method:'GET',headers,cache:'no-store',redirect:'error',signal:AbortSignal.timeout(timeout)})
 }catch(error){
  if(error instanceof SupplierError)throw error
  throw new SupplierError('NETWORK','Supplier request failed',{ambiguous:true,retryable:true})
 }
 let body
 let raw=''
 try{
  raw=await response.text()
  body=raw?JSON.parse(raw):null
 }catch{
  body=raw
 }
 if(!response.ok){
  const message=typeof body==='string'?body:body?.message||body?.error||`HTTP ${response.status}`
  const result=classify(response.status,message)
  throw new SupplierError(result.code,result.message,{status:response.status,ambiguous:result.ambiguous,retryable:result.retryable})
 }
 if(body&&typeof body==='object'&&!Array.isArray(body))return body
 if(typeof body==='string'){
  const result=classify(response.status,body)
  throw new SupplierError(result.code,result.message,{status:response.status,ambiguous:result.ambiguous,retryable:result.retryable})
 }
 throw new SupplierError('BAD_RESPONSE','Empty or invalid supplier response',{status:response.status,ambiguous:true,retryable:true})
}

function normalizedOrder(data){
 const id=String(data?.id??'')
 if(!/^\d{1,19}$/.test(id)||!data?.phone)throw new SupplierError('BAD_RESPONSE','Supplier returned an incomplete order',{status:200,ambiguous:true,retryable:true})
 return data
}

export async function profile(options={}){
 const data=await call('/user/profile',options)
 if(data?.balance==null||String(data.balance).trim()===''||!Number.isFinite(Number(data.balance)))throw Error('Balance unavailable')
 return {
  id:data.id??null,
  balance:Number.isFinite(Number(data.balance))?Number(data.balance):0,
  frozen:Number.isFinite(Number(data.frozen_balance))?Number(data.frozen_balance):0,
  rating:Number.isFinite(Number(data.rating))?Number(data.rating):null
 }
}

export async function buyActivation({country,product,maxPrice,operator='any'}={},options={}){
 if(!validName(country)||!validName(product)||!validName(operator))throw new SupplierError('INVALID_REQUEST','Invalid supplier purchase selection',{status:400})
 const query=new URLSearchParams()
 if(operator==='any'&&maxPrice!=null){
  const limit=Number(maxPrice)
  if(!Number.isFinite(limit)||limit<=0)throw new SupplierError('INVALID_REQUEST','Invalid maximum purchase price',{status:400})
  query.set('maxPrice',String(limit))
 }
 const queryString=query.toString()
 const suffix=queryString?'?'+queryString:''
 const data=await call(`/user/buy/activation/${encodeURIComponent(country)}/${encodeURIComponent(operator)}/${encodeURIComponent(product)}${suffix}`,options)
 return normalizedOrder(data)
}

export async function checkOrder(id,options={}){
 return normalizedOrder(await call(`/user/check/${validId(id)}`,options))
}

export async function finishOrder(id,options={}){
 return normalizedOrder(await call(`/user/finish/${validId(id)}`,options))
}

export async function cancelOrder(id,options={}){
 return normalizedOrder(await call(`/user/cancel/${validId(id)}`,options))
}
