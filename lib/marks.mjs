export const brands={telegram:'26A5E4',whatsapp:'16A34A',facebook:'1877F2',instagram:'E4405F',google:'4285F4',youtube:'FF0000',tiktok:'111827',discord:'5865F2',apple:'111827',amazon:'FF9900',x:'111827',line:'00B900',wechat:'07C160',viber:'7360F2',snapchat:'B88900',netflix:'E50914',spotify:'1DB954',steam:'172A40',microsoft:'0078D4',uber:'111827',paypal:'003087',linkedin:'0A66C2',reddit:'FF4500',github:'172A40'}
export function brand(name){
 const slug=String(name).toLowerCase().replace(/[^a-z0-9]/g,'')
 return slug==='twitter'?'x':Object.hasOwn(brands,slug)?slug:null
}
