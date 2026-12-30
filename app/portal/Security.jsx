import {ShieldCheck,KeyRound,Mail,Smartphone,CheckCircle2,LockKeyhole} from 'lucide-react'
import {update} from './actions'
import './security.css'

export default function Security({en,email,method,passwordSet,admin,adminMember,totpEnabled,recoveryCount}){
 const t=(a,b)=>en?a:b
 const canPassword=method==='password'||(admin&&method==='google')
 return <section className="securityHub">
  <div className="securityIntro"><span><ShieldCheck size={25}/></span><div><small>{t('ACCOUNT PROTECTION','အကောင့်ကာကွယ်မှု')}</small><h2>{t('Password and sign-in security','စကားဝှက်နှင့် ဝင်ရောက်မှု လုံခြုံရေး')}</h2><p>{t('Use a unique password of at least 12 characters. Administrator sessions always require an authenticator code.','အနည်းဆုံး ၁၂ လုံးရှိသော သီးခြားစကားဝှက်ကို သုံးပါ။ အက်ဒမင် session များတွင် authenticator ကုဒ် အမြဲလိုအပ်သည်။')}</p></div></div>
  <div className="securityGrid">
   <article className="securityCard">
    <div className="securityCardHead"><span><Mail size={18}/></span><h3>{t('Account','အကောင့်')}</h3></div>
    <dl className="securityFacts"><div><dt>{t('Email','အီးမေးလ်')}</dt><dd>{email}</dd></div><div><dt>{t('Sign-in method','ဝင်ရောက်နည်း')}</dt><dd>{method==='google'?'Google':t('Email and password','အီးမေးလ်နှင့် စကားဝှက်')}</dd></div><div><dt>{t('Administrator','အက်ဒမင်')}</dt><dd>{admin?t('Verified with 2FA','2FA ဖြင့် အတည်ပြုထားသည်'):t('Standard account','သာမန်အကောင့်')}</dd></div></dl>
   </article>
   <article className="securityCard">
    <div className="securityCardHead"><span><Smartphone size={18}/></span><h3>{t('Two-factor authentication','နှစ်ဆင့်အတည်ပြုခြင်း')}</h3>{admin&&totpEnabled&&<em className="securityOn"><CheckCircle2 size={13}/>{t('Active','ဖွင့်ထားသည်')}</em>}</div>
    {admin&&totpEnabled&&<><p>{t('Administrator sign-in requires a six-digit code from your authenticator app every time.','အက်ဒမင်ဝင်ရောက်တိုင်း authenticator app မှ ဂဏန်းခြောက်လုံးကုဒ် လိုအပ်သည်။')}</p><dl className="securityFacts"><div><dt>{t('Recovery codes left','ကျန်ရှိသော recovery code')}</dt><dd>{recoveryCount}</dd></div></dl></>}
    {admin&&!totpEnabled&&<p>{t('Two-factor setup is required. Sign out and sign in again to enroll your authenticator.','နှစ်ဆင့်အတည်ပြုခြင်း စတင်ရန် လိုအပ်သည်။ အကောင့်ထွက်ပြီး ထပ်ဝင်ကာ authenticator ကို ချိတ်ဆက်ပါ။')}</p>}
    {!admin&&adminMember&&<p className="securityWarn"><LockKeyhole size={16}/>{t('This Google account is the configured administrator. Re-authenticate with two-factor to restore admin access.','ဤ Google အကောင့်သည် သတ်မှတ်ထားသော အက်ဒမင်ဖြစ်သည်။ အက်ဒမင်အသုံးပြုခွင့်ပြန်ရရန် နှစ်ဆင့်အတည်ပြုခြင်းဖြင့် ထပ်ဝင်ပါ။')}</p>}
    {!admin&&!adminMember&&method==='google'&&<p>{t('Your Google account manages sign-in. Administrator Google accounts add a required authenticator code on top of Google sign-in.','သင့် Google အကောင့်က ဝင်ရောက်မှုကို စီမံသည်။ အက်ဒမင် Google အကောင့်များတွင် Google ဝင်ရောက်မှုအပြင် authenticator ကုဒ် ထပ်မံလိုအပ်သည်။')}</p>}
    {!admin&&!adminMember&&method==='password'&&<p>{t('Two-factor sign-in is enforced for administrator Google accounts. Your password account is protected by password verification, rate limits and session revocation.','နှစ်ဆင့်ဝင်ရောက်မှုကို အက်ဒမင် Google အကောင့်များတွင် မဖြစ်မနေလိုအပ်သည်။ သင့်စကားဝှက်အကောင့်ကို စကားဝှက်စစ်ဆေးမှု၊ ကန့်သတ်ချက်နှင့် session ပယ်ဖျက်မှုတို့က ကာကွယ်ထားသည်။')}</p>}
   </article>
   <article className="securityCard securityWide">
    <div className="securityCardHead"><span><KeyRound size={18}/></span><h3>{t('Password','စကားဝှက်')}</h3>{passwordSet&&<small>{t('Updates sign out other devices','ပြောင်းလဲပါက အခြားစက်များ ထွက်သွားမည်')}</small>}</div>
    {canPassword?<>
     {method==='google'&&<p>{passwordSet?t('You can change the optional password used for administrator email sign-in.','အက်ဒမင် အီးမေးလ်ဖြင့် ဝင်ရန်အတွက် ရွေးချယ်ထားသော စကားဝှက်ကို ပြောင်းနိုင်သည်။'):t('Set an optional password for administrator email sign-in. Google sign-in and 2FA remain available.','အက်ဒမင် အီးမေးလ်ဖြင့် ဝင်ရန် စကားဝှက်ကို ရွေးချယ်သတ်မှတ်နိုင်သည်။ Google ဝင်ရောက်မှုနှင့် 2FA ကို ဆက်သုံးနိုင်သည်။')}</p>}
     <form action={update} className="securityForm">
      <input type="hidden" name="tab" value="security"/><input type="hidden" name="op" value="passwd"/>
      {passwordSet&&<label>{t('Current password','လက်ရှိစကားဝှက်')}<input name="current" type="password" autoComplete="current-password" maxLength={128} required/></label>}
      <div className="securityPasswordPair"><label>{t('New password · 12+ characters','စကားဝှက်အသစ် · ၁၂ လုံးအထက်')}<input name="password" type="password" autoComplete="new-password" minLength={12} maxLength={128} required/></label><label>{t('Confirm new password','စကားဝှက်အသစ် အတည်ပြုရန်')}<input name="confirm" type="password" autoComplete="new-password" minLength={12} maxLength={128} required/></label></div>
      <button type="submit" className="securitySave">{passwordSet?t('Update password','စကားဝှက်ပြောင်းရန်'):t('Set admin password','အက်ဒမင်စကားဝှက် သတ်မှတ်ရန်')}</button>
     </form>
    </>:<p>{method==='google'?t('Your password is managed by Google. Use your Google account security settings to change it.','သင့်စကားဝှက်ကို Google က စီမံသည်။ ပြောင်းရန် Google အကောင့် လုံခြုံရေးဆက်တင်ကို သုံးပါ။'):t('Sign in again with two-factor as administrator before changing the admin password.','အက်ဒမင်စကားဝှက်ပြောင်းရန် နှစ်ဆင့်အတည်ပြုခြင်းဖြင့် အက်ဒမင်အဖြစ် ထပ်ဝင်ပါ။')}</p>}
    <div className="securityTips"><strong>{t('Security tips','လုံခြုံရေးအကြံပြုချက်များ')}</strong><ul><li>{t('Never share your password, authenticator codes or recovery codes.','စကားဝှက်၊ authenticator ကုဒ် သို့မဟုတ် recovery code များကို မည်သူ့ကိုမျှ မပေးပါနှင့်။')}</li><li>{t('Store recovery codes somewhere offline and separate from your phone.','Recovery code များကို ဖုန်းနှင့် သီးခြား အော့ဖ်လိုင်းနေရာတွင် သိမ်းထားပါ။')}</li><li>{t('Changing your password signs out all other sessions immediately.','စကားဝှက်ပြောင်းလိုက်ပါက အခြား session အားလုံး ချက်ချင်းထွက်သွားမည်။')}</li></ul></div>
   </article>
  </div>
 </section>
}
