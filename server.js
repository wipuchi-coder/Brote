import {createServer} from 'node:http'
import {readFileSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {execFile} from 'node:child_process'
import {Library,check} from './lib/store.js'
import {Connector} from './lib/whatsapp.js'
import {parseExport} from './public/rules.js'
import {preview,changeReview} from './lib/review.js'
import {evaluation,vote} from './lib/evaluation.js'
import {panelAccess} from './lib/panel-access.js'
import {createInterface} from 'node:readline'

const assets={'/':'index.html','/style.css':'style.css','/app.js':'app.js','/rules.js':'rules.js','/brote.svg':'brote.svg'}
const types={html:'text/html',css:'text/css',js:'text/javascript',svg:'image/svg+xml'}
export function sample() {
  const demo=new Library()
  demo.import(parseExport([
    'Atajos de Python para trabajar con listas','Cómo recordar vocabulario en inglés',
    'La regla del 50/30/20 para tu presupuesto','Diseño de interfaces con Figma',
    'Pomodoro y bloques de concentración','Cómo preparar pasta fresca en casa',
    'Movilidad para empezar el día','¿Cómo funciona la memoria a largo plazo?',
    'Primeros pasos con Arduino','Vacantes de trabajo remoto con LinkedIn'].map((t,i)=>t+' https://www.instagram.com/reel/Ejemplo'+i+'/').join('\n')))
  return demo
}
assets['/access.js']='access.js'
export function buildServer(library,wa,now,persist) {
  const access=panelAccess(()=>wa.stop?.(),now)
  const demo=sample()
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
      if(req.method==='GET' && Object.hasOwn(assets,path)) {
        const name=assets[path]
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
        check(size<=12*1024*1024,'Importa el archivo en partes más pequeñas')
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
      const db=data.demo===true?demo:library
      switch(path) {
        case '/evaluation': return json(evaluation(db,data.key))
        case '/vote': return json(vote(db,data))
        case '/preview': return json(preview(db.db))
        case '/review': return json(changeReview(db,data))
        case '/persist':
          check(db===library && persist && data.confirmed===true && db.db.location()===null)
          persist()
          break
        case '/state': return json({...db.state(),status:db===demo?'Demostración':wa.status,
          canPersist:!!persist && db===library,temporaryAuth:!!wa.temporary,temporaryLibrary:db.db.location()===null})
        case '/import':
          check(Array.isArray(data.items) && data.items.length<=30000,'Importa hasta 30.000 enlaces por lote')
          return json(db.import(data.items.map(item=>({title:item?.title,url:item?.url,meta:item?.meta}))))
        case '/edit': db.edit(data); break
        case '/preference': db.write(()=>db.preference(data)); break
        case '/goal': db.setGoal(data.goal); break
        case '/settings': db.configure(data); break
        case '/whatsapp':
          check(db===library)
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
    } catch (e) {
      if(e instanceof RangeError || e instanceof SyntaxError) json({error:e instanceof SyntaxError?'Datos no válidos':e.message},400)
      else json({error:'No se pudo completar la operación'},500)
    }
  })
  const timer=setInterval(()=>{library.schedule();demo.schedule()},30000)
  server.issuePanelCode=access.issue
  const expiry=setInterval(access.expire,1000)
  server.on('close',()=>{clearInterval(expiry);access.lock();clearInterval(timer);demo.db.close()})
  return server
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  if(!process.stdin.isTTY || !process.stdout.isTTY) {
    console.error('Brote requiere una consola interactiva para desbloquear el panel.')
    process.exit(1)
  }
  const testing=process.argv.includes('--prueba')
  const dir=testing?null:join(process.env.LOCALAPPDATA || process.cwd(),'BroteLocal')
  if(dir) mkdirSync(dir,{recursive:true})
  const library=new Library(testing?':memory:':join(dir,'brote.sqlite'))
  const wa=testing ? {status:'Sin conectar',start(){},stop(){},pairing(){return {status:'Conexión desactivada en pruebas'}}} : new Connector(library,dir)
  const server=buildServer(library,wa)
  const port=testing?3782:3781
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
    terminal.on('close',()=>server.close())
    library.schedule()
    open()
  })
}
