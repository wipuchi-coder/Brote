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

function platforms(t){
  const db=new Library(':memory:',clock)
  t.after(()=>db.db.close())
  let raw=null
  const api=webClient({getItem:()=>raw,setItem:(_,value)=>{raw=value}},clock)
  return {
    Web:{
      load:async(items,goal)=>{
        await api('goal',{goal})
        await api('manual-import',{items})
      },
      complete:(url,done=true)=>api('edit',{url,done}),
      plan:async()=>(await api('state')).plan.map(r=>r.url),
      backup:()=>api('backup'),restore:req=>api('restore',req)
    },
    Windows:{
      load:(items,goal)=>{db.setGoal(goal);db.manualImport(items)},
      complete:(url,done=true)=>db.edit({id:db.state().reels.find(r=>r.url===url).id,done}),
      plan:()=>{
        const {tasks,reels}=db.state()
        return tasks.map(id=>reels.find(r=>r.id===id).url)
      },
      backup:()=>db.backup(),restore:req=>db.restore(req)
    }
  }
}
const video=n=>({url:'https://vimeo.com/'+(900000+n),title:'Clase '+n})
for(const name of ['Web','Windows']){
  for(const mode of ['merge','replace']){
    test(name+' '+mode+' de copia idéntica al desmarcar C',async t=>{
      const dst=platforms(t)[name]
      const items=[1,2,3].map(video)
      const [a,b,c]=items.map(r=>r.url)
      await dst.load(items,2)
      assert.deepEqual(await dst.plan(),[a,b])
      await dst.complete(c)
      assert.deepEqual(await dst.plan(),[a,c])
      const copy=await dst.backup()
      assert.ok(!('swaps' in copy))
      await dst.restore(await request(copy,copy,mode))
      assert.deepEqual(await dst.plan(),[a,c])
      await dst.complete(c,false)
      assert.deepEqual(await dst.plan(),mode==='merge'?[a,b]:[a,c])
      assert.ok((await dst.backup()).reels.every(r=>!r.done))
    })
  }
  test(name+' no repone B si la copia lo marca completado ayer',async t=>{
    const dst=platforms(t)[name]
    const items=[1,2,3].map(video)
    const [a,b,c]=items.map(r=>r.url)
    await dst.load(items,2)
    assert.deepEqual(await dst.plan(),[a,b])
    await dst.complete(c)
    const before=await dst.backup()
    const incoming=structuredClone(before)
    incoming.reels.find(r=>r.url===b).done='2026-02-02'
    await dst.restore(await request(before,incoming,'merge'))
    await dst.complete(c,false)
    assert.deepEqual(await dst.plan(),[a,c])
    const after=await dst.backup()
    assert.equal(after.reels.find(r=>r.url===b).done,'2026-02-02')
    assert.ok(!after.tasks.some(t=>t.url===b && t.day==='2026-02-03'))
  })
}
for(const [from,to] of [['Web','Windows'],['Windows','Web']]){
  for(const [goal,localCount,completed,expected] of [
    [2,2,0,[8,9]], // Plan local completo.
    [3,1,0,[8,1,2]], // Solo quedan dos huecos.
    [3,3,1,[8,9,1]], // El avance entrante desplaza al último pendiente.
    [1,1,1,[8,1]] // Los completados se conservan incluso sobre la meta.
  ]){
    test(from+' -> '+to+' combina sin perder avance ni exceder el cupo de pendientes '+expected,async t=>{
      const pair=platforms(t),src=pair[from],dst=pair[to]
      await dst.load([8,9,10].slice(0,localCount).map(video),goal)
      await dst.plan()
      await dst.complete(video(8).url)
      await src.load([3,1,2].map(video),3)
      await src.plan()
      if(completed) await src.complete(video(1).url)
      const incoming=await src.backup()
      for(let i=0;i<2;i++){
        await dst.restore(await request(await dst.backup(),incoming,'merge'))
        const visible=to==='Web'?expected.slice(0,goal):expected
        assert.deepEqual(await dst.plan(),visible.map(n=>video(n).url))
        const saved=await dst.backup()
        assert.equal(saved.goal,goal)
        assert.equal(saved.reels.filter(r=>r.done).length,1+completed)
        assert.equal(saved.tasks.filter(t=>t.day==='2026-02-03').length,expected.length)
      }
    })
  }
  test(from+' -> '+to+' conserva el avance de duplicados de ambos lados',async t=>{
    const pair=platforms(t),src=pair[from],dst=pair[to]
    await src.load([1,2].map(video),2)
    await dst.load([1,2].map(video),2)
    await src.plan()
    await dst.plan()
    await src.complete(video(1).url)
    await dst.complete(video(2).url)
    const incoming=await src.backup()
    incoming.reels.find(r=>r.url===video(1).url).note='Nota externa'
    await dst.restore(await request(await dst.backup(),incoming,'merge'))
    const saved=await dst.backup()
    assert.equal(saved.reels.length,2)
    assert.ok(saved.reels.every(r=>r.done==='2026-02-03' && r.note===''))
    assert.deepEqual(await dst.plan(),[1,2].map(n=>video(n).url))
  })
  for(const saved of [clock().getTime(),null]){
    test(from+' -> '+to+' desempata por URL tras restaurar con fecha '+saved,async t=>{
      const pair=platforms(t),src=pair[from],dst=pair[to]
      await src.load([3,1,2].map(video),2)
      const copy=await src.backup()
      for(const r of copy.reels) r.saved=saved
      copy.tasks=copy.reels.map(({url})=>({day:'2026-02-02',url}))
      for(const target of [dst,src]){
        await target.restore(await request(await target.backup(),copy))
        assert.deepEqual(await target.plan(),[1,2].map(n=>video(n).url))
        assert.ok((await target.backup()).reels.every(r=>r.saved===saved))
        copy.reels.reverse()
      }
    })
  }
}
