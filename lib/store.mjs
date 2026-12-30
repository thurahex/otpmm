import { DatabaseSync } from 'node:sqlite'
import {randomBytes, createHash, argon2Sync, timingSafeEqual} from 'node:crypto'
export const digest = s => createHash('sha256').update(s).digest('hex')
const password = (message,nonce)=>argon2Sync('argon2id',{message,nonce,memory:65536,passes:3,parallelism:1,tagLength:32})
export function connect(file='otpmm.sqlite'){
 const db=new DatabaseSync(file)
 db.exec(`
 PRAGMA busy_timeout=5000;
 CREATE TABLE IF NOT EXISTS receipts(rid INTEGER PRIMARY KEY REFERENCES records,object_key TEXT UNIQUE NOT NULL,bytes INTEGER NOT NULL CHECK(bytes>0),ready INTEGER DEFAULT 0);
 CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY,email TEXT UNIQUE,salt TEXT,hash BLOB,admin INTEGER DEFAULT 0,active INTEGER DEFAULT 1);
 CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,uid INTEGER REFERENCES users,expires INTEGER);
 CREATE TABLE IF NOT EXISTS settings(id INTEGER PRIMARY KEY,brand TEXT,notice TEXT);
 INSERT OR IGNORE INTO settings VALUES(1,'otpmm','');
 CREATE TABLE IF NOT EXISTS services(id INTEGER PRIMARY KEY,title TEXT UNIQUE,price INTEGER CHECK(price>0),enabled INTEGER);
 INSERT OR IGNORE INTO services VALUES(1,'Myanmar • SMS sandbox',500,1),(2,'Thailand • SMS sandbox',850,1);
 CREATE TABLE IF NOT EXISTS records(id INTEGER PRIMARY KEY,uid INTEGER REFERENCES users,kind TEXT,title TEXT,amount INTEGER,status TEXT,ref TEXT UNIQUE,created TEXT DEFAULT CURRENT_TIMESTAMP);
 CREATE TABLE IF NOT EXISTS ledger(id INTEGER PRIMARY KEY,uid INTEGER REFERENCES users,rid INTEGER REFERENCES records,amount INTEGER,created TEXT DEFAULT CURRENT_TIMESTAMP,UNIQUE(rid,amount));
 CREATE TABLE IF NOT EXISTS messages(id INTEGER PRIMARY KEY,rid INTEGER REFERENCES records,uid INTEGER REFERENCES users,body TEXT,created TEXT DEFAULT CURRENT_TIMESTAMP);
 CREATE TABLE IF NOT EXISTS audit(id INTEGER PRIMARY KEY,uid INTEGER,action TEXT,target TEXT,created TEXT DEFAULT CURRENT_TIMESTAMP);
 CREATE TABLE IF NOT EXISTS attempts(email TEXT,stamp INTEGER);
 `)
 const one=(q,...p)=>db.prepare(q).get(...p)
 const all=(q,...p)=>db.prepare(q).all(...p)
 const run=(q,...p)=>db.prepare(q).run(...p).lastInsertRowid
 const balance=id=>one('SELECT coalesce(sum(amount),0) total FROM ledger WHERE uid=?',id).total
 const user=token=>one('SELECT id,email,admin FROM users JOIN sessions ON uid=id WHERE token=? AND expires>? AND active=1',digest(token),Date.now())
 function auth(email,pass,signup){
  email=email.trim().toLowerCase()
  if(!/^\S+@\S+\.\S+$/.test(email)||email.length>200||pass.length<12||pass.length>128)throw Error()
  run('DELETE FROM attempts WHERE stamp<?',Date.now()-600000)
  if(one('SELECT count(*) n FROM attempts WHERE email=?',email).n>=6)throw Error()
  run('INSERT INTO attempts VALUES(?,?)',email,Date.now())
  if(signup){
   const salt=randomBytes(20).toString('hex')
   run('INSERT INTO users(email,salt,hash) VALUES(?,?,?)',email,salt,password(pass,salt))
  }
  const u=one('SELECT * FROM users WHERE email=?',email)
  if(!u?.active||!timingSafeEqual(password(pass,u.salt),u.hash))throw Error()
  const token=randomBytes(32).toString('hex')
  run('DELETE FROM attempts WHERE email=?',email)
  run('DELETE FROM sessions WHERE expires<=?',Date.now())
  run('INSERT INTO sessions VALUES(?,?,?)',digest(token),u.id,Date.now()+86400000)
  return token
 }
 function act(token,op,data){
  db.exec('BEGIN IMMEDIATE')
  try{
   const u=user(token)
   if(!u)throw Error()
   const id=Number(data.id||0), amount=Number(data.amount)
   const valid=Number.isSafeInteger(amount)&&amount>0&&amount<=10000000
   const title=String(data.title||'').trim().slice(0,500)
   const r=one('SELECT * FROM records WHERE id=?',id)
   const post=(uid,rid,n)=>run('INSERT INTO ledger(uid,rid,amount) VALUES(?,?,?)',uid,rid,n)
   if(op==='deposit'&&valid&&/^[a-z0-9-]{5,40}$/i.test(title)){
    run("INSERT INTO records(uid,kind,title,amount,status,ref) VALUES(?,'deposit',?,?,'pending',?)",u.id,title,amount,'pay:'+title.toLowerCase())
   }else if(op==='buy'){
    const s=one('SELECT * FROM services WHERE id=? AND enabled=1',id)
    if(!s||amount!==s.price||balance(u.id)<amount||!data.key)throw Error()
    const rid=run("INSERT INTO records(uid,kind,title,amount,status,ref) VALUES(?,'order',?,?,'simulated',?)",u.id,s.title,amount,'order:'+data.key)
    post(u.id,rid,-amount)
   }else if(op==='ticket'&&title){
    run("INSERT INTO records(uid,kind,title,amount,status) VALUES(?,'ticket',?,0,'open')",u.id,title)
   }else if(r?.kind==='ticket'&&r.status==='open'&&(u.admin||r.uid===u.id)&&op==='reply'&&title){
    run('INSERT INTO messages(rid,uid,body) VALUES(?,?,?)',id,u.id,title)
   }else if(!u.admin)throw Error()
   else if(r?.status==='pending'&&['approve','reject'].includes(op)){
    if(op==='approve')post(r.uid,id,r.amount)
    run('UPDATE records SET status=? WHERE id=?',op==='approve'?'approved':'rejected',id)
   }else if(r?.status==='simulated'&&op==='refund'){
    post(r.uid,id,r.amount)
    run("UPDATE records SET status='refunded' WHERE id=?",id)
   }else if(r?.status==='open'&&op==='close')run("UPDATE records SET status='closed' WHERE id=?",id)
   else if(op==='toggle'&&id!==u.id){
    run('UPDATE users SET active=1-active WHERE id=? AND admin=0',id)
    run('DELETE FROM sessions WHERE uid=?',id)
   }else if(op==='brand'&&title)run('UPDATE settings SET brand=?,notice=?',title.slice(0,28),String(data.notice||'').slice(0,250))
   else if(op==='service'&&title&&valid){
    if(id)run('UPDATE services SET title=?,price=?,enabled=? WHERE id=?',title.slice(0,60),amount,data.enabled?1:0,id)
    else run('INSERT INTO services(title,price,enabled) VALUES(?,?,1)',title.slice(0,60),amount)
   }else throw Error()
   run('INSERT INTO audit(uid,action,target) VALUES(?,?,?)',u.id,op,String(id))
   db.exec('COMMIT')
  }catch(e){db.exec('ROLLBACK');throw e}
 }
 return {one,all,run,balance,user,auth,act,close:()=>db.close()}
}
