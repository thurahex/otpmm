import './style.css'
import './compact.css'
import {cookies} from 'next/headers'
export const metadata={title:'otpmm | SMS',robots:'noindex'}
export default async function Layout({children}:{children:React.ReactNode}){
 const jar=await cookies()
 return <html lang={jar.get('lang')?.value==='en'?'en':'my'} data-theme={jar.get('theme')?.value}><body>{children}</body></html>
}

