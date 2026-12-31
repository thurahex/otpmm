export const origin='https://otpmm.com'
export const pages={
 home:['Storefront','OTPmm | SMS Services in Myanmar','Browse SMS services by platform and country, compare prices in Myanmar kyat and manage your orders with OTPmm.'],
 privacy:['Privacy','Privacy Policy | OTPmm','Learn how OTPmm handles account details, wallet activity, support messages and order information.'],
 terms:['Terms','Terms and Refund Policy | OTPmm','Review the rules for using OTPmm, including order time limits, cancellations and refund conditions.']
}
export const urlFor=key=>origin+(key==='home'?'/':'/portal?tab='+key)
export function readSeo(form){
 const seo={}
 for(const key of Object.keys(pages)){
  const title=String(form.get(key+'Title')??'').trim()
  const description=String(form.get(key+'Description')??'').trim()
  if(title.length>80||description.length>200)throw Error()
  seo[key]={title,description}
 }
 return seo
}
export function metadataFor(key,seo){
 if(!Object.hasOwn(pages,key)){
  const names={signin:'Sign in',signup:'Create account',wallet:'Wallet',saved:'Saved services',orders:'Orders',inbox:'Notifications',support:'Support',admin:'Admin'}
  const label=Object.hasOwn(names,key)?names[key]:'Account'
  return {title:label+' | OTPmm',description:'Manage your OTPmm account.',robots:{index:false,follow:false}}
 }
 const [,heading,summary]=pages[key]
 const title=seo?.[key]?.title||heading,description=seo?.[key]?.description||summary,url=urlFor(key)
 return {title,description,alternates:{canonical:url},robots:{index:true,follow:true},
  openGraph:{type:'website',siteName:'OTPMM',images:[{url:origin+'/icon.png',width:512,height:512,alt:'OTPMM'}],url,title,description},twitter:{card:'summary',images:[origin+'/icon.png'],title,description}}
}
