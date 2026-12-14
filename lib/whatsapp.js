import {makeWASocket, useMultiFileAuthState, DEFAULT_CONNECTION_CONFIG, DisconnectReason,
  normalizeMessageContent, jidNormalizedUser} from '@whiskeysockets/baileys'
import QRCode from 'qrcode'
import {join} from 'node:path'
import {extract} from '../public/rules.js'

function personal(jid) {
  return typeof jid==='string' && /^\d+(?::\d+)?@(?:s\.whatsapp\.net|lid|c\.us)$/.test(jid)
    ? jidNormalizedUser(jid) : null
}

function own(jid,me) {
  const id=personal(jid)
  return !!id && (id===personal(me?.id) || id===personal(me?.lid))
}

function selfChat(key,me) {
  if(key?.fromMe!==true || !personal(key.remoteJid)) return false
  // Una dirección alternativa no puede contradecir una identidad conocida.
  const addresses=[key.remoteJid,key.remoteJidAlt].filter(jid=>jid!=null)
  const known=[personal(me?.id),personal(me?.lid)].filter(Boolean)
  return addresses.some(jid=>own(jid,me)) && addresses.every(jid=>{
    const id=personal(jid)
    return id && (known.includes(id) || !known.some(k=>k.split('@')[1]===id.split('@')[1]))
  })
}

export function collect(messages,me) {
  const items=[]
  for (const entry of messages) {
    if (!selfChat(entry?.key,me)) continue
    const {message,messageTimestamp}=entry
    const body=normalizeMessageContent(message)
    const card=body?.extendedTextMessage
    const text=body?.conversation || card?.text || body?.imageMessage?.caption || body?.videoMessage?.caption
    if (!text) continue
    const preview=[card?.title,card?.description].filter(Boolean).join(' ')
    for (const item of extract(text,preview)) {
      items.push({...item,saved:Number(messageTimestamp)*1000 || undefined})
    }
  }
  return items.sort((a,b)=>a.saved-b.saved)
}

export class Connector {
  generation=0
  status='Sin conectar'
  attempts=0
  qr=null
  constructor(library,dir,dependencies={}) {
    this.library=library
    this.dir=dir
    this.auth=dependencies.auth || useMultiFileAuthState
    this.connect=dependencies.connect || makeWASocket
  }
  stop(status='En pausa') {
    this.generation++
    clearTimeout(this.timer)
    this.qr=null
    this.socket?.end().catch(()=>{})
    this.socket=null
    this.status=status
  }
  async start() {
    if(this.socket || this.status==='Conectando') return
    clearTimeout(this.timer)
    const run=++this.generation
    const current=()=>this.generation===run
    this.status='Conectando'
    try {
      const {state,saveCreds}=await this.auth(join(this.dir,'session-'+this.library.get('session',1)))
      if(!current()) return
      let socket
      const identity=()=>state.creds.me || socket?.user
      socket=this.socket=this.connect({
        auth:state,markOnlineOnConnect:false,syncFullHistory:false,
        shouldSyncHistoryMessage:()=>false,autoImportGroupHistory:false,
        fireInitQueries:false,emitOwnEvents:false,enableRecentMessageCache:false,
        generateHighQualityLinkPreview:false,
        shouldIgnoreJid:jid=>!own(jid,identity()),
        logger:DEFAULT_CONNECTION_CONFIG.logger.child({},{level:'silent'}),
        getMessage:async()=>undefined
      })
      const receive=event=>{
        if(!current() || event?.type!=='notify' || event.requestId!=null) return
        try {
          const items=collect(event.messages,identity())
          if(items.length) this.library.import(items)
        } catch { this.status='No se pudo importar un lote' }
      }
      socket.ev.on('messages.upsert',receive)
      socket.ev.on('creds.update',()=>{
        if(current()) saveCreds().catch(()=>{if(current()) this.stop('Error al guardar la sesión')})
      })
      socket.ev.on('connection.update',({connection,qr,lastDisconnect})=>{
        if(!current()) return
        if(qr) { this.qr=qr; this.status='Escanea el QR' }
        if(connection==='open') {
          this.qr=null
          this.status='Conectado'
          this.attempts=0
        }
        if(connection!=='close') return
        const reason=lastDisconnect?.error?.output?.statusCode
        const wasPairing=!!this.qr
        this.qr=null
        this.socket=null
        this.generation++
        if([DisconnectReason.loggedOut,DisconnectReason.badSession].includes(reason)) {
          this.library.set('session',this.library.get('session',1)+1)
          return this.stop('Vuelve a vincular')
        }
        if([403,411,440].includes(reason) || (wasPairing && reason!==DisconnectReason.restartRequired))
          return this.stop('Conexión interrumpida')
        this.status='Reconectando'
        const delay=reason===DisconnectReason.restartRequired ? 1200 : Math.min(60000,3000*2**this.attempts++)
        this.timer=setTimeout(()=>this.start(),delay)
      })
    } catch { if(current()) this.stop('No se pudo conectar') }
  }
  async pairing() {
    return {status:this.status,active:!!(this.socket || this.status==='Reconectando' || this.status==='Conectando'),
      image:this.qr ? await QRCode.toDataURL(this.qr,{margin:2,width:300}) : null}
  }
}
