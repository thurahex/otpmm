import {createHash,randomBytes,timingSafeEqual} from 'node:crypto'
import {generateSecret,verifyTotp} from './totp.mjs'

const digest=value=>createHash('sha256').update(value).digest('hex')
const challengeHash=token=>digest('otpmm-mfa:'+token)
const recoveryHash=code=>digest('otpmm-recovery:'+normalizeRecovery(code))
const MAX_ATTEMPTS=10

function normalizeRecovery(code){
 return String(code||'').toUpperCase().replace(/[^A-Z0-9]/g,'')
}

export function generateRecoveryCodes(count=8){
 return Array.from({length:count},()=>{
  const raw=randomBytes(6).toString('hex').toUpperCase()
  return raw.match(/.{4}/g).join('-')
 })
}

export async function beginMfaChallenge(sql,member){
 const token=randomBytes(32).toString('hex')
 const setup=!member.totp_enabled
 const secret=setup?generateSecret():null
 const recovery=setup?generateRecoveryCodes():[]
 await sql.transaction([
  sql`DELETE FROM otpmm.mfa_challenges WHERE uid=${member.id} OR expires<=now()`,
  sql`INSERT INTO otpmm.mfa_challenges(token,uid,mode,secret,recovery,expires)
   VALUES(${challengeHash(token)},${member.id},${setup?'setup':'verify'},${secret},${JSON.stringify(recovery)}::jsonb,now()+interval '10 minutes')`
 ])
 return token
}

export async function getMfaChallenge(sql,token){
 if(!token||typeof token!=='string'||token.length<32)return null
 const [row]=await sql`SELECT c.mode,c.secret,c.recovery,c.attempts,c.expires,
  m.id,m.email,m.identity,m.active,m.totp_secret,m.totp_enabled,m.totp_last_step,m.recovery AS member_recovery
  FROM otpmm.mfa_challenges c JOIN otpmm.members m ON m.id=c.uid
  WHERE c.token=${challengeHash(token)} AND c.expires>now() AND m.active`
 if(!row)return null
 return {...row,recovery:Array.isArray(row.recovery)?row.recovery:[],member_recovery:Array.isArray(row.member_recovery)?row.member_recovery:[]}
}

async function reject(sql,token,error='invalid'){
 await sql`UPDATE otpmm.mfa_challenges SET attempts=attempts+1 WHERE token=${challengeHash(token)}`
 return {ok:false,error}
}

export async function verifyMfaChallenge(sql,token,code){
 const challenge=await getMfaChallenge(sql,token)
 if(!challenge)return {ok:false,error:'expired'}
 if(Number(challenge.attempts)>=MAX_ATTEMPTS)return {ok:false,error:'locked'}
 const member={id:challenge.id,email:challenge.email,identity:challenge.identity,active:challenge.active}
 if(challenge.mode==='setup'){
  if(challenge.totp_enabled||!challenge.secret)return {ok:false,error:'expired'}
  const step=verifyTotp(challenge.secret,code,{window:1})
  if(step===null)return reject(sql,token)
  const recovery=challenge.recovery.map(recoveryHash)
  const [rows]=await sql.transaction([
   sql`UPDATE otpmm.members SET totp_secret=${challenge.secret},totp_enabled=true,totp_last_step=${step},recovery=${JSON.stringify(recovery)}::jsonb
    WHERE id=${member.id} AND active AND totp_enabled=false RETURNING id`,
   sql`DELETE FROM otpmm.mfa_challenges WHERE token=${challengeHash(token)} OR uid=${member.id}`
  ])
  return rows?.length?{ok:true,user:{...member,active:true}}:{ok:false,error:'expired'}
 }
 if(!challenge.totp_enabled||!challenge.totp_secret)return {ok:false,error:'expired'}
 const step=verifyTotp(challenge.totp_secret,code,{window:1,lastStep:challenge.totp_last_step})
 if(step===null)return reject(sql,token)
 const [rows]=await sql.transaction([
  sql`UPDATE otpmm.members SET totp_last_step=${step}
   WHERE id=${member.id} AND active AND (totp_last_step IS NULL OR totp_last_step<${step}) RETURNING id`,
  sql`DELETE FROM otpmm.mfa_challenges WHERE token=${challengeHash(token)} OR uid=${member.id}`
 ])
 return rows?.length?{ok:true,user:{...member,active:true}}:{ok:false,error:'invalid'}
}

export async function verifyRecoveryChallenge(sql,token,code){
 const challenge=await getMfaChallenge(sql,token)
 if(!challenge)return {ok:false,error:'expired'}
 if(Number(challenge.attempts)>=MAX_ATTEMPTS)return {ok:false,error:'locked'}
 if(challenge.mode!=='verify'||!challenge.totp_enabled)return {ok:false,error:'invalid'}
 const normalized=normalizeRecovery(code)
 if(normalized.length<8)return reject(sql,token,'invalid')
 const wanted=digest('otpmm-recovery:'+normalized)
 const match=challenge.member_recovery.some(item=>{
  if(typeof item!=='string'||item.length!==wanted.length)return false
  return timingSafeEqual(Buffer.from(item),Buffer.from(wanted))
 })
 if(!match)return reject(sql,token,'invalid')
 const [rows]=await sql.transaction([
  sql`UPDATE otpmm.members SET recovery=recovery-${wanted}::text
   WHERE id=${challenge.id} AND active AND jsonb_exists(recovery,${wanted}) RETURNING id`,
  sql`DELETE FROM otpmm.mfa_challenges WHERE token=${challengeHash(token)} OR uid=${challenge.id}`
 ])
 return rows?.length?{ok:true,user:{id:challenge.id,email:challenge.email,identity:challenge.identity,active:true}}:{ok:false,error:'invalid'}
}

export async function cancelMfaChallenge(sql,token){
 if(!token)return
 await sql`DELETE FROM otpmm.mfa_challenges WHERE token=${challengeHash(token)}`
}
