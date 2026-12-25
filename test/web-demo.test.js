import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,readFileSync,readdirSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {build} from '../scripts/build-web-demo.mjs'
import {webClient,key,noteDrafts} from '../public/data-web.js'
import {parseExport} from '../public/rules.js'

function fixture(){
  const map=new Map()
  const storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)}
  return {storage,api:webClient(storage)}
}
test('dos pestañas conservan la nota al completar y detectan ediciones incompatibles',async()=>{
  const {api,storage}=fixture()
  const other=webClient(storage)
  await api('examples')
  const row=(await other('state')).plan[0]
  const {url}=row
  const drafts=noteDrafts()
  drafts.input(row,'borrador')
  await api('edit',{url,note:'reciente'})
  await other('edit',{url,done:true})
  const state=await api('state')
  const current=state.reels.find(r=>r.url===url)
  assert.equal(current.note,'reciente')
  assert.equal(current.done,state.today)
  const patch=drafts.patch(current,current.category)
  assert.deepEqual(patch,{url,note:'borrador',expectedNote:''})
  await assert.rejects(other('edit',patch),{name:'NoteConflict',current:'reciente'})
  assert.equal(drafts.get(current),'borrador')
  await other('edit',{...patch,expectedNote:'reciente'})
  drafts.saved(patch)
  assert.deepEqual(drafts.patch(current,current.category),{url})
  assert.equal((await api('state')).reels.find(r=>r.url===url).note,'borrador')
})

test('Hoy conserva el borrador y su aviso al cambiar meta y completar otra tarjeta',async t=>{
  const {api,storage}=fixture()
  await api('examples')
  const [first,second]=(await api('state')).plan
  class Element {
    children=[]
    classList={toggle(){}}
    prepend(){}
    append(...nodes){this.children.push(...nodes)}
    replaceChildren(){this.children=[]}
    setAttribute(){}
    add(option){if(option.selected) this.value=option.value}
  }
  const nodes=new Map()
  function find(id){
    if(!nodes.has(id)) nodes.set(id,new Element())
    return nodes.get(id)
  }
  globalThis.document={querySelector:find,createElementNS:()=>new Element(),getElementById:()=>null,createElement:()=>new Element()}
  globalThis.window={localStorage:storage,navigator:{}}
  globalThis.Option=class {constructor(_,value,def,selected){Object.assign(this,{value,selected})}}
  t.after(()=>{delete globalThis.document;delete globalThis.window;delete globalThis.Option})
  await import('../public/web-demo-entry.js')
  await find('#today').onclick()
  const card=r=>find('#cards').children.find(c=>c.children[0].textContent===r.title)
  const note=card(first).children[2]
  note.value='en curso'
  note.oninput()
  assert.equal(card(first).children[3].hidden,false)
  assert.equal(find('#estimate').textContent,'3 tareas · ~15 min diarios')
  await find('#more').onclick()
  assert.equal((await api('state')).goal,4)
  assert.equal(find('#estimate').textContent,'4 tareas · ~20 min diarios')
  assert.equal(card(first).children[2].value,'en curso')
  await api('edit',{url:second.url,note:'otra pestaña'})
  await card(second).children[5].onclick()
  assert.equal(card(first).children[2].value,'en curso')
  assert.equal(card(first).children[3].hidden,false)
  const {reels}=await api('state')
  assert.equal(reels.find(r=>r.url===second.url).note,'otra pestaña')
  assert.equal(reels.find(r=>r.url===first.url).note,'')
  await card(first).children[4].onclick()
  assert.equal(card(first).children[3].hidden,true)
  assert.equal((await api('state')).reels.find(r=>r.url===first.url).note,'en curso')
})

test('web inicia vacía y carga ejemplos sin duplicar',async()=>{
  const {api}=fixture()
  assert.deepEqual((await api('state')).reels,[])
  await api('examples')
  await api('examples')
  assert.equal((await api('state')).reels.length,6)
  await assert.rejects(api('whatsapp'))
})
test('web importa y conserva notas, categoría y progreso al recargar',async()=>{
  const {api,storage}=fixture()
  const items=parseExport('Python https://www.instagram.com/reel/abc123/?utm=1')
  await api('manual-import',{items})
  await api('catalog',{name:'Idiomas'})
  await api('edit',{url:items[0].url,note:'idea',done:true,category:'Idiomas'})
  const {reels,today}=await webClient(storage)('state')
  assert.equal(reels[0].note,'idea')
  assert.equal(reels[0].category,'Idiomas')
  assert.equal(reels[0].done,today)
  assert.ok(storage.getItem('brote:web-demo:v1'))
})
test('web conserva la versión anterior si se agota la cuota',async()=>{
  const {api,storage}=fixture()
  await api('examples')
  storage.setItem=()=>{throw Error()}
  await assert.rejects(api('goal',{goal:5}),/espacio/)
  const state=await api('state')
  assert.equal(state.goal,3)
  assert.equal(state.plan.length,3)
  assert.equal((await api('backup')).tasks.length,0)
})
test('web rechaza datos corruptos y restablece solo su clave',async()=>{
  const {api,storage}=fixture()
  storage.setItem('otra','ok')
  storage.setItem(key,'{')
  await assert.rejects(api('state'),/dañados/)
  assert.equal(storage.getItem(key),'{')
  await api('reset')
  assert.equal(storage.getItem('otra'),'ok')
})
test('build bajo /Brote/ usa texto seguro y excluye la API local',()=>{
  const dir=mkdtempSync(join(tmpdir(),'brote-web-'))
  try {
    build(pathToFileURL(dir+'/'))
    const files=readdirSync(dir)
    assert.deepEqual(files.sort(),['backup-ui.js','backup.js','brote.svg','categories.js','chevron.svg','data-client.js','data-web.js','import-formats.js','import-ui.js','import-worker.js','importer.js','index.html','library-query.js','library-ui.js','rules.js','style.css','theme.js','web-demo-entry.js'])
    for(const file of files){
      const source=readFileSync(join(dir,file),'utf8')
      assert.doesNotMatch(source,/innerHTML|insertAdjacentHTML|fetch\(|id="unlock"|localhost|127\.0\.0\.1/)
      for(const [,path] of source.matchAll(/(?:src=|href=|from )["']([^"']+)/g)){
        if(path.startsWith('https:')) continue
        const url=new URL(path,'https://example.org/Brote/')
        assert.ok(files.includes(url.pathname.replace(/^\/Brote\//,'')),path)
      }
    }
    assert.match(readFileSync(join(dir,'web-demo-entry.js'),'utf8'),/el.textContent=text/)
  } finally {rmSync(dir,{recursive:true,force:true})}
})
