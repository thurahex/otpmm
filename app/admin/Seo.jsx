import {pages} from '../../lib/seo.mjs'
export default function Seo({seo,base,update}){
 return <form className="settingsBox" action={update} style={{marginTop:16}}>
  {base}<h3>Search and social previews</h3>
  <small>Leave a field blank to use its default. Aim for 50–60 characters for titles and 140–160 for descriptions.</small>
  {Object.entries(pages).map(([key,[label,title,description]])=>
   <details key={key} style={{padding:'12px 0'}}>
    <summary style={{cursor:'pointer',fontWeight:600}}>{label}</summary>
    <label>Page title<input name={key+'Title'} maxLength={80} placeholder={title} defaultValue={seo?.[key]?.title}/></label>
    <label>Description<textarea name={key+'Description'} rows={3} maxLength={200} placeholder={description} defaultValue={seo?.[key]?.description}/></label>
   </details>)}
  <div className="foot"><button name="op" value="seo">Save SEO</button></div>
 </form>
}
