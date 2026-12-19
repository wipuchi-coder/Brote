import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,readFileSync,readdirSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {build} from '../scripts/build-web-demo.mjs'
import {webClient,key} from '../public/data-web.js'
import {parseExport} from '../public/rules.js'

function fixture(){
  const map=new Map()
  const storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)}
  return {storage,api:webClient(storage)}
}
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
    assert.deepEqual(files.sort(),['backup-ui.js','backup.js','brote.svg','categories.js','data-client.js','data-web.js','import-formats.js','import-ui.js','import-worker.js','importer.js','index.html','library-query.js','library-ui.js','rules.js','style.css','web-demo-entry.js'])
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
