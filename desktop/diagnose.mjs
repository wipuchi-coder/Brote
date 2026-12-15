import {DatabaseSync} from 'node:sqlite'
import {join} from 'node:path'
import {Connector} from '../lib/whatsapp.js'
import {temporaryAuth} from '../lib/temporary-auth.js'
import {simulationProbe} from '../lib/simulation-probe.js'
import {previewProbe} from '../lib/preview-probe.js'

if(process.stdin.isTTY || process.stdout.isTTY || process.argv[2]!=='--private-window') process.exit(1)
const send=data=>process.stdout.write('BROTE '+JSON.stringify(data)+'\n')
function load() {
  const db=new DatabaseSync(join(process.env.LOCALAPPDATA,'BrotePreview31','library.sqlite'),{readOnly:true})
  try {
    db.exec('PRAGMA query_only=ON')
    const urls=db.prepare('SELECT DISTINCT url FROM reels').all().map(r=>r.url)
    if(urls.length!==113) throw Error()
    return process.argv[3]==='--simulate'?simulationProbe(urls):previewProbe(urls)
  } finally {db.close()}
}
let probe
try {probe=load()} catch {send({status:'Biblioteca distinta o inaccesible'});process.exit(1)}
const wa=new Connector({get:()=>1,set:()=>{}},'.',{auth:temporaryAuth(),probe})
let ending=false,started=false,last='',qr
async function end(status) {
  if(ending) return
  ending=true
  wa.finishHistory()
  send({status,totals:probe.totals(),pages:wa.pages,reviewed:wa.reviewed})
  setTimeout(()=>process.exit(0),5000)
  try { if(wa.socket?.user) await wa.socket.logout() } catch {}
  wa.stop()
  process.exit(0)
}
process.on('uncaughtException',()=>end('Interrumpido'))
process.on('unhandledRejection',()=>end('Interrumpido'))
process.stdin.on('data',()=>end('Cancelado'))
process.stdin.on('end',()=>end('Ventana cerrada'))
setTimeout(()=>end('Tiempo agotado'),600000)
await wa.start()
setInterval(async()=>{
  if(ending) return
  if(wa.status==='Conectado' && !started) {
    started=true
    wa.searchAll()
  }
  if(started && !wa.searching) return end(wa.historyStatus||'Interrumpido')
  if(!wa.socket && wa.status!=='Reconectando' && wa.status!=='Conectando') return end(wa.status)
  if(wa.qr && qr!==wa.qr) {
    qr=wa.qr
    const info=await wa.pairing()
    if(!ending && qr===wa.qr) send({image:info.image})
  }
  const status=wa.historyStatus||wa.status
  if(status!==last){last=status;send({status})}
},400)
