import {inboxSchema} from './inbox.mjs'
import {beginMfaChallenge} from './mfa.mjs'
import {neon} from '@neondatabase/serverless'
import {randomBytes, createHash, scrypt, timingSafeEqual} from 'node:crypto'
import {promisify} from 'node:util'

const archive=`DO $archive$
BEGIN
 IF to_regclass('otpmm.test_archive_v1') IS NULL THEN
  LOCK TABLE otpmm.activity,otpmm.entries IN ACCESS EXCLUSIVE MODE;
  IF EXISTS(SELECT 1 FROM otpmm.activity WHERE request LIKE 'live:%' OR (kind='order' AND state NOT IN ('simulated','refunded'))) THEN
   RAISE EXCEPTION 'Unexpected orders';
  END IF;
  CREATE TABLE otpmm.test_archive_v1(source text NOT NULL, original_id int NOT NULL, payload jsonb NOT NULL, archived_at timestamptz DEFAULT now(),PRIMARY KEY(source,original_id));
  WITH moved AS (DELETE FROM otpmm.entries RETURNING *)
   INSERT INTO otpmm.test_archive_v1 SELECT 'entries',id,to_jsonb(moved),now() FROM moved;
  WITH moved AS (DELETE FROM otpmm.activity WHERE kind IN ('order','deposit') RETURNING *)
   INSERT INTO otpmm.test_archive_v1 SELECT 'activity',id,to_jsonb(moved),now() FROM moved;
  ALTER TABLE otpmm.activity ADD CONSTRAINT live_finance CHECK(kind NOT IN ('deposit','order') OR (request LIKE 'live:%' AND state <> 'simulated'));
  INSERT INTO otpmm.log(action,target) SELECT 'Archived test records',count(*)::int FROM otpmm.test_archive_v1;
 END IF;
END; $archive$`
const statements=[
 'CREATE SCHEMA IF NOT EXISTS otpmm',
 `CREATE TABLE IF NOT EXISTS otpmm.members(
 id serial PRIMARY KEY, identity text UNIQUE NOT NULL, email text NOT NULL,
 password text, active boolean NOT NULL DEFAULT true, created timestamptz DEFAULT now(),
 totp_secret text, totp_enabled boolean NOT NULL DEFAULT false, totp_last_step bigint,
 recovery jsonb NOT NULL DEFAULT '[]'::jsonb)`,
 `CREATE TABLE IF NOT EXISTS otpmm.sessions(
 token text PRIMARY KEY, uid int REFERENCES otpmm.members, expires timestamptz NOT NULL,
 mfa boolean NOT NULL DEFAULT false)`,
 'ALTER TABLE otpmm.members ADD COLUMN IF NOT EXISTS totp_secret text',
 'ALTER TABLE otpmm.members ADD COLUMN IF NOT EXISTS totp_enabled boolean NOT NULL DEFAULT false',
 'ALTER TABLE otpmm.members ADD COLUMN IF NOT EXISTS totp_last_step bigint',
 "ALTER TABLE otpmm.members ADD COLUMN IF NOT EXISTS recovery jsonb NOT NULL DEFAULT '[]'::jsonb",
 'ALTER TABLE otpmm.sessions ADD COLUMN IF NOT EXISTS mfa boolean NOT NULL DEFAULT false',
 `CREATE TABLE IF NOT EXISTS otpmm.mfa_challenges(
 token text PRIMARY KEY, uid int NOT NULL REFERENCES otpmm.members ON DELETE CASCADE,
 mode text NOT NULL CHECK(mode IN ('setup','verify')), secret text, recovery jsonb,
 attempts int NOT NULL DEFAULT 0, expires timestamptz NOT NULL, created timestamptz DEFAULT now())`,
 'CREATE INDEX IF NOT EXISTS mfa_by_user ON otpmm.mfa_challenges(uid)',
 'CREATE TABLE IF NOT EXISTS otpmm.limits(bucket text PRIMARY KEY, n int NOT NULL, until_at timestamptz NOT NULL)',
  `CREATE TABLE IF NOT EXISTS otpmm.activity(
  id serial PRIMARY KEY, uid int NOT NULL REFERENCES otpmm.members,
  kind text NOT NULL CHECK(kind IN ('order','deposit','ticket','saved')),
  title text NOT NULL, amount int NOT NULL DEFAULT 0 CHECK(amount BETWEEN 0 AND 1000000),
  state text NOT NULL, request text UNIQUE NOT NULL, receipt text, created timestamptz DEFAULT now(),
  provider text, provider_id text, provider_status text, phone text, sms jsonb, expires timestamptz,
  finished_at timestamptz, last_checked timestamptz)`,
  'ALTER TABLE otpmm.activity ADD COLUMN IF NOT EXISTS quote jsonb',
  'ALTER TABLE otpmm.activity ADD COLUMN IF NOT EXISTS provider text',
  'ALTER TABLE otpmm.activity ADD COLUMN IF NOT EXISTS provider_id text',
  'ALTER TABLE otpmm.activity ADD COLUMN IF NOT EXISTS provider_status text',
  'ALTER TABLE otpmm.activity ADD COLUMN IF NOT EXISTS phone text',
  'ALTER TABLE otpmm.activity ADD COLUMN IF NOT EXISTS sms jsonb',
  'ALTER TABLE otpmm.activity ADD COLUMN IF NOT EXISTS expires timestamptz',
  'ALTER TABLE otpmm.activity ADD COLUMN IF NOT EXISTS finished_at timestamptz',
  'ALTER TABLE otpmm.activity ADD COLUMN IF NOT EXISTS last_checked timestamptz',
  'CREATE INDEX IF NOT EXISTS member_history ON otpmm.activity(uid,kind,id DESC)',
  'CREATE UNIQUE INDEX IF NOT EXISTS provider_order ON otpmm.activity(provider,provider_id) WHERE provider_id IS NOT NULL',
  "CREATE INDEX IF NOT EXISTS order_sync ON otpmm.activity(uid,state,last_checked) WHERE kind='order'",
 `CREATE TABLE IF NOT EXISTS otpmm.messages(
 id serial PRIMARY KEY, record int REFERENCES otpmm.activity, uid int REFERENCES otpmm.members,
 staff boolean NOT NULL, body text NOT NULL, created timestamptz DEFAULT now())`,
 'CREATE INDEX IF NOT EXISTS thread ON otpmm.messages(record,id)',
 `CREATE TABLE IF NOT EXISTS otpmm.entries(
 id serial PRIMARY KEY, uid int NOT NULL REFERENCES otpmm.members, record int REFERENCES otpmm.activity,
 amount int NOT NULL CHECK(amount<>0), reason text NOT NULL, actor int REFERENCES otpmm.members,
 created timestamptz DEFAULT now(), UNIQUE(record,reason))`,
 'CREATE INDEX IF NOT EXISTS balance ON otpmm.entries(uid)',
 'CREATE TABLE IF NOT EXISTS otpmm.settings(id int PRIMARY KEY, notice text DEFAULT $q$$q$, price int DEFAULT 500 CHECK(price BETWEEN 1 AND 1000000))',
 "ALTER TABLE otpmm.settings ADD COLUMN IF NOT EXISTS options jsonb NOT NULL DEFAULT '{}'::jsonb",
 'INSERT INTO otpmm.settings(id) VALUES(1) ON CONFLICT DO NOTHING',
 'CREATE TABLE IF NOT EXISTS otpmm.log(id serial PRIMARY KEY, actor int, action text, target int, created timestamptz DEFAULT now())'
]
let init
export async function database(){
 const sql=neon(process.env.DATABASE_URL,{fetchOptions:{cache:'no-store'}})
 if(!init)init=(async()=>{
  const [row]=await sql`SELECT to_regclass('otpmm.mobile') IS NOT NULL AS mobile,to_regclass('otpmm.test_archive_v1') IS NOT NULL AND to_regclass('otpmm.notification_reads') IS NOT NULL
   AND EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema='otpmm' AND table_name='activity' AND column_name='provider_id')
   AND EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema='otpmm' AND table_name='sessions' AND column_name='mfa')
   AND EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema='otpmm' AND table_name='members' AND column_name='totp_enabled') AS installed`
  if(!row.installed)await sql.transaction([sql`SELECT pg_advisory_xact_lock(761339101)`,...statements.map(s=>sql.query(s,[])),sql.query(archive,[]),...inboxSchema.map(s=>sql.query(s,[]))])
  if(!row.mobile)await sql.transaction([sql`SELECT pg_advisory_xact_lock(761339101)`,sql`CREATE TABLE IF NOT EXISTS otpmm.mobile(uid int PRIMARY KEY REFERENCES otpmm.members ON DELETE CASCADE,
 pair text UNIQUE,pair_until timestamptz,device text UNIQUE,expires timestamptz,push text,cursor_id bigint DEFAULT 0)`])
 })().catch(e=>{init=null;throw e})
 await init
 return sql
}
export const random=()=>randomBytes(32).toString('hex')
export const hash=value=>createHash('sha256').update(value).digest('hex')
export const isAdmin=(user,admin=process.env.ADMIN_EMAIL)=>Boolean(admin?.trim()&&user?.identity?.startsWith('google:')&&user.email===admin.trim().toLowerCase())
export async function current(sql,token){
 if(!token)return null
 const [user]=await sql`SELECT m.id,m.email,m.identity,s.mfa FROM otpmm.sessions s JOIN otpmm.members m ON s.uid=m.id WHERE s.token=${hash(token)} AND s.expires>now() AND m.active`
 return user?{...user,admin:Boolean(user.mfa)&&isAdmin(user)}:null
}
export async function session(sql,user,mfa=false){
 if(!user?.active)throw Error('Inactive')
 const token=random()
 await sql.transaction([sql`DELETE FROM otpmm.sessions WHERE expires<=now()`,
 sql`INSERT INTO otpmm.sessions(token,uid,expires,mfa) VALUES(${hash(token)},${user.id},now()+interval '24 hours',${mfa===true})`])
 return token
}
export async function limit(sql,key,max){
 const [result]=await sql`INSERT INTO otpmm.limits AS l VALUES(${hash(key)},1,now()+interval '10 minutes')
 ON CONFLICT(bucket) DO UPDATE SET n=CASE WHEN l.until_at<=now() THEN 1 ELSE l.n+1 END,
 until_at=CASE WHEN l.until_at<=now() THEN now()+interval '10 minutes' ELSE l.until_at END RETURNING n`
 if(result.n>max)throw Error('Rate limit')
}
const derive=(password,salt)=>promisify(scrypt)(password,salt,64,{N:32768,r:8,p:3,maxmem:67108864})
export async function passwordLogin(sql,email,password,register){
 email=email.trim().toLowerCase()
 if(!/^\S+@\S+\.\S+$/.test(email)||email.length>200||password.length<12||password.length>128)throw Error('Credentials')
 const identity='local:'+email
 await limit(sql,identity,8)
 const adminEmail=String(process.env.ADMIN_EMAIL||'').trim().toLowerCase()
 const reservedAdmin=Boolean(adminEmail&&email===adminEmail)
 if(register&&reservedAdmin)throw Error('Credentials')
 let member
 if(reservedAdmin){
  ;[member]=await sql`SELECT * FROM otpmm.members WHERE email=${email} AND identity LIKE 'google:%' AND password IS NOT NULL LIMIT 1`
 }else{
  ;[member]=await sql`SELECT * FROM otpmm.members WHERE identity=${identity}`
 }
 const [salt,expected]=member?.password?.split(':')||[random(),'']
 const value=await derive(password,salt)
 if(register&&!member){
  const [user]=await sql`INSERT INTO otpmm.members(identity,email,password) VALUES(${identity},${email},${salt+':'+value.toString('hex')}) RETURNING *`
  return session(sql,user)
 }
 if(register||!expected||!timingSafeEqual(value,Buffer.from(expected,'hex')))throw Error('Credentials')
 if(isAdmin(member)){
  const token=await beginMfaChallenge(sql,member)
  return {mfa:true,token}
 }
 return session(sql,member)
}
export async function googleLogin(sql,profile){
 if(!profile.email_verified||profile.email_verified!==true||!profile.sub||!profile.email)throw Error('Unverified')
 const [member]=await sql`INSERT INTO otpmm.members(identity,email) VALUES(${'google:'+profile.sub},${profile.email.toLowerCase()})
 ON CONFLICT(identity) DO UPDATE SET email=excluded.email RETURNING *`
 if(isAdmin(member)){
  const token=await beginMfaChallenge(sql,member)
  return {mfa:true,token}
 }
 return session(sql,member)
}
export async function updatePassword(sql,user,currentPassword,nextPassword){
 if(!user?.id)throw Error('Credentials')
 if(typeof nextPassword!=='string'||nextPassword.length<12||nextPassword.length>128)throw Error('Password length')
 const [member]=await sql`SELECT * FROM otpmm.members WHERE id=${user.id} AND active`
 if(!member)throw Error('Credentials')
 const local=member.identity.startsWith('local:')
 const admin=isAdmin(member)
 if(!local&&!(admin&&user.admin))throw Error('Password is managed by Google')
 if(member.password){
  if(typeof currentPassword!=='string'||currentPassword.length<1||currentPassword.length>128)throw Error('Current password')
  const [salt,expected]=member.password.split(':')
  const value=await derive(currentPassword,salt)
  if(!expected||!timingSafeEqual(value,Buffer.from(expected,'hex')))throw Error('Current password')
  if(currentPassword===nextPassword)throw Error('Same password')
 }else if(local)throw Error('Current password')
 const salt=random()
 const value=await derive(nextPassword,salt)
 await sql`UPDATE otpmm.members SET password=${salt+':'+value.toString('hex')} WHERE id=${member.id}`
 return member
}
export const cookieOptions={httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'lax',path:'/',maxAge:86400}
export const mfaCookieOptions={...cookieOptions,maxAge:600}
export function origin(){
 const url=new URL(process.env.APP_URL||'https://otpmm.com')
 if(url.protocol!=='https:'&&url.hostname!=='localhost')throw Error('Invalid origin')
 return url.origin
}
