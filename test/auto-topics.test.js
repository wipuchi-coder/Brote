import {sampleCategories} from './sample-categories.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {mkdirSync} from 'node:fs'
import {Library} from '../lib/store.js'
import {applyTopics} from '../lib/auto-topics.js'
import {validationStore} from '../lib/validation.js'
import {examples} from '../desktop/validate.mjs'
import {simulationProbe} from '../lib/simulation-probe.js'
import {pending} from '../public/rules.js'

test('clasifica una vez, respeta correcciones, rechazos y edición manual',()=>{
  mkdirSync('.verificacion',{recursive:true})
  const file='.verificacion/'+randomUUID()+'.sqlite'
  const rows=examples()
  const lib=sampleCategories(new Library())
  lib.import(rows.map(({url})=>({url,title:''})))
  const probe=simulationProbe(rows.map(r=>r.url),{validation:true})
  for(const {url,title} of rows) probe.observe({extendedTextMessage:{matchedText:url,title}},[{url}])
  const store=validationStore(rows,file)
  store.save(probe.suggestions())
  const [a,b,c]=store.current()
  store.decide({...a,decision:'rechazada'})
  store.decide({...b,decision:'corregida',correction:'Idiomas'})
  store.decide({...c,decision:'aceptada'})
  store.close()
  lib.edit({id:4,title:'',category:'Finanzas',note:'nota'})
  assert.equal(applyTopics(lib.db,file),58)
  const get=id=>lib.db.prepare('SELECT * FROM reels WHERE id=?').get(id)
  assert.equal(get(1).category,pending)
  assert.equal(get(2).category,'Idiomas')
  assert.equal(get(2).manual,1)
  assert.equal(get(3).manual,0)
  assert.equal(get(4).category,'Finanzas')
  const change={id:4,manual:1,previous:'Finanzas',category:'Cocina'}
  lib.changeCategory(change)
  assert.throws(()=>lib.changeCategory(change))
  assert.throws(()=>lib.changeCategory({...change,previous:'Cocina',category:'inventada'}))
  lib.changeCategory({id:3,manual:0,previous:get(3).category,category:pending})
  assert.equal(applyTopics(lib.db,file),0)
  assert.equal(get(3).category,pending)
  assert.equal(get(4).note,'nota')
  lib.db.close()
})
