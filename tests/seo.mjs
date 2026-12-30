import test from 'node:test'
import assert from 'node:assert/strict'
import {metadataFor,readSeo} from '../lib/seo.mjs'
test('SEO settings apply only to public pages',()=>{
 const form=new FormData()
 form.set('homeTitle',' Custom ')
 const meta=metadataFor('home',readSeo(form))
 assert.equal(meta.openGraph.title,'Custom')
 assert.equal(meta.alternates.canonical,'https://otpmm.com/')
 assert.ok(meta.description)
 for(const key of ['wallet','orders','admin','constructor','signup'])assert.equal(metadataFor(key).robots.index,false)
 form.set('termsDescription','x'.repeat(201))
 assert.throws(()=>readSeo(form))
})
