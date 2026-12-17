import {makeWASocket, useMultiFileAuthState, DEFAULT_CONNECTION_CONFIG, DisconnectReason,
  proto, jidNormalizedUser} from '@whiskeysockets/baileys'
import {simulationProbe} from './simulation-probe.js'
import QRCode from 'qrcode'
import {join} from 'node:path'
import {previewProbe} from './preview-probe.js'
import {classify,pending,linksOnly} from '../public/rules.js'

const onDemand=proto.HistorySync.HistorySyncType.ON_DEMAND
const batchSize=50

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

function scan(messages,me,visit) {
  const items=[]
  for (const entry of messages) {
    if (!selfChat(entry?.key,me)) continue
    const body=entry.message
    const links=linksOnly(body?.conversation || body?.extendedTextMessage?.text)
    visit?.(entry,links.length,links)
    items.push(...links)
  }
  return items
}
export function collect(messages,me) {
  return scan(messages,me)
}
function cursor(entry) {
  const {remoteJid,id}=entry.key
  const ms=Number(entry.messageTimestamp)*1000
  if(typeof id==='string' && id && Number.isSafeInteger(ms) && ms>0)
    return {key:{remoteJid,id,fromMe:true},ms}
}

export class Connector {
  generation=0
  status='Sin conectar'
  attempts=0
  qr=null
  anchor=null
  pending=null
  historyStatus=''
  added=0
  historical=0
  reviewed=0
  searching=false
  pages=0
  searchAll() {
    if(this.status!=='Conectado' || this.pending || this.searching)
      throw new RangeError('Comprueba la conexión y la búsqueda activa.')
    this.historyComplete=false
    this.searching=true
    this.pages=this.reviewed=0
    this.historyStatus='Envíate la palabra Brote como texto desde tu teléfono para empezar.'
    if(this.anchor) this.previous()
  }
  finishHistory(status='') {
    this.searching=false
    clearTimeout(this.nextPage)
    clearTimeout(this.pending?.timer)
    this.pending=null
    this.historyStatus=status
  }
  matchesHistory(event) {
    return !!this.pending?.id && event?.syncType===onDemand &&
      event.peerDataRequestSessionId===this.pending.id
  }
  async previous() {
    if(!this.socket || this.status!=='Conectado' || !this.anchor || this.pending)
      throw new RangeError('Espera la conexión y envíate un enlace nuevo antes de buscar.')
    const request=this.pending={id:null}
    this.historyStatus='Buscando enlaces anteriores… Lote '+(this.pages+1)
    request.timer=setTimeout(()=>{
      if(this.pending===request) this.finishHistory('Sin respuesta verificable. Reintenta o importa el TXT.')
    },45000)
    request.timer.unref()
    // El panel debe seguir disponible para pausar incluso si el teléfono no responde.
    const socket=this.socket, anchor=this.anchor
    Promise.resolve().then(()=>{
      if(this.pending===request) return socket.fetchMessageHistory(batchSize,anchor.key,anchor.ms)
    }).then(id=>{
      if(this.pending===request && typeof id==='string') request.id=id
    }).catch(()=>{
      if(this.pending===request) this.finishHistory('No se pudo solicitar el historial. Usa el TXT.')
    })
  }
  classifyPreview(entry,links) {
    if(!this.autoTopics || links.length!==1) return
    const rules=this.library.rules?.()
    if(rules){
      previewProbe([links[0].url],(_url,_platform,title,description)=>{
        const match=classify(title+' '+description,rules,true)
        if(match!==pending) links[0].autoTopic=match
      }).observe(entry.message,links)
      if(links[0].autoTopic) return
    }
    const probe=simulationProbe([links[0].url],{validation:true})
    probe.observe(entry.message,links)
    const [item]=probe.suggestions()
    if(item) links[0].autoTopic=item.topic
  }
  constructor(library,dir,dependencies={}) {
    this.probe=dependencies.probe
    this.autoTopics=!this.probe && dependencies.autoTopics===true
    this.library=library
    this.dir=dir
    this.auth=dependencies.auth || useMultiFileAuthState
    this.connect=dependencies.connect || makeWASocket
  }
  startImport() {
    if(this.status==='Conectado') return this.searchAll()
    this.importOnOpen=true
    return this.start()
  }
  stop(status='En pausa') {
    this.importOnOpen=false
    this.generation++
    this.finishHistory()
    this.anchor=null
    this.added=0
    this.pages=this.reviewed=this.historical=0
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
        shouldSyncHistoryMessage:event=>current() && this.matchesHistory(event),autoImportGroupHistory:false,
        fireInitQueries:false,emitOwnEvents:false,enableRecentMessageCache:false,
        generateHighQualityLinkPreview:false,
        shouldIgnoreJid:jid=>!own(jid,identity()),
        logger:DEFAULT_CONNECTION_CONFIG.logger.child({},{level:'silent'}),
        getMessage:async()=>undefined
      })
      const receive=event=>{
        if(!current() || event?.type!=='notify' || event.requestId!=null) return
        try {
          const items=scan(event.messages,identity(),(entry,n,links)=>{
            this.classifyPreview(entry,links)
            if(!this.anchor && (n || (this.searching &&
              (entry.message?.conversation || entry.message?.extendedTextMessage?.text)))) {
              this.anchor=cursor(entry)
              if(this.anchor && this.searching) this.previous()
            }
          })
          if(!this.probe && items.length) this.added+=this.library.import(items).added
        } catch { this.status='No se pudo importar un lote' }
      }
      socket.ev.on('messages.upsert',receive)
      socket.ev.on('messaging-history.set',event=>{
        if(!current() || !this.matchesHistory(event)) return
        try {
          if(!Array.isArray(event.messages) || event.messages.length>batchSize)
            return this.finishHistory('Lote inesperado. Usa el TXT.')
          let oldest=this.anchor, reviewed=0
          const items=scan(event.messages,identity(),(entry,n,links)=>{
            this.classifyPreview(entry,links)
            this.probe?.observe(entry.message,links)
            reviewed++
            const point=cursor(entry)
            if(point && point.ms<oldest.ms) oldest=point
          })
          const count=!this.probe && items.length?this.library.import(items).added:0
          this.added+=count
          this.historical+=count
          this.pages++
          this.reviewed+=reviewed
          const advanced=oldest!==this.anchor
          this.anchor=oldest
          if(this.searching && advanced) {
            clearTimeout(this.pending.timer)
            this.pending=null

            this.historyStatus='Lotes revisados · '+this.pages+' · Buscando más…'
            this.nextPage=setTimeout(()=>{if(this.searching) this.previous()},1500)
            return
          }
          this.historyComplete=this.searching && !advanced
          this.finishHistory('Enlaces nuevos en este lote: '+count+'.'+
            (advanced?' Puedes buscar otro lote.':' Sin más datos anteriores verificables.'))
        } catch { this.finishHistory('No se pudo procesar el lote. Usa el TXT.') }
      })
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
          if(this.importOnOpen) {
            this.importOnOpen=false
            this.searchAll()
          }
        }
        if(connection!=='close') return
        this.finishHistory()
        this.anchor=null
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
    return {historical:this.historical,live:this.added-this.historical,pages:this.pages,reviewed:this.reviewed,
      status:this.status,searching:this.searching,added:this.added,historyStatus:this.historyStatus,
      waitingForAnchor:this.searching && !this.anchor,canSearch:this.status==='Conectado' && !!this.anchor && !this.pending,
      active:!!(this.socket || this.status==='Reconectando' || this.status==='Conectando'),
      image:this.qr ? await QRCode.toDataURL(this.qr,{margin:2,width:300}) : null}
  }
}
