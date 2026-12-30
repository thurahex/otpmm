import {cookies} from 'next/headers'
import {redirect} from 'next/navigation'
import {ShieldCheck,KeyRound,Smartphone} from 'lucide-react'
import QRCode from 'qrcode'
import {database} from '../../lib/cloud.mjs'
import {getMfaChallenge} from '../../lib/mfa.mjs'
import {formatSecret,provisioningUri} from '../../lib/totp.mjs'
import Copy from '../Copy'
import {verifyMfa,cancelMfa} from './actions'
import './mfa.css'

export const metadata={title:'Security check | OTPmm',robots:{index:false,follow:false}}
export const maxDuration=30

const ERRORS={invalid:['That code was not accepted. Check your authenticator and try again.','ကုဒ်ကို လက်မခံပါ။ Authenticator ကို စစ်ပြီး ထပ်စမ်းပါ။'],expired:['This security check expired. Sign in again.','လုံခြုံရေးစစ်ဆေးမှု သက်တမ်းကုန်သွားပါပြီ။ ထပ်ဝင်ရောက်ပါ။'],locked:['Too many incorrect attempts. Sign in again later.','မှားယွင်းစွာ ကြိုးစားမှုများလွန်းပါသည်။ နောက်မှ ထပ်ဝင်ရောက်ပါ။'],retry:['Security check failed. Please try again.','လုံခြုံရေးစစ်ဆေးမှု မအောင်မြင်ပါ။ ထပ်စမ်းပါ။']}

