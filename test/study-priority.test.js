import test from 'node:test'
import assert from 'node:assert/strict'
import {Library} from '../lib/store.js'
import {sessionProgress} from '../public/library-ui.js'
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

test('Web y Windows conservan las dos completadas y sus notas al cambiar la meta 3 → 1 → 3',async t=>{
  const clock=()=>new Date(2026,4,1,12)
  const db=new Library(':memory:',clock)
  t.after(()=>db.db.close())
  let raw=null
  const api=webClient({getItem:()=>raw,setItem:(_,value)=>{raw=value}},clock)
  const items=['A','B','C'].map((title,i)=>({title,url:'https://vimeo.com/65432'+i}))
  db.manualImport(items)
  await api('manual-import',{items})
  const initial=db.state()
  assert.equal((await api('state')).plan.length,3)
  for(const {url,title} of items.slice(0,2)){
    const patch={done:true,note:'Nota '+title}
    const {id,category}=initial.reels.find(r=>r.url===url)
    db.edit({id,title,category,note:patch.note})
    db.edit({id,done:true})
    await api('edit',{url,...patch})
  }
  assert.equal(sessionProgress(1,1),'Meta alcanzada · 1 actividad completada')
  for(const goal of [3,1,3]){
    db.setGoal(goal)
    await api('goal',{goal})
    const win=db.state(),web=await api('state')
    for(const plan of [web.plan,win.tasks.map(id=>win.reels.find(r=>r.id===id))]){
      assert.equal(plan.length,Math.max(2,goal))
      const done=plan.filter(r=>r.done)
      assert.deepEqual(done.map(r=>[r.title,r.note]).sort(),[['A','Nota A'],['B','Nota B']])
      assert.equal(sessionProgress(done.length,goal),goal===1?'Meta alcanzada · 2 completadas':'2 de 3')
    }
  }
})

for(const prior of [[],['A'],['B'],['A','B']]){
  test('Biblioteca y Hoy: completar y desmarcar C con avance '+(prior.join(',')||'vacío'),async t=>{
    let day=1
    const clock=()=>new Date(2026,4,day,12)
    const db=new Library(':memory:',clock)
    t.after(()=>db.db.close())
    let raw=null
    const storage={getItem:()=>raw,setItem:(_,value)=>{raw=value}}
    const api=webClient(storage,clock)
    const items=['A','B','C'].map((title,i)=>({title,url:'https://vimeo.com/65432'+i}))
    db.setGoal(2)
    await api('goal',{goal:2})
    db.manualImport(items)
    await api('manual-import',{items})
    async function mark(title,done){
      const index=items.findIndex(r=>r.title===title)
      db.edit({id:index+1,done})
      await api('edit',{url:items[index].url,done})
    }
    async function check(expected,completed){
      const win=db.state()
      const web=await webClient(storage,clock)('state')
      assert.deepEqual(win.tasks.map(id=>win.reels.find(r=>r.id===id).title),expected)
      assert.deepEqual(web.plan.map(r=>r.title),expected)
      for(const copy of [db.backup(),await api('backup')]){
        const titles=new Map(copy.reels.map(r=>[r.url,r.title]))
        assert.deepEqual(copy.tasks.map(task=>titles.get(task.url)),expected)
        assert.deepEqual(copy.reels.filter(r=>r.done).map(r=>r.title).sort(),completed)
        assert.ok(!('swaps' in copy))
      }
    }
    await check(['A','B'],[])
    for(const title of prior) await mark(title,true)
    await mark('C',true)
    await check(prior.length?[...prior,'C']:['A','C'],[...prior,'C'])
    await mark('C',false)
    await check(['A','B'],prior)
    await mark('C',true)
    day++
    assert.throws(()=>db.edit({id:3,done:false}),/Actualiza/)
    await assert.rejects(api('edit',{url:items[2].url,done:false}),/Actualiza/)
  })
}
