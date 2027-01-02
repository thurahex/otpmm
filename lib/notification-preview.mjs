const labels={
 'approved':['approved','အတည်ပြုပြီး'], 'rejected':['rejected','ငြင်းပယ်ထားသည်'],
 'pending':['awaiting review','စစ်ဆေးနေသည်'], 'adjusted':['adjusted','ပြင်ဆင်ပြီး'],
 'open':['opened','ဖွင့်ပြီး'], 'closed':['closed','ပိတ်ပြီး'],
 'Number assigned':['Number assigned','နံပါတ် ရရှိပါပြီ'], 'SMS received':['SMS received','SMS ရောက်ပါပြီ'],
 'Completed':['Completed','ပြီးစီးပါပြီ'], 'Refunded':['Refunded to wallet','ငွေပြန်အမ်းပြီး'],
 'Number rejected':['Number rejected','နံပါတ် ငြင်းပယ်ထားသည်'], 'Needs review':['Needs review','စစ်ဆေးနေသည်']
}
export function preview({id,body}){
 const text=String(body||'').trim()
 const match=/^(Deposit|Order|Ticket) #(\d+) · ([a-zA-Z ]+)(?: · (\d{1,7}) MMK)?$/.exec(text)
 const record=match?.[2]
 const amount=match?.[4]?Number(match[4]).toLocaleString('en-US')+' MMK':''
 const label=match&&Object.hasOwn(labels,match[3])?labels[match[3]]:null
 const item=(page,title,summary,myTitle,mySummary,ref=record)=>({id:String(id),page,title,summary,myTitle,mySummary,ref:ref||''})
 if(label){
  if(match[1]==='Order')return item('orders','Order #'+record,[label[0],amount].filter(Boolean).join(' · '),'အော်ဒါ #'+record,[label[1],amount].filter(Boolean).join(' · '))
  if(match[1]==='Deposit')return item('wallet',match[3]==='adjusted'?'Wallet adjustment':'Top-up #'+record,[amount,label[0]].filter(Boolean).join(' · '),'ငွေစာရင်း #'+record,[amount,label[1]].filter(Boolean).join(' · '))
  return item('support','Support','Ticket #'+record+' '+label[0],'အကူအညီ','စာ #'+record+' '+label[1])
 }
 const reply=/^New reply · Ticket #(\d+)$/.exec(text)
 if(reply)return item('support','Support replied','New reply on ticket #'+reply[1],'အကူအညီ','စာ #'+reply[1]+' အတွက် အကြောင်းပြန်ထားပါသည်။',reply[1])
 if(text.startsWith('Maintenance in progress.'))return item('inbox','Maintenance','Orders and top-ups are paused.','ပြုပြင်နေသည်','အော်ဒါနှင့် ငွေဖြည့်ခြင်း ခေတ္တပိတ်ထားသည်။')
 if(text.startsWith('Maintenance ended.'))return item('inbox','Maintenance ended','Check available payment methods.','ပြုပြင်ပြီးပါပြီ','ငွေဖြည့်နည်းများကို စစ်ဆေးပါ။')
 if(text.startsWith('Announcement · ')){
  const snippet=text.slice('Announcement · '.length).replace(/\s+/g,' ').replace(/\+?\d[\d ().-]{2,}\d/g,'••••').slice(0,110)
  if(snippet)return item('inbox','OTPMM announcement',snippet,'OTPMM ကြေညာချက်',snippet)
 }
 // Non-template notices can contain private administrator messages.
 return item('inbox','OTPMM announcement','Open your inbox to read the announcement.','OTPMM ကြေညာချက်','စာတိုက်တွင် ကြေညာချက်ကို ဖတ်ပါ။')
}
