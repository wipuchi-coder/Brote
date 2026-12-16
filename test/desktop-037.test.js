import test from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {setImmediate as flush} from 'node:timers/promises'
import {panelAccess} from '../lib/panel-access.js'
import {Connector} from '../lib/whatsapp.js'
import {Library} from '../lib/store.js'

test('apertura del escritorio de un solo uso con caducidad',()=>{
  let now=0
  const gate=panelAccess(()=>{},()=>now)
  const grant=gate.issue(true)
  assert.ok(grant.length===43)
  assert.equal(gate.login(grant).status,200)
  assert.equal(gate.login(grant).status,401)
  const expired=gate.issue(true)
  now+=120000
  assert.equal(gate.login(expired).status,401)
})
for(const anchor of [true,false]) test('importación automática con referencia inicial '+anchor,async t=>{
  const db=new Library(),ev=new EventEmitter(),me={id:'100@s.whatsapp.net'}
  let calls=0
  const wa=new Connector(db,'.',{autoTopics:true,auth:async()=>({state:{creds:{me}}}),
    connect:()=>({ev,end:async()=>{},fetchMessageHistory:async()=>{calls++;return 'req'}})})
  t.after(()=>{wa.stop();db.db.close()})
  const send=(conversation,fromMe=true)=>ev.emit('messages.upsert',{type:'notify',messages:[
    {key:{fromMe,remoteJid:me.id,id:'m'},messageTimestamp:123,message:{conversation}}]})
  await wa.startImport()
  if(anchor) send('https://www.instagram.com/reel/Prueba123/')
  ev.emit('connection.update',{connection:'open'})
  assert.equal((await wa.pairing()).waitingForAnchor,!anchor)
  send('Brote',false)
  await flush()
  assert.equal(calls,Number(anchor))
  send('Brote')
  await flush()
  assert.equal(calls,1)
  assert.equal((await wa.pairing()).waitingForAnchor,false)
  wa.finishHistory()
  ev.emit('connection.update',{connection:'open'})
  send('Brote')
  await flush()
  assert.equal(calls,1)
})
