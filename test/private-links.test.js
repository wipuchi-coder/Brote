import test from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter,once} from 'node:events'
import {setImmediate as flush} from 'node:timers/promises'
import {proto} from '@whiskeysockets/baileys'
import {Connector,collect} from '../lib/whatsapp.js'
import {Library} from '../lib/store.js'
import {linksOnly} from '../public/rules.js'
import {buildServer} from '../server.js'

const me={id:'100@s.whatsapp.net'}
const video='https://www.instagram.com/reel/Abc123/'
const key={remoteJid:me.id,fromMe:true,id:'live'}
const live={key,messageTimestamp:100,message:{conversation:'privado '+video+' #receta'}}
const type=proto.HistorySync.HistorySyncType.ON_DEMAND
const response={syncType:type,peerDataRequestSessionId:'req1'}
function fixture(t) {
  const db=new Library(),ev=new EventEmitter(),requests=[]
  let options
  const wa=new Connector(db,'.',{auth:async()=>({state:{creds:{me}}}),connect:config=>{
    options=config
    return {ev,end:async()=>{},fetchMessageHistory:async(...args)=>{
      requests.push(args)
      return 'req'+requests.length
    }}
  }})
  t.after(()=>{wa.stop();db.db.close()})
  return {db,ev,wa,requests,accept:event=>options.shouldSyncHistoryMessage(event)}
}

test('texto y TXT descartan el contexto y nunca consultan medios ni vistas previas',()=>{
  const unexpected=()=>assert.fail('Se consultó contenido ajeno al enlace')
  const media={get imageMessage(){unexpected()},get videoMessage(){unexpected()},get documentMessage(){unexpected()}}
  const card={text:'texto reservado https://instagram.com/autor/reel/Abc123/?igsh=algo #personal',
    get title(){unexpected()},get description(){unexpected()},get jpegThumbnail(){unexpected()},get contextInfo(){unexpected()}}
  assert.deepEqual(collect([{key,message:media},{key,message:{extendedTextMessage:card}},
    {key,message:{conversation:'sin enlaces'}}],me),[{url:video,title:''}])
  assert.deepEqual(linksOnly('12/12/26, 12:30 - Persona: '+card.text),[{url:video,title:''}])
  assert.deepEqual(linksOnly('https://ejemplo.test/?url='+video),[])
})

test('solo historial solicitado del chat propio, sin conservar texto y con paginación',async t=>{
  const {db,ev,wa,requests,accept}=fixture(t)
  await wa.start()
  ev.emit('connection.update',{connection:'open'})
  await assert.rejects(wa.previous())
  assert.equal(accept(response),false)
  ev.emit('messages.upsert',{type:'notify',messages:[live]})
  await wa.previous()
  await flush()
  assert.deepEqual(requests[0],[50,key,100000])
  await assert.rejects(wa.previous())
  assert.equal(accept(response),true)
  for(const bad of [{syncType:type},{...response,syncType:proto.HistorySync.HistorySyncType.FULL},
    {...response,peerDataRequestSessionId:'otra'}]) {
    assert.equal(accept(bad),false)
    ev.emit('messaging-history.set',{...bad,get messages(){assert.fail('lote no solicitado')}})
  }
  const earlier={...key,id:'early'}
  const batch={...response,messages:[
    {key:{...key,remoteJid:'101@s.whatsapp.net'},get message(){assert.fail('chat ajeno')}},
    {key:{...key,fromMe:false},get message(){assert.fail('remitente ajeno')}},
    {key:earlier,messageTimestamp:70,message:{conversation:'https://vimeo.com/123456 #privado'}},
    {key,messageTimestamp:90,message:{imageMessage:{caption:'https://vimeo.com/654321'}}},live]}
  ev.emit('messaging-history.set',batch)
  assert.equal(accept(response),false)
  assert.equal(db.state().reels.length,2)
  assert.equal(JSON.stringify(db.state()).includes('privado'),false)
  assert.equal((await wa.pairing()).added,2)
  await wa.previous()
  await flush()
  assert.deepEqual(requests[1],[50,earlier,70000])
  wa.stop()
  ev.emit('messaging-history.set',{...batch,peerDataRequestSessionId:'req2',get messages(){assert.fail('pausado')}})
  assert.equal((await wa.pairing()).canSearch,false)
})

test('la ruta de historial exige sesión y confirmación, y rechaza la demostración',async t=>{
  const {wa,db,requests,ev}=fixture(t)
  const server=buildServer(db,wa)
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  t.after(()=>server.close())
  const origin='http://127.0.0.1:'+server.address().port
  const post=(path,data,token)=>fetch(origin+'/'+path,{method:'POST',headers:{origin,
    'content-type':'application/json',authorization:'Bearer '+token},body:JSON.stringify(data)})
  const action={action:'previous',confirmed:true}
  assert.equal((await post('whatsapp',action)).status,401)
  const {token}=await (await post('login',{code:server.issuePanelCode()})).json()
  await wa.start()
  ev.emit('connection.update',{connection:'open'})
  ev.emit('messages.upsert',{type:'notify',messages:[live]})
  assert.equal((await post('whatsapp',{action:'searchAll'},token)).status,400)
  assert.equal((await post('whatsapp',{action:'previous'},token)).status,400)
  assert.equal((await post('whatsapp',{...action,demo:true},token)).status,400)
  assert.equal(requests.length,0)
  assert.equal((await post('whatsapp',action,token)).status,200)
  assert.equal(requests.length,1)
  await post('logout',{},token)
})

test('historial continuo desde texto propio, sin duplicados y con recepción simultánea',async t=>{
  const {db,ev,wa,requests}=fixture(t)
  await wa.start()
  ev.emit('connection.update',{connection:'open'})
  wa.searchAll()
  assert.throws(()=>wa.searchAll())
  const send=message=>ev.emit('messages.upsert',{type:'notify',messages:[message]})
  send({...live,key:{...key,fromMe:false}})
  send({...live,message:{imageMessage:{caption:video}}})
  await flush()
  assert.equal(requests.length,0)
  send({...live,message:{conversation:'Brote'}})
  await flush()
  assert.equal(requests.length,1)
  assert.equal(db.state().reels.length,0)
  const old={...live,key:{...key,id:'old'},messageTimestamp:50}
  ev.emit('messaging-history.set',{...response,messages:[old]})
  send(live)
  send({...live,message:{conversation:'https://vimeo.com/123456'}})
  await new Promise(resolve=>setTimeout(resolve,1650))
  assert.deepEqual(requests[1],[50,old.key,50000])
  ev.emit('messaging-history.set',{...response,peerDataRequestSessionId:'req2',messages:[old]})
  assert.equal((await wa.pairing()).searching,false)
  assert.equal(db.state().reels.length,2)
  const {historical,live:direct,pages,reviewed}=await wa.pairing()
  assert.deepEqual([historical,direct,pages,reviewed],[1,1,2,2])
  wa.searchAll()
  await flush()
  wa.finishHistory('Detenida')
  ev.emit('messaging-history.set',{...response,peerDataRequestSessionId:'req3',get messages(){assert.fail()}})
  send({...live,message:{conversation:'https://vimeo.com/654321'}})
  assert.equal(db.state().reels.length,3)
})
