import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {Library} from '../lib/store.js'
import {webClient,key} from '../public/data-web.js'
import {pending,parseExport} from '../public/rules.js'

const items=parseExport('Python https://www.instagram.com/reel/abc123/')
function web(initial){
  const map=new Map(initial?[[key,JSON.stringify(initial)]]:[])
  return webClient({getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)})
}
test('SQLite migra categorías históricas una sola vez sin alterar decisiones ni tareas',t=>{
  const dir=mkdtempSync(join(tmpdir(),'brote-pr3-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const path=join(dir,'legacy.sqlite')
  const old=new DatabaseSync(path)
  old.exec(`CREATE TABLE reels(id INTEGER PRIMARY KEY,code TEXT UNIQUE,url TEXT,title TEXT,category TEXT,
    manual INTEGER,note TEXT,done TEXT,saved INTEGER);
    CREATE TABLE tasks(day TEXT,reel INTEGER,PRIMARY KEY(day,reel));
    INSERT INTO reels VALUES(1,'abc','url','Título','Derecho',1,'nota','2026-01-02',5);
    INSERT INTO tasks VALUES('2026-01-02',1);`)
  old.close()
  const lib=new Library(path)
  const row=lib.db.prepare('SELECT * FROM reels').get()
  assert.equal(row.category_id,lib.categories().find(c=>c.name==='Derecho').id)
  lib.db.close()
  const again=new Library(path)
  try {
    assert.deepEqual(again.db.prepare('SELECT * FROM reels').get(),row)
    assert.deepEqual([row.manual,row.note,row.done,row.saved],[1,'nota','2026-01-02',5])
    assert.equal(again.db.prepare('SELECT count(*) n FROM tasks').get().n,1)
    assert.deepEqual(again.db.prepare('PRAGMA foreign_key_check').all(),[])
  } finally {again.db.close()}
})
test('Web v1 conserva asignación, notas y progreso al guardar',async()=>{
  const api=web({goal:4,reels:[{...items[0],category:'Idiomas',note:'hola',example:false,done:'2026-1-1'}]})
  await api('goal',{goal:5})
  const {categories,reels:[r]}=await api('state')
  assert.equal(categories.find(c=>c.id===r.categoryId).name,'Idiomas')
  assert.deepEqual([r.note,r.done],['hola','2026-1-1'])
})
for(const platform of ['Windows','Web']){
  function setup(t){
    if(platform==='Web') return web()
    const db=new Library()
    t.after(()=>db.db.close())
    return async(op,data)=>op==='import'?db.import(data.items):db[op](data)
  }
  test(platform+' empieza neutral y clasifica con palabras propias',async t=>{
    const api=setup(t)
    assert.deepEqual((await api('state')).categories.map(c=>c.name),[pending])
    await api('catalog',{name:'Curso',keywords:'python, listas'})
    await api('import',{items})
    assert.equal((await api('state')).reels[0].category,'Curso')
    await assert.rejects(api('catalog',{name:'CURSO'}))
    await assert.rejects(api('catalog',{id:'pending',remove:true}))
  })
  test(platform+' crea al asignar, renombra y elimina sin perder el vídeo',async t=>{
    const api=setup(t)
    await api('import',{items})
    const [r]=(await api('state')).reels
    assert.equal(r.category,pending)
    await api('catalog',{name:'Arte',reel:r.id??r.url,previous:pending,manual:0})
    const id=(await api('state')).reels[0].categoryId
    await api('catalog',{id,name:'Pintura',keywords:'óleo'})
    const [renamed]=(await api('state')).reels
    assert.equal(renamed.categoryId,id)
    assert.equal(renamed.category,'Pintura')
    await api('catalog',{id,remove:true})
    const {reels}=await api('state')
    assert.deepEqual(reels.map(x=>[x.url,x.category]),[[r.url,pending]])
  })
}
