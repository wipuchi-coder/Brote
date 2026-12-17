import {sampleCategories} from './sample-categories.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import {Library} from '../lib/store.js'
import {evaluation,vote} from '../lib/evaluation.js'
import {preview,changeReview} from '../lib/review.js'
import {extract} from '../public/rules.js'
import {randomUUID} from 'node:crypto'
import {mkdirSync} from 'node:fs'

function apply(lib,ids){
  const {version,undo}=preview(lib.db)
  changeReview(lib,{version,action:ids?'apply':'undo',ids,key:undo?.key,confirmed:true})
}
function fixture(path){
  const lib=sampleCategories(new Library(path))
  lib.import(Array.from({length:27},(_,i)=>extract((i%2?'Windows':'Claude')+' instagram.com/reel/Demo'+i)[0]))
  apply(lib,Array.from({length:26},(_,i)=>i+1))
  return lib
}
test('sin valoraciones no se presupone precisión',()=>{
  const empty=new Library()
  assert.equal(evaluation(empty).coverage.ratio,null)
  const lib=fixture()
  lib.db.exec('PRAGMA query_only=ON')
  const result=evaluation(lib)
  assert.equal(result.summary.precision,null)
  assert.equal(result.summary.left,26)
  assert.equal(result.coverage.ratio,26/27)
})
test('26 votos, cambios y dudas sin escribir en reels, tareas o historial de deshacer',()=>{
  const lib=fixture()
  const snapshot=()=>['reels','tasks','reel_meta'].map(t=>lib.db.prepare('SELECT * FROM '+t).all()).concat(lib.get('lastReview'))
  const before=snapshot()
  const {key}=evaluation(lib)
  for(let id=1;id<=26;id++) vote(lib,{key,id,previous:null,value:id<=20?'yes':id<=25?'no':'unsure'})
  const result=evaluation(lib)
  assert.deepEqual(result.summary,{total:26,correct:20,wrong:5,unsure:1,judged:25,left:0,precision:0.8})
  assert.equal(result.topics.length,2)
  assert.equal(vote(lib,{key,id:26,previous:'unsure',value:'yes'}).summary.precision,21/26)
  assert.equal(vote(lib,{key,id:1,previous:'yes',value:null}).summary.left,1)
  assert.deepEqual(snapshot(),before)
})
test('rechazo de votos inválidos, ajenos y de pestañas desactualizadas',()=>{
  const lib=fixture()
  const data={key:evaluation(lib).key,id:1,previous:null,value:'yes'}
  vote(lib,data)
  for(const override of [{id:27},{key:'otro'},{id:2,value:'x'},{value:'no'}])
    assert.throws(()=>vote(lib,{...data,...override}))
  assert.equal(evaluation(lib).summary.correct,1)
})
test('la evaluación original sobrevive a ediciones, nuevos lotes, deshacer y reinicio',()=>{
  mkdirSync('.verificacion',{recursive:true})
  const path='.verificacion/'+randomUUID()+'.sqlite'
  const lib=fixture(path)
  const {key,items}=evaluation(lib)
  vote(lib,{key,id:1,previous:null,value:'no'})
  lib.edit({id:1,title:'Ejemplo',category:'Cocina',note:''})
  apply(lib,[27])
  apply(lib)
  lib.db.close()
  const reopened=new Library(path)
  const result=evaluation(reopened,key)
  assert.equal(result.batches.length,2)
  assert.equal(result.items[0].suggestion,items[0].suggestion)
  assert.equal(result.summary.precision,0)
  reopened.db.close()
})
