import {sampleCategories} from './sample-categories.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {setImmediate as flush} from 'node:timers/promises'
import {proto} from '@whiskeysockets/baileys'
import {Library} from '../lib/store.js'
import {Connector} from '../lib/whatsapp.js'

test('demo QR clasifica historial y directo, protege correcciones y descarta texto y chats ajenos',async t=>{
  const db=sampleCategories(new Library()),ev=new EventEmitter(),me={id:'100@s.whatsapp.net'}
  const wa=new Connector(db,'.',{autoTopics:true,auth:async()=>({state:{creds:{me}}}),
    connect:()=>({ev,end:async()=>{},fetchMessageHistory:async()=>'req'})})
  t.after(()=>{wa.stop();db.db.close()})
  await wa.start()
  ev.emit('connection.update',{connection:'open'})
  const url=n=>'https://www.instagram.com/reel/Video'+n+'/'
  function entry(n,title,match=n,jid=me.id) {
    return {key:{id:'m'+n,fromMe:true,remoteJid:jid},messageTimestamp:100,
      message:{extendedTextMessage:{text:'Privado '+url(n),matchedText:url(match),title,description:'TextoReservado'}}}
  }
  const live=(...messages)=>ev.emit('messages.upsert',{type:'notify',messages})
  live(entry(1,'Python Docker'),entry(2,'Java',3),entry(3,'Cocina',3,'101@s.whatsapp.net'))
  const list=()=>db.db.prepare('SELECT * FROM reels ORDER BY id').all()
  assert.deepEqual(list().map(r=>r.category),['Programación','Por clasificar'])
  db.changeCategory({id:1,category:'Idiomas',manual:0,previous:'Programación'})
  wa.searchAll()
  await flush()
  ev.emit('messaging-history.set',{syncType:proto.HistorySync.HistorySyncType.ON_DEMAND,
    peerDataRequestSessionId:'req',messages:[entry(1,'Cocina'),entry(2,'Python'),entry(4,'Python cocina'),entry(5,'Inglés')]})
  assert.deepEqual(list().map(r=>r.category),['Idiomas','Programación','Por clasificar','Idiomas'])
  assert.doesNotMatch(JSON.stringify(db.state().reels),/Privado|TextoReservado|Docker|Python/)
})
