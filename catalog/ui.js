const $=s=>document.querySelector(s),select=$('select'),search=$('input')
let en=false,provider='5sim',items=[],seq=0,state=''
const t=(a,b)=>en?a:b
function render(){
 const country=t('Country','နိုင်ငံ'),service=t('Service','ဝန်ဆောင်မှု'),five=provider==='5sim'
 document.documentElement.lang=en?'en':'my'
 $('#lang').textContent=en?'မြန်မာ':'English'
 $('h1').textContent=t('Browse SMS services','SMS ဝန်ဆောင်မှုများ ရှာဖွေရန်')
 $('#info').textContent=t('Catalog only. Orders and payments are disabled.','စာရင်းကြည့်ရန်သာ ဖြစ်ပါသည်။ အော်ဒါနှင့် ငွေပေးချေမှု ပိတ်ထားပါသည်။')
 $('#reload').textContent=t('Refresh','ပြန်ကြည့်ရန်')
 $('#first').textContent=five?country:service
 $('#second').textContent=five?service:country
 search.placeholder=t('Search','ရှာရန်')
 const filtered=items.filter(x=>x.name.toLowerCase().includes(search.value.trim().toLowerCase()))
 $('#status').textContent=state==='loading'?t('Loading…','ရယူနေသည်…'):state==='setup'?t('PingOTP is awaiting configuration.','PingOTP ချိတ်ဆက်ရန် လိုအပ်ပါသည်။'):state!=='ok'?t('Catalog unavailable. Try refreshing.','စာရင်းမရနိုင်ပါ။ ပြန်ကြည့်ပါ။'):filtered.length+' '+t('results','ခု')
 $('#results').replaceChildren(...filtered.map(x=>{
 const el=document.createElement('article')
 el.textContent=x.name
 if(x.stock!=null){const s=document.createElement('span');s.textContent=t('Stock · ','လက်ကျန် · ')+x.stock;el.append(s)}
 return el
 }))
}
async function load(reset){
 const n=++seq
 items=[];state='loading';search.value=''
 if(reset)select.replaceChildren()
 select.disabled=true
 document.querySelectorAll('[data-provider]').forEach(b=>b.setAttribute('aria-pressed',String(provider===b.dataset.provider)))
 render()
 const get=async id=>(await fetch('/api/catalog?'+new URLSearchParams({provider,id}))).json()
 try{
 if(reset){
 const r=await get('')
 if(n!==seq)return
 if(r.status!=='ok'||!r.items.length){state=r.status;return}
 select.replaceChildren(...r.items.map(x=>new Option(x.name,x.id)))
 }
 const r=await get(select.value)
 if(n===seq){state=r.status;items=r.items||[]}
 }catch{if(n===seq)state='error'}finally{if(n===seq){select.disabled=!select.value;render()}}
}
select.onchange=()=>load(false)
search.oninput=render
$('#lang').onclick=()=>{en=!en;render()}
$('#reload').onclick=()=>load(!select.value)
document.querySelectorAll('[data-provider]').forEach(b=>b.onclick=()=>{provider=b.dataset.provider;load(true)})
load(true)
