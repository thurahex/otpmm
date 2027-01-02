export async function notifyDeposit({id,amount,uid},env=process.env,send=fetch){
 const key=env.RESEND_API_KEY
 if(!key){console.warn('Deposit email missing RESEND_API_KEY',id);return false}
 const total=amount.toLocaleString('en-US')+' MMK'
 const link='https://www.otpmm.com/admin?section=deposit&search='+id+'&view='+id
 const body=JSON.stringify({
  from:env.RESEND_FROM_EMAIL||'OTPMM <alerts@otpmm.com>',
  to:['thurahex@gmail.com'],
  subject:'OTPMM · Deposit #'+id+' awaiting review · '+total,
  text:['Customer #'+uid+' submitted a top-up request for '+total+'.','Review deposit #'+id+' in Admin',link,'Verify the screenshot, sender and amount in your receiving account before approval. Opening this link does not credit the wallet.'].join('\n\n')
 })
 for(let attempt=0;attempt<2;attempt++){
  try{
   const response=await send('https://api.resend.com/emails',{method:'POST',signal:AbortSignal.timeout(6000),
    headers:{Authorization:'Bearer '+key,'Content-Type':'application/json','Idempotency-Key':'otpmm-deposit-'+id},body})
   if(response.ok)return true
   if(response.status<500){console.error('Deposit email rejected',id,response.status);return false}
  }catch{}
 }
 console.error('Deposit email delivery request failed',id)
 return false
}