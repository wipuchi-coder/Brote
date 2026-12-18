import test from 'node:test'
import assert from 'node:assert/strict'
import {Library} from '../lib/store.js'
import {webClient} from '../public/data-web.js'
const items=Array.from({length:30},(_,i)=>({url:'https://vimeo.com/'+(10000+i),title:'Clase '+i}))
const urls=[items[0].url,items[25].url]
for(const web of [true,false]){
  const name=web?'Web':'SQLite'
  async function setup(t){
    let raw=null
    const db=web?null:new Library()
    t.after(()=>db?.db.close())
    const api=web?webClient({getItem:()=>raw,setItem:(_,s)=>{raw=s}}):async(op,data)=>db[op](data)
    await api(web?'manual-import':'manualImport',web?{items}:items)
    return api
  }
  test(name+' crea y asigna en páginas distintas',async t=>{
    const api=await setup(t)
    await api('batch',{urls,name:'Arte'})
    const {categories,reels}=await api('state')
    assert.equal(categories.length,2)
    assert.deepEqual(reels.filter(r=>r.categoryId===categories[1].id).map(r=>r.url).sort(),urls)
    if(!web) assert.equal(reels.filter(r=>r.manual).length,2)
  })
  test(name+' asigna a una categoría existente y vuelve a pendientes',async t=>{
    const api=await setup(t)
    await api('catalog',{name:'Arte'})
    await api('batch',{urls,categoryId:(await api('state')).categories[1].id})
    assert.equal((await api('state')).reels.filter(r=>r.category==='Arte').length,2)
    await api('batch',{urls,categoryId:'pending'})
    assert.ok((await api('state')).reels.every(r=>r.categoryId==='pending'))
  })
  test(name+' preserva notas y progreso',async t=>{
    const api=await setup(t)
    const r=(await api('state')).reels.find(x=>x.url===urls[0])
    await api('edit',{...r,done:undefined,note:'Conservar'})
    await api('edit',{id:r.id,url:r.url,done:true})
    const before=await api('state')
    await api('batch',{urls,name:'Arte'})
    const after=await api('state')
    assert.deepEqual(after.tasks,before.tasks)
    const row=after.reels.find(x=>x.url===r.url)
    assert.equal(row.note,'Conservar')
    assert.ok(row.done)
  })
  for(const [label,bad] of [['lote obsoleto',{urls:[...urls,'ausente'],name:'Arte'}],
    ['categoría inexistente',{urls,categoryId:'ausente'}],['sin selección',{urls:[],name:'Arte'}],
    ['repetidos',{urls:[...urls,...urls],name:'Arte'}],['nombre reservado',{urls,name:'Por clasificar'}]]){
    test(name+' revierte '+label,async t=>{
      const api=await setup(t)
      const before=await api('state')
      await assert.rejects(api('batch',bad))
      assert.deepEqual(await api('state'),before)
    })
  }
}

test('Web revalida si otra pestaña modifica los datos y conserva el lote anterior si falla la cuota',async()=>{
  let raw=null,full=false
  const api=webClient({getItem:()=>raw,setItem:(_,value)=>{if(full) throw Error();raw=value}})
  await api('manual-import',{items})
  const before=await api('state')
  full=true
  await assert.rejects(api('batch',{urls,name:'Arte'}),/espacio/)
  assert.deepEqual(await api('state'),before)
  const altered=JSON.parse(raw)
  altered.reels[0].url='inválida'
  raw=JSON.stringify(altered)
  await assert.rejects(api('state'),/dañados/)
})
