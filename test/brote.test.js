import {sampleCategories} from './sample-categories.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter,once} from 'node:events'
import {randomUUID} from 'node:crypto'
import {mkdirSync} from 'node:fs'
import {Library} from '../lib/store.js'
import {parseExport,extract,defaults,classify,pending} from '../public/rules.js'
import {Connector,collect} from '../lib/whatsapp.js'
import {buildServer} from '../server.js'

const first='https://www.instagram.com/reel/Uno_1/'
const second='https://www.instagram.com/reel/Dos-2/'
const items=parseExport(first+' #python\n'+second+' #inglés')
test('WhatsApp Android e iOS, texto multilínea, nombres y caracteres invisibles',()=>{
  const batch=parseExport('\u200e9/12/26, 7:21 p. m. - Persona: #python\n'+first+'?igsh=ficticio\n[10/12/2026, 22:17:02] Otra persona: '+second+' #inglés\n11/12/26, 8:00 a. m. - Persona: texto ajeno')
  assert.deepEqual(batch,items)
})
test('varios enlaces, variantes y enlaces engañosos',()=>{
  assert.equal(extract(first+' '+second).length,2)
  assert.equal(extract('https://instagram.com/autor/reels/Uno_1/#xx')[0].url,first)
  assert.equal(extract('instagram.com/share/reel/ABC/')[0].code,'share:ABC')
  for(const input of ['https://instagram.com.falso/reel/ABC/','https://otra.test/instagram.com/reel/Test/','https://instagram.com/perfil/','no es un enlace']) assert.deepEqual(extract(input),[])
})
test('palabras completas, acentos, prioridad de etiquetas y falta de datos',()=>{
  assert.equal(classify('ingles #python',defaults),'Programación')
  assert.equal(classify('INGLÉS',defaults),'Idiomas')
  assert.equal(classify('digital',defaults),pending)
  assert.equal(classify('',defaults),pending)
})
test('deduplicación, actualización de metadatos y corrección manual',()=>{
  const db=sampleCategories(new Library())
  db.import(extract(first))
  assert.deepEqual(db.import(items),{added:1,improved:1,repeated:0})
  assert.equal(db.import(items).repeated,2)
  db.edit({id:1,title:'Mis ejemplos',category:'Bienestar',note:'Practicar'})
  db.configure({rules:{Otros:'ejemplos, ingles'},goal:1})
  db.import(items)
  const [b,a]=db.state().reels
  assert.equal(a.category,'Bienestar')
  assert.equal(a.note,'Practicar')
  assert.equal(b.category,'Otros')
})
test('importación atómica y validación de reglas',()=>{
  const db=sampleCategories(new Library())
  assert.throws(()=>db.import([...items,{title:'',url:'javascript:alert(1)'}]))
  assert.equal(db.state().reels.length,0)
  assert.throws(()=>db.configure({goal:0,rules:defaults}))
  assert.throws(()=>db.configure({goal:3,rules:{'Por clasificar':'a'}}))
  assert.throws(()=>db.configure({goal:3,rules:{ingles:'a','inglés':'b'}}))
})
test('el plan alterna temas, conserva el día y rota pendientes al cambiar de año',()=>{
  let now=new Date(2026,11,31,23,59)
  const db=new Library(':memory:',()=>new Date(now))
  db.configure({goal:2,rules:defaults})
  db.import([items[0],...extract('instagram.com/reel/Tres #python'),items[1]].map((r,i)=>({...r,saved:now.getTime()+i})))
  assert.deepEqual(db.state().tasks,[1,3])
  db.edit({id:1,done:true})
  db.edit({id:1,done:false})
  db.edit({id:1,done:true})
  assert.deepEqual(db.state().tasks,[1,3])
  now=new Date(2027,0,1,0,1)
  assert.equal(db.state().day,'2027-01-01')
  assert.deepEqual(db.state().tasks,[2,3])
  assert.throws(()=>db.edit({id:1,done:false}))
  assert.equal(db.state().week.at(-2).count,1)
  db.edit({id:2,done:true})
  db.edit({id:3,done:true})
  now=new Date(2027,0,2)
  assert.deepEqual(db.state().tasks,[])
})
test('los nuevos rellenos respetan el cupo y la variedad',()=>{
  const db=sampleCategories(new Library())
  db.configure({goal:2,rules:defaults})
  db.import([items[0]])
  assert.deepEqual(db.state().tasks,[1])
  db.import([...extract('instagram.com/reel/YYY #python'),items[1]])
  assert.deepEqual(db.state().tasks,[1,3])
  db.configure({goal:1,rules:defaults})
  assert.deepEqual(db.state().tasks,[1,3])
})
test('persistencia en SQLite tras cerrar el programa',()=>{
  mkdirSync('.verificacion',{recursive:true})
  const file='.verificacion/'+randomUUID()+'.sqlite'
  const db=new Library(file)
  db.import(items)
  const before=db.state()
  db.edit({id:1,done:true})
  db.db.close()
  const reopened=new Library(file)
  assert.deepEqual(reopened.state().tasks,before.tasks)
  assert.equal(reopened.state().reels[1].done,before.day)
  reopened.db.close()
})

