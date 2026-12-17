import test from 'node:test'
import assert from 'node:assert/strict'
import {Library} from '../lib/store.js'
import {webClient} from '../public/data-web.js'

const a={url:'https://www.instagram.com/reel/Prueba1/',title:'A',create:'Arte'}
const b={...a,url:'https://www.instagram.com/reel/Prueba2/'}
for(const web of [true,false]){
  const name=web?'Web':'SQLite'
  function setup(t){
    let raw=null
    const api=webClient({getItem:()=>raw,setItem:(_,v)=>{raw=v}})
    const db=web?null:new Library()
    t.after(()=>db?.db.close())
    return {save:async items=>web?api('manual-import',{items}):db.manualImport(items),
      state:async()=>web?api('state'):db.state()}
  }
  test(name+' guarda una categoría compartida',async t=>{
    const {save,state}=setup(t)
    assert.equal((await save([a,b,a])).added,2)
    const {categories,reels}=await state()
    assert.equal(categories.length,2)
    assert.ok(reels.every(r=>r.categoryId===categories[1].id))
  })
  test(name+' no sobrescribe existentes',async t=>{
    const {save,state}=setup(t)
    await save([a])
    const before=await state()
    await save([{...a,title:'Cambio',create:'Otra'}])
    assert.deepEqual(await state(),before)
  })
  test(name+' lote inválido no deja categorías ni vídeos',async t=>{
    const {save,state}=setup(t)
    const before=await state()
    await assert.rejects(save([a,{...b,url:'inválida'}]))
    assert.deepEqual(await state(),before)
  })
}

test('la cuota web conserva el estado previo sin categorías parciales',async()=>{
  let raw=null,full=false
  const api=webClient({getItem:()=>raw,setItem:(_,v)=>{if(full) throw Error();raw=v}})
  await api('manual-import',{items:[a]})
  const before=raw
  full=true
  await assert.rejects(api('manual-import',{items:[{...b,create:'Nueva'}]}),/espacio/)
  assert.equal(raw,before)
})
test('SQLite revierte categorías y vídeos ante un fallo de escritura',t=>{
  const db=new Library()
  t.after(()=>db.db.close())
  db.db.exec("CREATE TRIGGER fail BEFORE INSERT ON reels WHEN NEW.title='B' BEGIN SELECT RAISE(ABORT,'prueba'); END")
  assert.throws(()=>db.manualImport([a,{...b,title:'B'}]),/prueba/)
  assert.equal(db.categories().length,1)
  assert.equal(db.state().reels.length,0)
})
