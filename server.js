import {createServer} from 'node:http'
import {readFileSync,mkdirSync} from 'node:fs'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {execFile} from 'node:child_process'
import {Library,check} from './lib/store.js'
import {Connector} from './lib/whatsapp.js'
import {defaults,parseExport} from './public/rules.js'
import {preview,changeReview} from './lib/review.js'
import {evaluation,vote} from './lib/evaluation.js'
import {panelAccess} from './lib/panel-access.js'
import {createInterface} from 'node:readline'

const assets={'/chevron.svg':'chevron.svg','/categories.js':'categories.js','/data-local.js':'data-local.js','/data-client.js':'data-client.js','/':'index.html','/theme.js':'theme.js','/style.css':'style.css','/app.js':'app.js','/rules.js':'rules.js','/brote.svg':'brote.svg'}
const types={html:'text/html',css:'text/css',js:'text/javascript',svg:'image/svg+xml'}
export function sample() {
  const demo=new Library()
  demo.configure({goal:3,rules:defaults})
  demo.import(parseExport([
    'Atajos de Python para trabajar con listas','Cómo recordar vocabulario en inglés',
    'La regla del 50/30/20 para tu presupuesto','Diseño de interfaces con Figma',
    'Pomodoro y bloques de concentración','Cómo preparar pasta fresca en casa',
    'Movilidad para empezar el día','¿Cómo funciona la memoria a largo plazo?',
    'Primeros pasos con Arduino','Vacantes de trabajo remoto con LinkedIn'].map((t,i)=>t+' https://www.instagram.com/reel/Ejemplo'+i+'/').join('\n')))
  return demo
}
for(const file of ['import-formats.js', 'import-ui.js', 'import-worker.js', 'importer.js','library-query.js','library-ui.js','backup.js','backup-ui.js']) assets['/'+file]=file
assets['/access.js']='access.js'
export function panelServer({onLock,now,handle,files=assets}) {
  const access=panelAccess(onLock,now)
  const server=createServer(async(req,res)=>{
    res.setHeader('Cache-Control','no-store')
    res.setHeader('Referrer-Policy','no-referrer')
    res.setHeader('X-Content-Type-Options','nosniff')
    res.setHeader('Content-Security-Policy',"default-src 'self'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'")
    res.setHeader('Cross-Origin-Resource-Policy','same-origin')
    const json=(data,code=200)=>{
      res.writeHead(code,{'Content-Type':'application/json; charset=utf-8'})
      res.end(JSON.stringify(data))
    }
    try {
      const host='127.0.0.1:'+server.address().port
      if(req.headers.host!==host || (req.headers.origin && req.headers.origin!=='http://'+host))
        return json({error:'Origen no permitido'},403)
      const path=req.url.split('?')[0]
      if(req.method==='GET' && Object.hasOwn(files,path)) {
        const name=files[path]
        const content=readFileSync(new URL('./public/'+name,import.meta.url))
        res.writeHead(200,{'Content-Type':types[name.split('.').pop()]+'; charset=utf-8'})
        return res.end(content)
      }
      if(req.method!=='POST' || req.headers.origin!=='http://'+host || req.headers['content-type']!=='application/json')
        return json({error:'Solicitud no admitida'},403)
      const authorized=()=>access.valid(req.headers.authorization)
      const denied=()=>json({error:'Panel bloqueado'},401)
      if(path!=='/login' && !authorized()) return denied()
      const chunks=[]
      let size=0
      for await(const chunk of req) {
        size+=chunk.length
        if(path==='/login' && size>256) return json({error:'Solicitud demasiado grande'},413)
        check(size<=(path==='/restore'?33:12)*1024*1024,'Importa el archivo en partes más pequeñas')
        chunks.push(chunk)
      }
      if(path!=='/login' && !authorized()) return denied()
      const data=JSON.parse(Buffer.concat(chunks).toString())
      check(data && typeof data==='object')
      if(path==='/login') {
        const {status,...result}=access.login(data.code)
        if(status===429) return json({error:'Espera 30 segundos y genera otro código en la consola.'},429)
        if(status!==200) return json({error:'Código incorrecto o vencido. Pulsa Enter en la consola para generar otro.'},401)
        return json(result)
      }
      if(path==='/logout') { access.lock();return json({ok:true}) }
      if(path==='/activity') return json(access.touch())
      if(path==='/session') return json({ok:true})
      const result=await handle(path,data,json,authorized,denied)
      if(!res.writableEnded) return authorized()?json(result):denied()
    } catch (e) {
      if(e instanceof RangeError || e instanceof SyntaxError) json({error:e instanceof SyntaxError?'Datos no válidos':e.message},400)
      else json({error:'No se pudo completar la operación'},500)
    }
  })
  server.issuePanelCode=access.issue
  const expiry=setInterval(access.expire,1000)
  server.on('close',()=>{clearInterval(expiry);access.lock()})
  return server
}

