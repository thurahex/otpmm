import {methods} from '../../lib/payments.mjs'
import MethodEditor from './MethodEditor'
import {update} from '../portal/actions'
import {ArrowUpRight,BookOpen,Inbox,Landmark,WalletCards} from 'lucide-react'
import './payments.css'

const money=n=>Number(n).toLocaleString('en-US')
export default function Payments({cfg,base,pending}){
 const list=methods(cfg),active=list.filter(m=>m.enabled).length
 const status=cfg.paused?'Maintenance':!cfg.deposits?'Paused':active?'Accepting requests':'No active methods'
 return <section className="payHub" aria-label="Manual top-ups">
  <div className="paySummary">
   <div className="payPanel payMode">
    <div><h2>Manual top-ups</h2><span className={status==='Accepting requests'?'payTag on':'payTag'}>{status}</span></div>
    {cfg.paused?<a href="/admin?section=settings">Emergency settings <ArrowUpRight size={15}/></a>:
    <form action={update}>{base}{!cfg.deposits&&<input type="hidden" name="enabled" value="on"/>}
     <button className="payOutline" name="op" value="paymentSwitch">{cfg.deposits?'Pause requests':'Enable requests'}</button>
    </form>}
   </div>
   <a className="payPanel payShortcut" href="/admin?section=deposit&status=pending"><Inbox size={20}/><span>Pending review<strong>{money(pending)}</strong></span><ArrowUpRight size={16}/></a>
   <a className="payPanel payShortcut" href="/admin?section=ledger"><BookOpen size={20}/><span>Wallet history<strong>View ledger</strong></span><ArrowUpRight size={16}/></a>
  </div>
  <div className="payPanel">
   <div className="paySection"><div><h2>Payment methods</h2><small>{active} active · {list.length} of 20 used</small></div>
    {list.length<20&&<MethodEditor base={base}/>}
   </div>
   {!list.length&&<div className="payEmpty"><WalletCards size={34}/><h3>Add your first receiving account</h3><p>Choose a wallet or bank and enter the details customers need to transfer MMK.</p></div>}
   {list.length>0&&<div className="payLine payLabels"><span>Service</span><span>Receiving account</span><span>Limits · MMK</span><span>Status</span><span/></div>}
   {list.map(m=><div className="payLine" key={m.id}>
    <div className="payName"><Landmark size={18}/><strong>{m.name}</strong></div>
    <div className="payAccount">{m.recipient&&<strong>{m.recipient}</strong>}<span>{m.account}</span></div>
    <div className="payLimits">{money(m.min)} – {money(m.max)} <small>MMK</small></div>
    <span className={'payTag'+(m.enabled?' on':'')}>{m.enabled?'Enabled':'Disabled'}</span>
    <MethodEditor m={m} base={base}/>
   </div>)}
  </div>
  <p className="payHelp">Verify each transfer in the receiving account before approving it. SMS purchases are unavailable.</p>
 </section>
}