export default async function MfaPage({searchParams}){
 const q=await searchParams,jar=await cookies(),token=jar.get('otp_mfa')?.value,en=jar.get('lang')?.value==='en'
 const t=(a,b)=>en?a:b
 let challenge=null
 if(token){
  try{challenge=await getMfaChallenge(await database(),token)}catch{}
 }
 if(!challenge)redirect('/portal?tab=signin')
 const setup=challenge.mode==='setup'
 const error=ERRORS[String(q.error||'')]
 const uri=setup?provisioningUri({secret:challenge.secret,email:challenge.email}):''
 const qr=setup?await QRCode.toString(uri,{type:'svg',errorCorrectionLevel:'M',margin:1,width:220,color:{dark:'#102a24',light:'#ffffff'}}):''
 return <div className="mfaWrap">
  <main className="mfaCard">
   <div className="mfaBrand"><span><ShieldCheck size={22}/></span>OTPmm Security</div>
   <div className="mfaHead">
    <span className="mfaIcon">{setup?<Smartphone size={25}/>:<KeyRound size={25}/>}</span>
    <div><small>{challenge.email}</small><h1>{setup?t('Set up two-factor authentication','နှစ်ဆင့်အတည်ပြုခြင်း စတင်ရန်'):t('Two-factor verification','နှစ်ဆင့်အတည်ပြုခြင်း')}</h1></div>
   </div>
   {error&&<p role="alert" className="mfaAlert">{t(error[0],error[1])}</p>}
   {setup?<>
    <p className="mfaLead">{t('Scan this QR code with Google Authenticator, then enter the six-digit code it shows. You can also add the setup key manually.','ဤ QR ကုဒ်ကို Google Authenticator ဖြင့် စကင်ဖတ်ပြီး ပြသသော ဂဏန်းခြောက်လုံးကုဒ်ကို ထည့်ပါ။ စတင်ရန်သော့ကိုလည်း ကိုယ်တိုင်ထည့်နိုင်သည်။')}</p>
    <div className="mfaSetup">
     <div className="mfaQrBox"><div className="mfaQr" role="img" aria-label={t('QR code for Google Authenticator','Google Authenticator အတွက် QR ကုဒ်')} dangerouslySetInnerHTML={{__html:qr}}/><small>{t('Scan with Google Authenticator','Google Authenticator ဖြင့် စကင်ဖတ်ပါ')}</small></div>
     <div className="mfaSetupInfo">
      <h2>{t('Open Google Authenticator','Google Authenticator ကို ဖွင့်ပါ')}</h2>
      <ol><li>{t('Tap + and choose “Scan a QR code”.','+ ကိုနှိပ်ပြီး “Scan a QR code” ကို ရွေးပါ။')}</li><li>{t('Point the camera at the QR code.','ကင်မရာကို QR ကုဒ်ပေါ် ချိန်ပါ။')}</li><li>{t('Enter the six-digit code below.','အောက်တွင် ဂဏန်းခြောက်လုံးကုဒ်ကို ထည့်ပါ။')}</li></ol>
      <div className="mfaKeyBox"><div><small>{t('Manual setup key','ကိုယ်တိုင်ထည့်ရန် သော့')}</small><code className="mfaSecret">{formatSecret(challenge.secret)}</code></div><Copy text={challenge.secret} label={t('Copy key','သော့ကူးရန်')}/></div>
      <a className="mfaLink" href={uri}>{t('On this phone? Open in authenticator app','ဤဖုန်းတွင်လား? Authenticator app တွင် ဖွင့်ရန်')} ↗</a>
     </div>
    </div>
    <div className="mfaRecovery"><div className="mfaRecoveryHead"><div><strong>{t('Recovery codes','ပြန်လည်ဝင်ရောက်ရန်ကုဒ်များ')}</strong><small>{t('Save these now. Each code works once if you lose your authenticator.','ယခု သိမ်းထားပါ။ Authenticator ပျောက်သွားပါက ကုဒ်တစ်ခုစီကို တစ်ကြိမ်သုံးနိုင်သည်။')}</small></div><Copy text={challenge.recovery.join('\n')} label={t('Copy recovery codes','ကုဒ်များကူးရန်')}/></div><div className="mfaCodes">{challenge.recovery.map(code=><code key={code}>{code}</code>)}</div></div>
   </>:<p className="mfaLead">{t('Enter the six-digit code from your authenticator app to finish signing in as administrator.','အက်ဒမင်အဖြစ် ဝင်ရောက်ရန် သင့် authenticator app မှ ဂဏန်းခြောက်လုံးကုဒ်ကို ထည့်ပါ။')}</p>}
   <form action={verifyMfa} className="mfaForm">
    <input type="hidden" name="op" value="code"/>
    <label>{t('Six-digit code','ဂဏန်းခြောက်လုံးကုဒ်')}<input className="mfaCodeInput" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} placeholder="000000" required autoFocus/></label>
    <button type="submit" className="mfaPrimary">{setup?t('Verify & enable 2FA','အတည်ပြုပြီး 2FA ဖွင့်ရန်'):t('Verify & sign in','အတည်ပြုပြီး ဝင်ရောက်ရန်')}</button>
   </form>
   {!setup&&<details className="mfaRecoveryUse"><summary>{t('Lost your authenticator? Use a recovery code','Authenticator ပျောက်ပါသလား? Recovery code သုံးရန်')}</summary><form action={verifyMfa} className="mfaForm"><input type="hidden" name="op" value="recovery"/><label>{t('Recovery code','Recovery code')}<input name="recovery" autoComplete="one-time-code" maxLength={24} placeholder="ABCD-EF12-3456" required/></label><button type="submit" className="mfaSecondary">{t('Use recovery code','Recovery code သုံးရန်')}</button></form></details>}
   <div className="mfaFooter"><form action={cancelMfa}><button type="submit" className="mfaCancel">{t('Cancel and sign in again','ပယ်ဖျက်ပြီး ထပ်ဝင်ရောက်ရန်')}</button></form><small>{t('Admin sessions expire after 24 hours and require this check every time.','အက်ဒမင် session များသည် ၂၄ နာရီကြာပြီး ဝင်တိုင်း ဤစစ်ဆေးမှုကို ပြုလုပ်ရသည်။')}</small></div>
  </main>
 </div>
}