export function buildServer(library,wa,now,persist) {
  const demo=sample()
  const server=panelServer({onLock:()=>wa.stop?.(),now,
    async handle(path,data,json,authorized,denied) {
      const db=data.demo===true?demo:library
      switch(path) {
        case '/backup': return json(db.backup())
        case '/restore': return json(await db.restore(data,authorized))
        case '/evaluation': return json(evaluation(db,data.key))
        case '/vote': return json(vote(db,data))
        case '/preview': return json(preview(db.db))
        case '/review': return json(changeReview(db,data))
        case '/persist':
          check(db===library && persist && data.confirmed===true && db.db.location()===null)
          persist()
          break
        case '/state': return json({...db.state(),status:db===demo?'Demostración':wa.status,
          autoTopics:!!wa.autoTopics,canPersist:!!persist && db===library,temporaryAuth:!!wa.temporary,temporaryLibrary:db.db.location()===null})
        case '/batch': db.batch(data); break
        case '/priorities': db.prioritize(data.ids); break
        case '/manual-import': return json(db.manualImport(data.items))
        case '/import':
          check(Array.isArray(data.items) && data.items.length<=30000,'Importa hasta 30.000 enlaces por lote')
          return json(db.import(data.items.map(item=>({title:item?.title,url:item?.url,meta:item?.meta}))))
        case '/catalog': db.catalog(data); break
        case '/category': db.changeCategory(data); break
        case '/edit': db.edit(data); break
        case '/preference': db.write(()=>db.preference(data)); break
        case '/goal': db.setGoal(data.goal); break
        case '/settings': db.configure(data); break
        case '/whatsapp':
          check(db===library)
          if(data.action==='startImport') {
            check(wa.autoTopics && data.confirmed===true,'Confirma la importación del chat personal.')
            await wa.startImport()
          }
          if(data.action==='start') await wa.start()
          if(data.action==='stop') wa.stop()
          if(data.action==='cancelHistory') wa.finishHistory('Búsqueda detenida. Sigues recibiendo enlaces nuevos.')
          if(data.action==='searchAll') {
            check(data.confirmed===true,'Confirma la búsqueda en el chat personal.')
            wa.searchAll()
          }
          if(data.action==='previous') {
            check(!wa.searching,'Ya hay una búsqueda en curso.')
            check(data.confirmed===true,'Confirma la búsqueda en el chat personal.')
            await wa.previous()
          }
          if(!authorized()) return denied()
          const info=await wa.pairing()
          return authorized()?json(info):denied()
        default: return json({error:'Ruta desconocida'},404)
      }
      json({ok:true})
    }
  })
  const timer=setInterval(()=>{library.schedule();demo.schedule()},30000)
  server.on('close',()=>{clearInterval(timer);demo.db.close()})
  return server
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  if(!process.stdin.isTTY || !process.stdout.isTTY) {
    console.error('Brote requiere una consola interactiva para desbloquear el panel.')
    process.exit(1)
  }
  const testing=process.argv.includes('--prueba')
  const study=!testing && process.argv.includes('--estudio')
  const dir=study?join(process.env.LOCALAPPDATA,'BrotePreview31'):testing?null:join(process.env.LOCALAPPDATA || process.cwd(),'BroteLocal')
  if(dir) mkdirSync(dir,{recursive:true})
  const file=testing?':memory:':join(dir,study?'library.sqlite':'brote.sqlite')
  if(study && !existsSync(file)) throw Error('No se encontró la biblioteca de BrotePreview31')
  const library=new Library(file)
  if(study) {
    const {applyTopics}=await import('./lib/auto-topics.js')
    applyTopics(library.db,join(dir,'validation-0354.sqlite'))
  }
  const wa=testing ? {status:'Sin conectar',start(){},stop(){},pairing(){return {status:'Conexión desactivada en pruebas'}}} : new Connector(library,dir,study?{auth:(await import('./lib/temporary-auth.js')).temporaryAuth()}:{})
  if(study) wa.temporary=true
  const server=buildServer(library,wa)
  const port=study?3786:testing?3782:3781
  const address='http://127.0.0.1:'+port
  function open() {
    if(process.argv.includes('--abrir')) execFile('explorer.exe',[address],()=>{})
  }
  server.on('error',err=>{
    if(err.code==='EADDRINUSE') {
      console.log('El puerto está en uso. Comprueba si Brote ya está abierto.')
      process.exit(1)
    } else process.exit(1)
  })
  server.listen(port,'127.0.0.1',()=>{
    console.log('Brote disponible en '+address+'  |  Mantén esta ventana abierta. Para salir, pulsa Ctrl+C.')
    const terminal=createInterface({input:process.stdin,output:process.stdout})
    console.log('Pulsa Enter aquí para obtener un código de acceso de un solo uso. No lo compartas.')
    terminal.on('line',()=>{
      const code=server.issuePanelCode()
      process.stdout.write(code?'Código para '+address+' (2 minutos)  '+code+'\n':'Espera 30 segundos y pulsa Enter.\n')
    })
    if(study) terminal.emit('line')
    terminal.on('close',()=>server.close())
    library.schedule()
    open()
  })
}
