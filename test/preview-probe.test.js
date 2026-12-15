import test from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {setImmediate as flush} from 'node:timers/promises'
import {proto} from '@whiskeysockets/baileys'
import {Connector} from '../lib/whatsapp.js'
import {previewProbe} from '../lib/preview-probe.js'
import {linksOnly} from '../public/rules.js'

const a='https://www.instagram.com/reel/Prueba123/', b='https://www.youtube.com/watch?v=AbCD1234567'
const card={text:a,matchedText:a+'?igsh=prueba',title:'Ejemplo en Instagram',description:'#Python'}
test('solo señales únicas, sin contenido, imágenes ni coincidencias dudosas',()=>{
  const probe=previewProbe([a,b])
  const visit=c=>probe.observe({extendedTextMessage:c},linksOnly(c.text))
  const unsafe={get title(){assert.fail()},get description(){assert.fail()}}
  visit({__proto__:unsafe,text:a+' '+b,matchedText:a})
  visit({__proto__:unsafe,text:a,matchedText:b})
  visit({__proto__:unsafe,text:b})
  visit({__proto__:unsafe,text:'https://vimeo.com/123456',matchedText:'https://vimeo.com/123456'})
  for(let i=0;i<2;i++) visit({...card,get jpegThumbnail(){assert.fail()}})
  assert.deepEqual(probe.totals().Reels,{total:1,seen:1,matched:1,title:1,description:1,creator:1,tags:1,content:1,unverified:1})
  assert.equal(probe.totals().YouTube.content,0)
  assert.doesNotMatch(JSON.stringify(probe.totals()),/Ejemplo|Python|https/)
})
test('solo historial solicitado del chat propio, sin altas en directo ni escrituras',async t=>{
  const probe=previewProbe([a,b]),ev=new EventEmitter(),me={id:'101@s.whatsapp.net'}
  let writes=0
  const wa=new Connector({get:()=>1,import:()=>{writes++;return {added:1}}},'.',{probe,
    auth:async()=>({state:{creds:{me}}}),connect:()=>({ev,end:async()=>{},fetchMessageHistory:async()=>'req'})})
  t.after(()=>wa.stop())
  await wa.start()
  ev.emit('connection.update',{connection:'open'})
  wa.searchAll()
  const key={remoteJid:me.id,fromMe:true,id:'test'}
  const item={key,messageTimestamp:100,message:{extendedTextMessage:card}}
  ev.emit('messages.upsert',{type:'notify',messages:[item]})
  await flush()
  const event={syncType:proto.HistorySync.HistorySyncType.ON_DEMAND,peerDataRequestSessionId:'req'}
  ev.emit('messaging-history.set',{...event,peerDataRequestSessionId:'bad',messages:[item]})
  assert.equal(probe.totals().Reels.seen,0)
  ev.emit('messaging-history.set',{...event,messages:[
    {key:{...key,fromMe:false},get message(){assert.fail()}},
    {key:{...key,remoteJid:'102@s.whatsapp.net'},get message(){assert.fail()}},item]})
  assert.equal(probe.totals().Reels.content,1)
  assert.equal(writes,0)
  assert.equal(wa.reviewed,1)
})
