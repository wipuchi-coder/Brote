import {sampleCategories} from './sample-categories.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync,readFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {Library} from '../lib/store.js'
import {buildServer} from '../server.js'
import {once} from 'node:events'

const items=Array.from({length:112},(_,i)=>({title:'',url:'https://www.instagram.com/reel/Prueba'+i+'/'}))
test('guardar 112 vídeos en uso, proteger el destino y reabrir con el progreso intacto',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'brote-test-'))
  const file=join(dir,'library.sqlite')
  const db=sampleCategories(new Library())
  const server=buildServer(db,{status:'Conectado'},undefined,()=>db.persist(file))
  t.after(async()=>{
    await new Promise(resolve=>server.close(resolve))
    db.db.close()
    rmSync(dir,{recursive:true,force:true})
  })
  db.import(items)
  db.setGoal(5)
  const id=db.state().tasks[0]
  db.edit({id,title:'Personal',category:'Idiomas',note:'Nota de prueba'})
  db.edit({id,done:true})
  const before=db.state()
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  const origin='http://127.0.0.1:'+server.address().port
  const post=(path,data,token)=>fetch(origin+'/'+path,{method:'POST',headers:{origin,
    'content-type':'application/json',authorization:'Bearer '+token},body:JSON.stringify(data)})
  assert.equal((await post('persist',{confirmed:true})).status,401)
  const {token}=await (await post('login',{code:server.issuePanelCode()})).json()
  assert.equal((await post('persist',{confirmed:true,demo:true},token)).status,400)
  assert.equal((await post('persist',{},token)).status,400)
  assert.equal((await post('persist',{confirmed:true},token)).status,200)
  assert.deepEqual(db.state(),before)
  assert.equal((await (await post('state',{},token)).json()).temporaryLibrary,false)
  assert.equal(db.import(items).added,0)
  db.import([{title:'',url:'https://vimeo.com/123456'}])
  const reopened=new Library(file)
  try {
    assert.equal(reopened.state().reels.length,113)
    assert.deepEqual(reopened.state(),db.state())
  } finally {reopened.db.close()}
  const original=readFileSync(file)
  const other=new Library()
  try {
    other.import(items.slice(0,1))
    assert.throws(()=>other.persist(file),/No se reemplazó/)
    assert.equal(other.state().reels.length,1)
    assert.ok(original.equals(readFileSync(file)))
  } finally {other.db.close()}
})
test('el título voluntario mejora un enlace sin contexto y respeta correcciones',t=>{
  const db=sampleCategories(new Library())
  t.after(()=>db.db.close())
  db.import(items.slice(0,2))
  db.edit({id:2,title:'',category:'Cocina',note:''})
  db.edit({id:1,title:'n8n y Claude',category:'',note:''})
  db.edit({id:2,title:'n8n y Claude',category:'Cocina',note:''})
  db.configure({goal:4,rules:db.state().rules})
  assert.deepEqual(db.state().reels.map(r=>r.category),['Cocina','IA y automatización'])
})
