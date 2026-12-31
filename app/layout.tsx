import './style.css'
import './compact.css'
import {cookies} from 'next/headers'
export const metadata={title:'OTPMM | SMS',applicationName:'OTPMM',
 icons:{icon:[{url:'/favicon.ico',sizes:'16x16 32x32'},{url:'/icon.svg',type:'image/svg+xml',sizes:'any'}],apple:'/icon.png'},
 manifest:'/site.webmanifest',robots:'noindex'}
export default async function Layout({children}:{children:React.ReactNode}){
 const jar=await cookies()
 return <html lang={jar.get('lang')?.value==='en'?'en':'my'} data-theme={jar.get('theme')?.value}><body>{children}</body></html>
}

