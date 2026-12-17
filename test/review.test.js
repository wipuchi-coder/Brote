import {sampleCategories} from './sample-categories.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import {Library} from '../lib/store.js'
import {preview,changeReview} from '../lib/review.js'
import {extract,pending} from '../public/rules.js'

function fixture(){
  const db=sampleCategories(new Library())
  db.import(['Claude','Windows','Claude Windows','Python','empleo'].flatMap((t,i)=>extract(t+' instagram.com/reel/ABC'+i)))
  db.edit({id:5,title:'empleo',category:pending,note:''})
  return db
}
function act(db,ids,override={}){
  const {version,undo}=preview(db.db)
  return changeReview(db,{version,action:ids?'apply':'undo',confirmed:true,ids,key:undo?.key,...override})
}
test('vista previa sin escrituras ni propuestas ambiguas, manuales o clasificadas',()=>{
  const db=fixture()
  db.db.exec('PRAGMA query_only=ON')
  const result=preview(db.db)
  assert.equal(result.total,4)
  assert.deepEqual(result.items.map(i=>i.id),[1,2])
  assert.equal(result.counts.ambigua,1)
  assert.equal(result.counts.manual,1)
})
test('selección individual y masiva con reversión del último lote',()=>{
  const db=fixture()
  assert.equal(act(db,[1]).changed,1)
  assert.equal(preview(db.db).items.length,1)
  act(db)
  assert.equal(act(db,[1,2]).changed,2)
  db.edit({id:1,title:'Claude',category:'IA y automatización',note:'Conservar'})
  assert.equal(act(db).changed,2)
  const r=db.state().reels.find(r=>r.id===1)
  assert.equal(r.note,'Conservar')
  assert.equal(r.manual,0)
  assert.equal(r.category,pending)
  assert.throws(()=>act(db))
})
test('rechaza lotes inválidos, sin confirmación o desactualizados',()=>{
  const db=fixture()
  for(const ids of [[],[1,1],[1,3],[1,4],[1,5]]) assert.throws(()=>act(db,ids))
  assert.throws(()=>act(db,[1],{confirmed:false}))
  const {version}=preview(db.db)
  db.edit({id:2,title:'Vacantes',category:'',note:''})
  assert.throws(()=>act(db,[1],{version}))
  assert.equal(preview(db.db).undo,null)
})
test('deshacer es atómico y respeta correcciones posteriores',()=>{
  const db=fixture()
  act(db,[1,2])
  db.edit({id:2,category:'Cocina',title:'Windows',note:''})
  assert.throws(()=>act(db))
  const rows=db.state().reels
  assert.equal(rows.find(r=>r.id===1).category,'IA y automatización')
  assert.equal(rows.find(r=>r.id===2).category,'Cocina')
})
