export const MIN_TOP_UP=10000
export function methods(cfg){
 const list=cfg.methods??(cfg.payment?[{id:'legacy',version:'legacy',name:'Manual transfer',account:cfg.payment,recipient:'',note:'',min:MIN_TOP_UP,max:1000000,enabled:true}]:[])
 return list.map(m=>({...m,min:Math.max(MIN_TOP_UP,m.min??0),enabled:m.enabled&&m.max>=MIN_TOP_UP}))
}
export function manage(cfg,form,version){
 if(form.get('op')==='paymentSwitch')return {...cfg,deposits:form.has('enabled')}
 const list=methods(cfg),id=form.get('method'),old=list.find(m=>m.id===id)
 if(id&&(!old||old.version!==form.get('version')))throw Error('Refresh methods')
 const rest=list.filter(m=>m.id!==id)
 if(form.get('op')==='removeMethod'){
  if(!old||old.enabled)throw Error('Disable first')
  return {...cfg,payment:'',methods:rest}
 }
 const field=(k,n,optional=false)=>{
  const v=String(form.get(k)||'').trim()
  if((!optional&&!v)||v.length>n)throw Error(k)
  return v
 }
 const min=Number(form.get('min')),max=Number(form.get('max'))
 if(!Number.isInteger(min)||!Number.isInteger(max)||min<MIN_TOP_UP||max<min||max>1000000||rest.length>=20)throw Error('Limits')
 const method={id:id||version,version,name:field('name',50),account:field('account',180),recipient:field('recipient',80),note:field('note',240,true),enabled:form.has('enabled'),min,max}
 if(rest.some(m=>m.name.toLowerCase()===method.name.toLowerCase()&&m.account===method.account))throw Error('Duplicate')
 return {...cfg,payment:'',methods:old?list.map(m=>m.id===id?method:m):[...list,method]}
}
export function resolveTransfer(cfg,form,amount){
 const m=methods(cfg).find(m=>m.enabled&&m.version===form.get('version'))
 if(!cfg.deposits||!m||!Number.isInteger(amount)||amount<m.min||amount>m.max)throw Error('Invalid transfer')
 return m
}
