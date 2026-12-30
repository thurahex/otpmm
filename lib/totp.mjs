import {createHmac,randomBytes,timingSafeEqual} from 'node:crypto'

const ALPHABET='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'

export function base32Encode(buffer){
 let bits=0,value=0,output=''
 for(const byte of buffer){
  value=(value<<8)|byte;bits+=8
  while(bits>=5){output+=ALPHABET[(value>>>(bits-5))&31];bits-=5}
 }
 if(bits>0)output+=ALPHABET[(value<<(5-bits))&31]
 return output
}

export function base32Decode(text){
 const clean=String(text||'').toUpperCase().replace(/[\s=-]/g,'')
 if(!clean||!/^[A-Z2-7]+$/.test(clean))throw Error('Invalid base32 secret')
 let bits=0,value=0,bytes=[]
 for(const char of clean){
  const index=ALPHABET.indexOf(char)
  if(index<0)throw Error('Invalid base32 secret')
  value=(value<<5)|index;bits+=5
  if(bits>=8){bytes.push((value>>>(bits-8))&255);bits-=8}
 }
 return Buffer.from(bytes)
}

export function generateSecret(bytes=20){
 return base32Encode(randomBytes(bytes))
}

export function formatSecret(secret){
 return String(secret||'').replace(/(.{4})/g,'$1 ').trim()
}

export function totpStep(time=Date.now(),period=30){
 return Math.floor(Number(time)/1000/period)
}

function codeForCounter(secret,counter,digits){
 const key=base32Decode(secret)
 const message=Buffer.alloc(8)
 message.writeBigUInt64BE(BigInt(counter))
 const digest=createHmac('sha1',key).update(message).digest()
 const offset=digest[digest.length-1]&0xf
 const binary=((digest[offset]&0x7f)<<24)|((digest[offset+1]&0xff)<<16)|((digest[offset+2]&0xff)<<8)|(digest[offset+3]&0xff)
 return String(binary%(10**digits)).padStart(digits,'0')
}

export function totpCode(secret,{time=Date.now(),period=30,digits=6}={}){
 return codeForCounter(secret,totpStep(time,period),digits)
}

export function verifyTotp(secret,code,{time=Date.now(),window=1,period=30,digits=6,lastStep=null}={}){
 const value=String(code||'').replace(/\s+/g,'')
 if(!new RegExp(`^\\d{${digits}}$`).test(value))return null
 const current=totpStep(time,period)
 const previous=lastStep==null?null:Number(lastStep)
 for(let offset=-window;offset<=window;offset++){
  const counter=current+offset
  if(counter<0||(previous!=null&&counter<=previous))continue
  const expected=codeForCounter(secret,counter,digits)
  if(expected.length===value.length&&timingSafeEqual(Buffer.from(expected),Buffer.from(value)))return counter
 }
 return null
}

export function provisioningUri({secret,email,issuer='otpmm'}){
 const label=encodeURIComponent(issuer+':'+email)
 const params=new URLSearchParams({secret,issuer,algorithm:'SHA1',digits:'6',period:'30'})
 return `otpauth://totp/${label}?${params.toString()}`
}
