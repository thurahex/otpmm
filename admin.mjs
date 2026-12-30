import {connect} from './lib/store.mjs'
const d=connect()
const email=process.argv[2]?.toLowerCase()
if(!email||!d.one('SELECT id FROM users WHERE email=?',email))throw Error('Register this email locally first')
d.run('UPDATE users SET admin=1 WHERE email=?',email)
d.run('DELETE FROM sessions WHERE uid=(SELECT id FROM users WHERE email=?)',email)
console.log('Administrator enabled. Sign in again.')
d.close()
