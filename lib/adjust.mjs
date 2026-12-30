export const keyOf=(country,platform)=>('5SIM · '+country+' · '+platform).toLowerCase()
export function revised(base,cost,edit={}){
 const price=(edit.fixed??base)+(edit.add??0)
 return Number.isSafeInteger(price)&&price>=cost&&price>0&&price<=1000000?price:null
}
export function change(edit={},action,value){
 const next={...edit}
 if(action==='hide')next.hidden=true
 else if(action==='show')delete next.hidden
 else if(action==='reset'){delete next.add;delete next.fixed}
 else if(['add','set'].includes(action)&&Number.isSafeInteger(value)&&value>0&&value<=1000000){
  if(action==='add')next.add=(next.add||0)+value
  else{next.fixed=value;delete next.add}
 }else throw Error('Invalid change')
 return next
}