const me={id:'100:12@s.whatsapp.net',lid:'999:2@lid'}
const msg=(jid,fromMe=true,url=first)=>({key:{remoteJid:jid,fromMe},message:{extendedTextMessage:{text:url,title:'Aprende Python',description:'Listas'}}})
const batch=[msg('100@s.whatsapp.net'),msg('999@lid',true,second),msg('100@s.whatsapp.net',false),msg('101@s.whatsapp.net'),msg('123@g.us'),msg('123@g.us',false)]
test('aislamiento del chat propio incluso con datos incompletos',()=>{
  const own=collect(batch,me)
  assert.equal(own.length,2)
  assert.deepEqual(own[0],{url:first,title:''})
  assert.equal(collect(batch,undefined).length,0)
})
function mock(identity={me}) {
  let options
  const db=sampleCategories(new Library()),ev=new EventEmitter()
  const connector=new Connector(db,'.verificacion',{
    auth:async()=>({state:{creds:identity},saveCreds:async()=>{}}),
    connect:config=>{options=config; return {ev,end:async()=>{}}}
  })
  return {db,ev,connector,config:()=>options}
}
test('inicio local y configuración mínima de Baileys',async()=>{
  const creds={}
  const {connector,ev,config}=mock(creds)
  assert.equal(config(),undefined)
  await connector.start()
  const socket=config()
  for(const key of ['syncFullHistory','autoImportGroupHistory','fireInitQueries','emitOwnEvents',
    'markOnlineOnConnect','enableRecentMessageCache','generateHighQualityLinkPreview'])
    assert.equal(socket[key],false,key)
  assert.equal(socket.shouldSyncHistoryMessage({}),false)
  assert.equal(await socket.getMessage({}),undefined)
  assert.deepEqual(ev.eventNames().sort(),['connection.update','creds.update','messages.upsert','messaging-history.set'])
  assert.equal(socket.shouldIgnoreJid(me.id),true)
  creds.me=me
  for(const jid of [me.id,me.lid,'100@s.whatsapp.net','999@lid','100@c.us'])
    assert.equal(socket.shouldIgnoreJid(jid),false,jid)
  for(const jid of ['101@s.whatsapp.net','998@lid','100@g.us','status@broadcast','100@newsletter',undefined])
    assert.equal(socket.shouldIgnoreJid(jid),true,jid)
  connector.stop()
})

test('descarta antes de leer contenido, incluso con destino alternativo contradictorio',async()=>{
  const {connector,ev,db}=mock()
  await connector.start()
  let reads=0
  const rejected=[...batch.slice(2),null,{},msg('100@s.whatsapp.net',1),
    {key:{fromMe:true,remoteJid:'998@lid',remoteJidAlt:'100@s.whatsapp.net'}},
    {key:{fromMe:true,remoteJid:'100@s.whatsapp.net',remoteJidAlt:'101@s.whatsapp.net'}}]
  const messages=rejected.map(entry=>({key:entry?.key,get message(){reads++;return {conversation:first}}}))
  ev.emit('messages.upsert',{type:'notify',messages:[...messages,batch[0]]})
  assert.equal(reads,0)
  assert.equal(db.state().reels.length,1)
  connector.stop()
})

test('solo avisos nuevos durante la conexión activa',async()=>{
  const {db,ev,connector}=mock()
  await connector.start()
  ev.emit('connection.update',{connection:'open'})
  ev.emit('messaging-history.set',{messages:batch})
  ev.emit('messages.upsert',{messages:batch,type:'append'})
  ev.emit('messages.upsert',{messages:batch,type:'notify',requestId:'retry'})
  ev.emit('messages.upsert',{messages:batch})
  assert.equal(db.state().reels.length,0)
  ev.emit('messages.upsert',{messages:batch,type:'notify'})
  assert.equal(db.state().reels.length,2)
  connector.stop()
  ev.emit('messages.upsert',{type:'notify',messages:[msg('999@lid',true,'instagram.com/reel/test3')]})
  assert.equal(db.state().reels.length,2)
})
test('una nota manual se puede editar aunque su regla ya no exista',()=>{
  const db=sampleCategories(new Library())
  db.import(items)
  db.edit({id:1,category:'Idiomas',title:'ejemplo',note:''})
  db.configure({goal:2,rules:{Música:'piano'}})
  db.edit({id:1,category:'Idiomas',title:'ejemplo',note:'Notas de la clase'})
  assert.equal(db.state().reels.find(r=>r.id===1).note,'Notas de la clase')
})
test('el identificador alternativo admite texto pero nunca pies de imagen',()=>{
  const message={key:{remoteJid:'998@lid',remoteJidAlt:'100@s.whatsapp.net',fromMe:true},message:{imageMessage:{caption:first+' #python'}}}
  assert.deepEqual(collect([message],{id:me.id}),[])
  message.message={conversation:first}
  assert.equal(collect([message],{id:me.id})[0].url,first)
  message.key.remoteJid='123@g.us'
  assert.equal(collect([message],me).length,0)
  assert.equal(collect([msg('123@g.us'),msg('998@lid')],me).length,0)
})
test('HTTP local, demostración aislada, origen y rechazo de entradas inválidas',async t=>{
  const library=new Library()
  const server=buildServer(library,{status:'Sin conectar'})
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  t.after(()=>server.close())
  const base='http://127.0.0.1:'+server.address().port
  const login=await fetch(base+'/login',{method:'POST',headers:{origin:base,'Content-Type':'application/json'},
    body:JSON.stringify({code:server.issuePanelCode()})})
  assert.equal(login.status,200)
  const {token}=await login.json()
  const post=(path,data={},origin=base)=>fetch(base+'/'+path,{method:'POST',headers:{origin,'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify(data)})
  assert.equal((await fetch(base)).status,200)
  assert.equal((await post('state',{},'https://otra.test')).status,403)
  assert.equal((await post('whatsapp',{demo:true})).status,400)
  assert.equal((await post('import',{items:[{url:'file:///xxx',title:''}]})).status,400)
  assert.equal((await (await post('state',{demo:true})).json()).reels.length,10)
  assert.equal((await (await post('state')).json()).reels.length,0)
  assert.equal((await (await post('import',{items})).json()).added,2)
  assert.equal((await (await post('state')).json()).tasks.length,2)
})
