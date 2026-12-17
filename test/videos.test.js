import {sampleCategories} from './sample-categories.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {extract,parseExport,pending} from '../public/rules.js'
import {Library} from '../lib/store.js'
import {Connector} from '../lib/whatsapp.js'
import {temporaryAuth} from '../lib/temporary-auth.js'

const youtube='https://youtu.be/AbCD1234567'
test('cinco plataformas, formatos cortos, rechazo de rutas ajenas y clasificación',t=>{
  const db=sampleCategories(new Library())
  t.after(()=>db.db.close())
  const links=[youtube+'?si=x #python','youtube.com/shorts/AbCD1234567','instagram.com/reel/Prueba/ #ingles',
    'vimeo.com/123456?utm_test=0','tiktok.com/@autor/video/123456789?x=0 #receta',
    'www.facebook.com/reel/123456789/ #figma','m.facebook.com/watch/?v=123456789']
  const items=parseExport(links.join('\n'))
  assert.equal(items.length,7)
  for(const item of [...items,...extract('vm.tiktok.com/Prueba/ www.tiktok.com/t/Prueba/')])
    assert.equal(extract(item.url)[0].code,item.code)
  assert.deepEqual(db.import(items),{added:5,repeated:2,improved:0})
  assert.deepEqual(db.state().reels.reverse().map(r=>r.category),
    ['Programación','Idiomas',pending,'Cocina','Diseño y creatividad'])
  assert.deepEqual(extract('https://youtube.com.ejemplo.test/watch?v=AbCD1234567 https://otra.test/'+youtube+' javascript:alert(1) vimeo.com/perfil'),[])
})
test('ajustar la meta conserva tareas terminadas, pendientes y categorías',t=>{
  const db=sampleCategories(new Library())
  t.after(()=>db.db.close())
  db.import(Array.from({length:12},(_,i)=>extract('vimeo.com/'+(1000+i)+' #python')[0]))
  db.setGoal(10)
  const before=db.state()
  assert.equal(before.tasks.length,10)
  for(const id of before.tasks.slice(-2)) db.edit({id,done:true})
  db.setGoal(1)
  assert.deepEqual(db.state().tasks,before.tasks.slice(-2))
  db.setGoal(5)
  assert.equal(db.state().tasks.length,5)
  assert.equal(db.state().reels.length,12)
  for(const goal of [0,11,1.5,'2']) assert.throws(()=>db.setGoal(goal))
  assert.equal(db.state().goal,5)
})
test('autenticación temporal conserva claves entre reinicios del socket y aísla sesiones',async()=>{
  const auth=temporaryAuth()
  const {keys}= (await auth('one')).state
  await keys.set({session:{demo:Buffer.from([1,2])}})
  assert.deepEqual(await (await auth('one')).state.keys.get('session',['demo']),{demo:Buffer.from([1,2])})
  assert.deepEqual(await Array.fromAsync(keys.listIds('session')),['demo'])
  await keys.set({session:{demo:null}})
  assert.deepEqual(await Array.fromAsync(keys.list('session')),[])
  assert.notEqual((await auth('two')).state.keys,keys)
})
test('conector simulado importa vídeos del chat propio y descarta mensajes ajenos o en pausa',async t=>{
  const db=sampleCategories(new Library()),ev=new EventEmitter(),auth=temporaryAuth()
  const connector=new Connector(db,'.',{auth,connect:({auth})=>{
    auth.creds.me={id:'100@s.whatsapp.net'}
    return {ev,end:async()=>{}}
  }})
  t.after(()=>{connector.stop();db.db.close()})
  await connector.start()
  const send=(jid,url)=>ev.emit('messages.upsert',{type:'notify',messages:[
    {key:{remoteJid:jid,fromMe:true},message:{conversation:url+' #python'}}]})
  send('200@s.whatsapp.net','vimeo.com/123456')
  send('100@s.whatsapp.net',youtube)
  connector.stop()
  send('100@s.whatsapp.net','vimeo.com/654321')
  assert.deepEqual(db.state().reels.map(r=>r.category),[pending])
})
