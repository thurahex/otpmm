import {methods} from '../../lib/payments.mjs'
import {update} from '../portal/actions'
import './payments.css'
export default function Payments({cfg,base}){
 const list=methods(cfg)
 return <section className="payments">
 <div className="row"><h2>Manual top-ups</h2><a href="/admin?section=deposit&status=pending">Review pending ↗</a><a href="/admin?section=ledger">Ledger ↗</a></div>
 <form action={update} className="row">{base}<label><input type="checkbox" name="enabled" defaultChecked={cfg.deposits}/> Accept requests</label><button name="op" value="paymentSwitch">Save</button></form>
 <p>Verify incoming payments in your account before approval. SMS fulfillment is unavailable. Only enter public transfer details.</p>
 {[{},...list].map(m=><details key={m.id||'new'} open={!m.id&&!list.length}>
 <summary>{m.id?m.name+' · '+m.account+' · '+(m.enabled?'Enabled':'Disabled'):'+ Add payment method'}</summary>
 <form action={update}>{base}
 <input type="hidden" name="method" value={m.id||''}/><input type="hidden" name="version" value={m.version||''}/>
 <div className="paymentGrid">
 <label>Service<input required name="name" maxLength={50} placeholder="KBZPay, WavePay, bank…" defaultValue={m.name}/></label>
 <label>Recipient<input required name="recipient" maxLength={80} defaultValue={m.recipient}/></label>
 <label>Account or phone<input name="account" required maxLength={180} defaultValue={m.account}/></label>
 <label>Instructions<input name="note" maxLength={240} defaultValue={m.note}/></label>
 {['min','max'].map(k=><label key={k}>{k==='min'?'Minimum':'Maximum'} MMK<input type="number" min="1" max="1000000" name={k} required defaultValue={m[k]??(k==='min'?1:1000000)}/></label>)}
 </div><div className="row"><label><input type="checkbox" name="enabled" defaultChecked={m.enabled}/> Enabled</label>
 <button name="op" value="saveMethod">Save method</button>{m.id&&!m.enabled&&<button className="danger" name="op" value="removeMethod" formNoValidate>Remove disabled method</button>}</div></form>
 </details>)}
 </section>
}
