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
export function buildServer(library,wa) {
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
      const chunks=[]
      let size=0
      for await(const chunk of req) {
        size+=chunk.length
        check(size<=12*1024*1024,'Importa el archivo en partes más pequeñas')
        chunks.push(chunk)
      }
      const data=JSON.parse(Buffer.concat(chunks).toString())
      check(data && typeof data==='object')
      const db=data.demo===true?demo:library
      switch(path) {
        case '/evaluation': return json(evaluation(db,data.key))
        case '/vote': return json(vote(db,data))
        case '/preview': return json(preview(db.db))
        case '/review': return json(changeReview(db,data))
        case '/state': return json({...db.state(),status:db===demo?'Demostración':wa.status})
        case '/import':
          check(Array.isArray(data.items) && data.items.length<=30000,'Importa hasta 30.000 enlaces por lote')
          return json(db.import(data.items.map(item=>({title:item?.title,url:item?.url,meta:item?.meta}))))
        case '/edit': db.edit(data); break
        case '/preference': db.write(()=>db.preference(data)); break
        case '/settings': db.configure(data); break
        case '/whatsapp':
          check(db===library)
          if(data.action==='start') await wa.start()
          if(data.action==='stop') wa.stop()
          return json(await wa.pairing())
        default: return json({error:'Ruta desconocida'},404)
      }
      json({ok:true})
    } catch (e) {
      if(e instanceof RangeError || e instanceof SyntaxError) json({error:e instanceof SyntaxError?'Datos no válidos':e.message},400)
      else json({error:'No se pudo completar la operación'},500)
    }
  })
  const timer=setInterval(()=>{library.schedule();demo.schedule()},30000)
  server.on('close',()=>{clearInterval(timer);demo.db.close()})
  return server
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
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
      fetch(address+'/').then(async res=>{if((await res.text()).includes('<title>Brote ·')) open()}).catch(()=>{}).finally(()=>process.exit(1))
    } else process.exit(1)
  })
  server.listen(port,'127.0.0.1',()=>{
    console.log('Brote disponible en '+address+'  |  Mantén esta ventana abierta. Para salir, pulsa Ctrl+C.')
    library.schedule()
    if(library.get('resume',false)) wa.start()
    open()
  })
}
