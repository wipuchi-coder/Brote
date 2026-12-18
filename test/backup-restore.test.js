import test from 'node:test'
import assert from 'node:assert/strict'
import {Library} from '../lib/store.js'
import {webClient} from '../public/data-web.js'
import {seal,digest} from '../public/backup.js'

const items=Array.from({length:5},(_,i)=>({url:'https://vimeo.com/1234'+i,title:'Clase '+i,create:'Música'}))
const clock=()=>new Date(2026,1,3,12)
function setup(t){
  const db=new Library(':memory:',clock)
  t.after(()=>db.db.close())
  db.manualImport(items)
  const id=db.categories()[1].id
  db.prioritize([id])
  db.edit({id:1,title:'Piano',category:'Música',note:'Nota'})
  db.edit({id:1,done:true})
  let raw=null,full=false
  const api=webClient({getItem:()=>raw,setItem:(_,v)=>{if(full)throw Error();raw=v}},clock)
  return {db,api,quota:()=>{full=true}}
}
async function request(before,incoming,mode='replace'){
  const {createdAt,sha256}=await seal(before)
  return {mode,file:await seal(incoming),revision:await digest(before),prior:{createdAt,sha256},confirmed:true}
}
test('SQLite → Web → SQLite preserva tareas, fechas, categorías, marcas y notas',async t=>{
  const {db,api}=setup(t)
  db.set('creators',[{key:'ig:aula',label:'@aula',category:'Música'}])
  const key=crypto.randomUUID()
  db.set('lastReview',{key,items:[{id:1,suggestion:'Música'}]})
  db.set('evaluation.votes.'+key,{1:'yes'})
  db.set('other','omitido')
  const before=db.backup()
  assert.ok(!JSON.stringify(before).includes('omitido'))
  await api('restore',await request(await api('backup'),before))
  assert.equal((await api('state')).reels.find(r=>r.done).done,'2026-2-3')
  assert.deepEqual(await api('backup'),before)
  await db.restore(await request(db.backup(),await api('backup')))
  assert.deepEqual(db.backup(),before)
})
test('Web → SQLite completa fecha y crea tarea para el progreso',async t=>{
  const {db,api}=setup(t)
  await api('manual-import',{items})
  await api('edit',{url:items[0].url,done:true,note:'Web'})
  await db.restore(await request(db.backup(),await api('backup')))
  assert.equal(db.backup().tasks[0].day,'2026-02-03')
  assert.equal(db.state().reels.find(r=>r.done).note,'Web')
})
for(const web of [true,false]){
  const name=web?'Web':'SQLite'
  for(const reason of ['respaldo ausente','respaldo distinto','sin confirmar','modo inválido','estado obsoleto','archivo alterado']){
    test(name+' conserva todo ante '+reason,async t=>{
      const {db,api}=setup(t)
      const read=()=>web?api('backup'):db.backup()
      const before=await read()
      const req=await request(before,web?db.backup():await api('backup'))
      if(reason==='respaldo ausente') delete req.prior
      if(reason==='respaldo distinto') req.prior.sha256='0'
      if(reason==='sin confirmar') req.confirmed=false
      if(reason==='modo inválido') req.mode='otro'
      if(reason==='estado obsoleto') req.revision='anterior'
      if(reason==='archivo alterado') req.file.data.goal=9
      await assert.rejects(web?api('restore',req):db.restore(req))
      assert.deepEqual(await read(),before)
    })
  }
  test(name+' combinación repetible y sin sobrescribir notas',async t=>{
    const {db,api}=setup(t)
    const incoming=db.backup()
    if(web) await api('restore',await request(await api('backup'),incoming))
    const before=web?await api('backup'):db.backup()
    const changed=structuredClone(incoming)
    changed.reels[0].note='Distinta'
    const req=await request(before,changed,'merge')
    delete req.prior
    if(web)await api('restore',req)
    else await db.restore(req)
    assert.deepEqual(web?await api('backup'):db.backup(),before)
  })
}
test('cuota agotada deja intacto el almacenamiento',async t=>{
  const {db,api,quota}=setup(t)
  const before=await api('backup')
  quota()
  await assert.rejects(api('restore',await request(before,db.backup())),/espacio/)
  assert.deepEqual(await api('backup'),before)
})
test('SQLite revierte un fallo después del borrado',async t=>{
  const {db,api}=setup(t)
  const before=db.backup()
  db.db.exec("CREATE TRIGGER fail BEFORE INSERT ON categories BEGIN SELECT RAISE(ABORT,'prueba'); END")
  await assert.rejects(db.restore(await request(before,await api('backup'))),/prueba/)
  assert.deepEqual(db.backup(),before)
})

test('combinar con otra biblioteca respeta la meta y ambos avances',async t=>{
  const {db,api}=setup(t)
  const url='https://vimeo.com/987654'
  await api('manual-import',{items:[{url,title:'Clase nueva',create:'Historia'}]})
  await api('edit',{url,done:true})
  await db.restore(await request(db.backup(),await api('backup'),'merge'))
  const state=db.state()
  assert.equal(state.reels.length,6)
  assert.equal(state.tasks.length,3)
  assert.equal(state.reels.filter(r=>r.done).length,2)
  assert.equal(state.reels.find(r=>r.url===url).category,'Historia')
})
test('bloqueo de sesión impide escribir después de validar',async t=>{
  const {db,api}=setup(t)
  const before=db.backup()
  await assert.rejects(db.restore(await request(before,await api('backup')),()=>false))
  assert.deepEqual(db.backup(),before)
})
for(const n of [597,1000,10000]){
  test('ida y vuelta de '+n+' vídeos sintéticos',async t=>{
    const {db,api}=setup(t)
    await api('manual-import',{items:Array.from({length:n},(_,i)=>({url:'https://vimeo.com/'+(100000+i),title:'Clase '+i}))})
    const original=await api('backup')
    await db.restore(await request(db.backup(),original))
    const windows=db.backup()
    assert.equal(windows.reels.length,n)
    assert.deepEqual(windows.reels.map(r=>r.url),original.reels.map(r=>r.url))
    await api('restore',await request(original,windows))
    assert.deepEqual(await api('backup'),windows)
  })
}
