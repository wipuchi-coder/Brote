import {execFile} from 'node:child_process'
import {join} from 'node:path'
import {createInterface} from 'node:readline'
import {pathToFileURL} from 'node:url'
import {panelServer} from '../server.js'
import {readLibrary} from '../lib/validation.js'
import {validationCenter} from '../lib/validation-center.js'

export function examples() {
  const titles=['Python y Docker','Presupuesto','Diseño en Figma','Cocina','Inglés y pronunciación','Astronomía']
  return Array.from({length:113},(_,i)=>({
    url:'https://www.instagram.com/reel/Ejemplo'+i+'/',
    title:i<60?titles[i%titles.length]+' · Ejemplo '+(i+1):'',
    category:'Por clasificar',manual:0
  }))
}

export function validationServer(center) {
  const files={'/':'validation.html','/app.js':'validation.js','/access.js':'access.js',
    '/theme.js':'theme.js','/style.css':'style.css','/validation.css':'validation.css','/brote.svg':'brote.svg'}
  return panelServer({onLock:center.lock,handle:center.handle,files})
}

if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  if(!process.stdin.isTTY || !process.stdout.isTTY) {
    console.error('Abre el centro en una consola interactiva.')
    process.exit(1)
  }
  const demo=process.argv.includes('--prueba')
  let center
  try {
    if(demo) center=validationCenter(examples(),':memory:')
    else {
      const dir=join(process.env.LOCALAPPDATA,'BrotePreview31')
      center=validationCenter(readLibrary(join(dir,'library.sqlite')),join(dir,'validation-0354.sqlite'))
    }
  } catch {
    console.error('No se pudo abrir la biblioteca de BrotePreview31. Para usar ejemplos, ejecuta node desktop/validate.mjs --prueba')
    process.exit(1)
  }
  const server=validationServer(center)
  const port=demo?3785:3784
  const address='http://127.0.0.1:'+port
  server.on('error',()=>{console.error('No se pudo abrir el puerto local. Comprueba si el centro ya está abierto.');process.exit(1)})
  server.listen(port,'127.0.0.1',()=>{
    const terminal=createInterface({input:process.stdin,output:process.stdout})
    console.log('Brote · Centro de validación en '+address+(demo?' · Ejemplos ficticios':''))
    console.log('Mantén esta ventana abierta. Pulsa Enter para generar otro código o Ctrl+C para salir.')
    function issue() {
      const code=server.issuePanelCode()
      console.log(code?'Código de un solo uso (2 minutos)  '+code:'Espera 30 segundos y pulsa Enter.')
    }
    terminal.on('line',issue)
    terminal.on('close',async()=>{
      server.close()
      server.closeAllConnections()
      await center.close()
    })
    issue()
    if(process.argv.includes('--abrir')) execFile('explorer.exe',[address],()=>{})
  })
}
