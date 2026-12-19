import test from 'node:test'
import assert from 'node:assert/strict'
import {Library} from '../lib/store.js'
import {webClient} from '../public/data-web.js'
import {planFor,priorities,query} from '../public/library-query.js'
const rows=['a','b','c','a','c'].map((categoryId,id)=>({categoryId,id,done:id===0?'hoy':''}))
for(const [ids,expected] of [[[],[0,1,2]],[['a'],[0,3,1]],[['c'],[0,2,4]],[['b','a'],[0,1,3]]]){
  test('plan web con '+ids.join(','),()=>assert.deepEqual(planFor(rows,'hoy',3,ids).map(r=>r.id),expected))
}
test('respeta completados sobre la meta',()=>assert.equal(planFor(rows,'hoy',0).length,1))
test('prioridades inválidas',()=>assert.throws(()=>priorities([],['b'])))
test('Web recuerda y limpia prioridades',async()=>{
  let raw=null
  const api=webClient({getItem:()=>raw,setItem:(_,s)=>{raw=s}})
  await api('catalog',{name:'Arte'})
  const id=(await api('state')).categories[1].id
  await api('priorities',{ids:[id]})
  assert.deepEqual((await api('state')).priorities,[id])
  await api('catalog',{id,remove:true})
  assert.deepEqual((await api('state')).priorities,[])
})
test('SQLite recompone pendientes, rellena huecos y conserva meta y avance',t=>{
  const db=new Library()
  t.after(()=>db.db.close())
  db.manualImport([1,2,3,4,5].map(i=>({url:'https://vimeo.com/1234'+i,title:'',...(i===5?{create:'Arte'}:{})})))
  const before=db.state()
  db.edit({id:before.tasks[0],done:true})
  const id=before.categories[1].id
  db.prioritize([id])
  const state=db.state()
  assert.deepEqual(state.tasks,[1,5,2])
  assert.equal(state.goal,3)
  assert.ok(state.reels.find(r=>r.id===1).done)
  db.catalog({id,remove:true})
  assert.deepEqual(db.state().priorities,[])
  db.prioritize(['pending'])
  assert.equal(db.state().tasks.length,3)
})

test('importar manualmente -> Biblioteca -> Hoy mantiene paridad Web y SQLite',async t=>{
  let now=new Date(2026,11,31,12)
  const clock=()=>new Date(now)
  const db=new Library(':memory:',clock)
  t.after(()=>db.db.close())
  let raw=null
  const storage={getItem:()=>raw,setItem:(_,value)=>{raw=value}}
  const api=webClient(storage,clock)
  const items=['A1','A2','B1'].map((title,i)=>({
    title,url:'https://vimeo.com/98765'+i,create:title[0]==='A'?'Arte':'Baile'
  }))
  db.setGoal(2)
  await api('goal',{goal:2})
  assert.equal(db.manualImport(items).added,3)
  assert.equal((await api('manual-import',{items})).added,3)
  const titles=rows=>rows.map(r=>r.title)
  async function check(expected){
    const web=await webClient(storage,clock)('state')
    const win=db.state()
    for(const state of [web,win]){
      assert.deepEqual(titles(query(state.reels).rows).sort(),['A1','A2','B1'])
    }
    assert.deepEqual(titles(web.plan),expected)
    assert.deepEqual(titles(win.tasks.map(id=>win.reels.find(r=>r.id===id))),expected)
  }
  await check(['A1','B1'])
  await check(['A1','B1'])
  now=new Date(2027,0,1,12)
  await check(['A2','B1'])
  db.edit({id:2,done:true})
  await api('edit',{url:items[1].url,done:true})
  db.prioritize([db.categories().find(c=>c.name==='Arte').id])
  const art=(await api('state')).categories.find(c=>c.name==='Arte')
  await api('priorities',{ids:[art.id]})
  await check(['A2','A1'])
  db.setGoal(1)
  await api('goal',{goal:1})
  await check(['A2'])
})
