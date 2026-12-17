import {sampleCategories} from './sample-categories.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import {once,EventEmitter} from 'node:events'
import {createHash,randomUUID} from 'node:crypto'
import {existsSync,mkdirSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {setImmediate as flush} from 'node:timers/promises'
import {proto} from '@whiskeysockets/baileys'
import {Library} from '../lib/store.js'
import {Connector} from '../lib/whatsapp.js'
import {simulationProbe} from '../lib/simulation-probe.js'
import {readLibrary,validationStore} from '../lib/validation.js'
import {validationCenter} from '../lib/validation-center.js'
import {examples,validationServer} from '../desktop/validate.mjs'

function path() {
  mkdirSync('.verificacion',{recursive:true})
  return join('.verificacion',randomUUID()+'.sqlite')
}
const rows=examples()
const urls=rows.map(r=>r.url)
const hash=file=>createHash('sha256').update(readFileSync(file)).digest('hex')
function card(url,title) {
  return {extendedTextMessage:{matchedText:url,title,description:'TextoReservado',text:'Privado '+url}}
}
function capture() {
  const probe=simulationProbe(urls,{validation:true})
  for(const {url,title} of rows) probe.observe(card(url,title),[{url}])
  return probe
}

test('solo propuestas válidas y únicas, sin mensajes ni texto de la tarjeta',()=>{
  assert.equal(simulationProbe(urls).suggestions,undefined)
  const probe=capture()
  const add=(i,title,match=i)=>probe.observe(card(urls[match],title),[{url:urls[i]}])
  add(0,'Python')
  add(60,'Python cocina')
  add(61,'memoria')
  add(62,'Python',63)
  add(63,'Python')
  add(63,'Cocina')
  add(63,'Python')
  assert.equal(probe.totals().levels.conflicto,1)
  assert.equal(probe.suggestions().length,60)
  const [first]=probe.suggestions()
  assert.equal(first.level,'alta')
  assert.equal(first.points,40)
  assert.deepEqual(new Set(first.terms),new Set(['python','docker']))
  assert.doesNotMatch(JSON.stringify(probe.suggestions()),/TextoReservado|Privado|Ejemplo 1|description|matchedText/)
})

test('60 decisiones persisten separadas sin modificar la huella SQLite, ni siquiera en una categoría manual',()=>{
  const source=path(),target=path()
  const original=sampleCategories(new Library(source))
  original.import(rows.map(({url})=>({url,title:''})))
  original.edit({id:1,title:'TítuloPrivado',category:'Cocina',note:'NotaPrivada'})
  original.schedule()
  original.db.close()
  const before=hash(source)
  const library=readLibrary(source)
  assert.throws(()=>validationStore(library,source).current(),/otra base/)
  const store=validationStore(library,target)
  assert.deepEqual(store.current(),[])
  assert.equal(existsSync(target),false)
  const batch=capture().suggestions()
  assert.throws(()=>store.save([...batch,batch[0]]))
  assert.equal(store.current().length,0)
  store.save(batch)
  assert.throws(()=>store.save(batch))
  for(const [i,{ref,revision,topic}] of store.current().entries()) {
    const decision=['aceptada','corregida','rechazada'][i%3]
    const correction=decision==='corregida'?(topic==='Cocina'?'Idiomas':'Cocina'):null
    store.decide({ref,revision,decision,correction})
  }
  store.close()
  const reopened=validationStore(readLibrary(source).reverse(),target)
  const items=reopened.current()
  assert.equal(items.length,60)
  for(const name of ['aceptada','corregida','rechazada']) assert.equal(items.filter(i=>i.decision===name).length,20)
  assert.equal(items[0].manual,1)
  assert.equal(items[0].category,'Cocina')
  assert.equal(items[0].topic,'Programación')
  assert.equal(items[1].correction,'Cocina')
  assert.equal(items[1].topic,'Finanzas')
  reopened.decide({ref:items[1].ref,revision:1,decision:'pendiente'})
  assert.equal(reopened.current()[1].correction,null)
  reopened.close()
  assert.doesNotMatch(readFileSync(target,'utf8'),/https|Ejemplo|NotaPrivada|TítuloPrivado|TextoReservado|Privado/)
  const changed=validationStore(library.slice(1),target)
  assert.throws(()=>changed.current(),/ausentes/)
  changed.close()
  assert.equal(hash(source),before)
})

test('rechaza datos ajenos, correcciones inválidas, versiones antiguas y operaciones de clasificación',async t=>{
  const center=validationCenter(rows,':memory:')
  t.after(()=>center.close())
  const {items}=await center.handle('/validation',{})
  const {ref,revision,topic}=items[0]
  const action={ref,revision,decision:'corregida'}
  for(const bad of [{},{correction:topic},{correction:'desconocida'},{decision:'apply'},
    {decision:'rechazada',correction:'Cocina'},{decision:'aceptada',ref:'otra'}])
    await assert.rejects(center.handle('/decision',{...action,...bad}))
  await center.handle('/decision',{...action,correction:'Cocina'})
  await assert.rejects(center.handle('/decision',{...action,decision:'aceptada'}),/cambió/)
  for(const name of ['/review','/edit','/import','/whatsapp','/capture'])
    await assert.rejects(center.handle(name,{confirmed:true}))
})

function fake(t) {
  t.mock.timers.enable({apis:['setInterval','setTimeout']})
  const file=path(),ev=new EventEmitter(),me={id:'100@s.whatsapp.net'}
  let started=0,ended=0
  const center=validationCenter(rows,file,probe=>new Connector({get:()=>1,set:()=>{}},'.',{probe,
    auth:async()=>({state:{creds:{me}}}),connect:()=>{
      started++
      return {ev,user:me,logout:async()=>{ended++},end:async()=>{},fetchMessageHistory:async()=>'req'}
    }}))
  t.after(()=>center.close())
  const key={id:'self',fromMe:true,remoteJid:me.id}
  async function begin() {
    await center.handle('/capture',{confirmed:true})
    ev.emit('connection.update',{connection:'open'})
    t.mock.timers.tick(400)
    ev.emit('messages.upsert',{type:'notify',messages:[{key,messageTimestamp:100,message:{conversation:'Brote'}}]})
    await flush()
  }
  async function finish() {
    const entry={key,messageTimestamp:100,message:card(urls[0],'Python')}
    ev.emit('messaging-history.set',{syncType:proto.HistorySync.HistorySyncType.ON_DEMAND,
      peerDataRequestSessionId:'req',messages:[entry,{...entry,key:{...key,fromMe:false},message:card(urls[1],'Cocina')}]})
    t.mock.timers.tick(400)
    return center.handle('/validation',{})
  }
  return {center,begin,finish,file,counts:()=>[started,ended]}
}

test('captura voluntaria con conector simulado, cierre del vínculo y confirmación de un lote parcial',async t=>{
  const {center,begin,finish,file,counts}=fake(t)
  await assert.rejects(center.handle('/capture',{}))
  assert.deepEqual(counts(),[0,0])
  await begin()
  const data=await finish()
  assert.equal(data.count,1)
  assert.equal(data.levels.ausente,112)
  assert.deepEqual(counts(),[1,1])
  assert.equal(existsSync(file),false)
  await assert.rejects(center.handle('/save',{key:data.key}))
  await assert.rejects(center.handle('/save',{confirmed:true,key:'otro'}))
  const saved=await center.handle('/save',{confirmed:true,key:data.key})
  assert.equal(saved.items.length,1)
  assert.equal(saved.items[0].decision,'pendiente')
  await assert.rejects(center.handle('/capture',{confirmed:true}))
})

test('bloquear invalida el borrador antes de guardarlo',async t=>{
  const {center,begin,finish,file,counts}=fake(t)
  await begin()
  const data=await finish()
  await center.lock()
  await assert.rejects(center.handle('/save',{confirmed:true,key:data.key}))
  assert.equal(existsSync(file),false)
  assert.deepEqual(counts(),[1,1])
})
for(const mode of ['cancel','timeout','lock']) test('cierre durante la búsqueda · '+mode,async t=>{
  const {center,begin,file,counts}=fake(t)
  await begin()
  if(mode==='cancel') await center.handle('/cancel',{})
  if(mode==='timeout') t.mock.timers.tick(46000)
  if(mode==='lock') await center.lock()
  assert.deepEqual(counts(),[1,1])
  assert.equal(existsSync(file),false)
  assert.deepEqual((await center.handle('/validation',{})).items,[])
})

test('panel aislado con sesión obligatoria, sin acceso a las operaciones de la biblioteca',async t=>{
  const center=validationCenter(rows,':memory:')
  const server=validationServer(center)
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  t.after(async()=>{server.close();await center.close()})
  const origin='http://127.0.0.1:'+server.address().port
  const post=(path,data={},token)=>fetch(origin+'/'+path,{method:'POST',body:JSON.stringify(data),
    headers:{origin,'content-type':'application/json',authorization:'Bearer '+token}})
  for(const name of ['capture','cancel','validation','save','decision']) assert.equal((await post(name)).status,401)
  const {token}=await (await post('login',{code:server.issuePanelCode()})).json()
  assert.equal((await post('review',{confirmed:true},token)).status,400)
  const response=await post('validation',{},token)
  assert.equal(response.headers.get('cache-control'),'no-store')
  assert.equal((await response.json()).items.length,60)
  await post('logout',{},token)
  assert.equal((await post('validation',{},token)).status,401)
})
