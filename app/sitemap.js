import {pages,urlFor} from '../lib/seo.mjs'
export default function sitemap(){
 return Object.keys(pages).map(key=>({url:urlFor(key)}))
}
