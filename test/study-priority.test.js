import test from 'node:test'
import assert from 'node:assert/strict'
import {Library} from '../lib/store.js'
import {webClient} from '../public/data-web.js'
import {planFor,priorities} from '../public/library-query.js'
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
