'use client'
import {useState} from 'react'
import {X} from 'lucide-react'

export default function Rules({en,full=false}){
 const [closed,setClosed]=useState(false)
 if(closed&&!full)return null
 const t=(a,b)=>en?a:b
 const refund=t('Once an SMS arrives, the purchase is final. If cancellation or timeout is confirmed without an SMS, the order amount returns to your wallet automatically.','SMS ရောက်ပြီးပါက ငွေပြန်မအမ်းပါ။ SMS မရဘဲ အော်ဒါပယ်ဖျက်ပြီးကြောင်း သို့မဟုတ် သက်တမ်းကုန်ကြောင်း အတည်ပြုပြီးမှ ပိုက်ဆံအိတ်သို့ အလိုအလျောက် ငွေပြန်အမ်းပါမည်။')
 const title=t('Order and refund rules','အော်ဒါနှင့် ငွေပြန်အမ်းခြင်း စည်းကမ်းများ')
 if(!full)return <aside style={{position:'relative',padding:'10px 46px 10px 13px',borderRadius:12,background:'var(--tint)',color:'var(--ink)',fontSize:13,lineHeight:1.75,marginBlock:12}}>
 <button type="button" aria-label={t('Dismiss warning','သတိပေးချက် ပိတ်ရန်')} onClick={()=>setClosed(true)} style={{position:'absolute',right:2,top:2,width:42,height:42,padding:0,display:'grid',placeItems:'center',background:'transparent',color:'inherit',border:0,cursor:'pointer'}}><X size={18} aria-hidden="true"/></button>
 <strong>{t('Before you buy','မဝယ်မီ သိထားရန်')}</strong> · {refund} <a style={{display:'inline-flex'}} href="/terms">{title} ↗</a></aside>
 return <article><h2>{title}</h2>
 <h3>{t('Before purchase','မဝယ်မီ')}</h3>
 <p>{t('Check the service, country and price. Your wallet is charged when you order. The temporary number only receives messages for the selected service during the time shown on your order. Delivery and account acceptance are not guaranteed.','ဝန်ဆောင်မှု၊ နိုင်ငံနှင့် ဈေးနှုန်းကို စစ်ဆေးပါ။ အော်ဒါတင်ချိန်တွင် လက်ကျန်ငွေမှ ဖြတ်တောက်ပါမည်။ ယာယီနံပါတ်သည် သတ်မှတ်ချိန်အတွင်း ရွေးထားသော ဝန်ဆောင်မှု၏ SMS ကိုသာ လက်ခံနိုင်ပါသည်။ SMS ရောက်ရန်နှင့် အကောင့်လက်ခံရန် အာမမခံပါ။')}</p>
 <h3>{t('Cancellations and refunds','ပယ်ဖျက်ခြင်းနှင့် ငွေပြန်အမ်းခြင်း')}</h3><p>{refund}</p>
 <p>{t('A cancellation request alone does not confirm a refund. If the order is under review, funds remain on hold. Numbers marked as already used or banned are ineligible for automatic refunds. A later account ban does not qualify for a refund.','ပယ်ဖျက်ရန် တောင်းဆိုရုံဖြင့် ငွေပြန်အမ်းမည်ဟု မသတ်မှတ်နိုင်ပါ။ စစ်ဆေးနေစဉ် ငွေကို ခေတ္တထိန်းထားပါမည်။ အသုံးပြုပြီး သို့မဟုတ် ပိတ်ထားသော နံပါတ်များအတွက် အလိုအလျောက် ငွေပြန်မအမ်းပါ။ နောက်ပိုင်း အကောင့်ပိတ်ခံရခြင်းအတွက် ငွေပြန်မအမ်းပါ။')}</p>
 <h3>{t('Permitted use','အသုံးပြုမှု စည်းကမ်းများ')}</h3>
 <p>{t('Follow applicable law and the selected service’s rules. Do not use numbers for paid subscriptions, fraud, impersonation, spam, phishing or bypassing security. Repeated cancellation abuse may restrict access.','သက်ဆိုင်ရာ ဥပဒေနှင့် ဝန်ဆောင်မှုစည်းကမ်းများကို လိုက်နာပါ။ အခပေးစာရင်းသွင်းခြင်း၊ လိမ်လည်ခြင်း၊ သူတစ်ပါးအဖြစ် ဟန်ဆောင်ခြင်း၊ စပမ်းပို့ခြင်း၊ အချက်အလက်ခိုးယူခြင်း၊ လုံခြုံရေးစနစ်ကို ကျော်လွှားခြင်းတို့ မပြုရပါ။ ပယ်ဖျက်ခွင့်ကို အလွဲသုံးစားလုပ်ပါက အသုံးပြုခွင့် ကန့်သတ်နိုင်ပါသည်။')}</p>
 <p>{t('Top-ups require manual verification. For missing refunds, contact Support with your order ID. Never share an SMS code.','ငွေဖြည့်မှုကို ဝန်ထမ်းမှ စစ်ဆေးပါမည်။ ငွေပြန်မရပါက အော်ဒါအမှတ်ဖြင့် အကူအညီတောင်းပါ။ SMS ကုဒ်ကို မည်သူ့ကိုမျှ မပေးပါနှင့်။')}</p>
 <a href="/portal?tab=support">{t('Contact support','အကူအညီတောင်းရန်')}</a></article>
}