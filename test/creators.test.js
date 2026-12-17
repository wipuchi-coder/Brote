import {sampleCategories} from './sample-categories.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import {Library} from '../lib/store.js'
import {creatorIdentity,extract,pending} from '../public/rules.js'
import {randomUUID} from 'node:crypto'
import {mkdirSync} from 'node:fs'

const post=(id,handle='Aula',title='')=>extract('https://instagram.com/'+(handle?handle+'/':'')+'reel/Demo'+id+'/',title)
const pref={id:1,key:'ig:aula',previous:'',category:'Cocina'}
const rows=db=>db.db.prepare('SELECT * FROM reels ORDER BY id').all()

test('solo futuros persiste al reiniciar, conserva filas y no cambia duplicados',()=>{
  mkdirSync('.verificacion',{recursive:true})
  const path='.verificacion/'+randomUUID()+'.sqlite'
  const db=sampleCategories(new Library(path))
  db.import([...post(1),...post(2)])
  const before=rows(db)
  db.preference(pref)
  db.db.close()
  const again=new Library(path)
  again.import([...post(2),...post(3,'AULA','python'),...post(4,'otra','python')])
  assert.deepEqual(rows(again).slice(0,2),before)
  assert.equal(rows(again)[2].category,'Cocina')
  assert.equal(rows(again)[3].category,'Programación')
  again.db.close()
})
test('recordar es opcional y una edición incompatible se revierte',()=>{
  const db=sampleCategories(new Library())
  db.import(post(1))
  const edit={id:1,title:'Título',note:'Nota',category:'Ciberseguridad'}
  db.edit(edit)
  assert.deepEqual(db.state().creators,[])
  assert.throws(()=>db.edit({...edit,note:'Otra',remember:{key:'ig:distinta',previous:''}}))
  assert.equal(rows(db)[0].note,'Nota')
  db.edit({...edit,remember:pref})
  db.import(post(2))
  assert.equal(rows(db)[1].category,'Ciberseguridad')
  db.edit({...edit,id:2,category:'Finanzas'})
  db.import(post(3))
  assert.equal(rows(db)[2].category,'Ciberseguridad')
})
test('cambiar y olvidar reglas solo afecta nuevas importaciones',()=>{
  const db=sampleCategories(new Library())
  db.import(post(1))
  db.preference(pref)
  db.import(post(2))
  assert.throws(()=>db.preference({...pref,category:'Finanzas'}))
  db.preference({...pref,previous:'Cocina',category:'Finanzas'})
  db.import(post(3))
  db.preference({...pref,previous:'Finanzas',category:null})
  db.import(post(4))
  assert.deepEqual(rows(db).map(r=>r.category),[pending,'Cocina','Finanzas',pending])
})
test('nombre inferido solo si falta cuenta, sin mezclar nombres parecidos',()=>{
  const db=sampleCategories(new Library())
  db.import(post(1,'','Aula en Instagram: ejemplo'))
  db.preference({...pref,key:'name:aula'})
  db.import([...post(2,'','AULA on Instagram: ejemplo'),...post(3,'otra','Aula en Instagram: ejemplo'),...post(4,'','Aula 2 en Instagram: ejemplo')])
  assert.deepEqual(rows(db).map(r=>r.category),[pending,'Cocina',pending,pending])
  assert.equal(creatorIdentity({creator:''}),null)
  assert.throws(()=>db.preference({...pref,id:4,key:'name:aula 2',category:pending}))
})
