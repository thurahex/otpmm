'use client'
import {useFormStatus} from 'react-dom'

export default function Submit({children,pending,disabled=false,...props}){
 const state=useFormStatus()
 const busy=state.pending
 return <button {...props} disabled={busy||disabled} aria-busy={busy||undefined}>{busy&&pending?pending:children}</button>
}
