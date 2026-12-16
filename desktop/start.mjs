import {join} from 'node:path'
import {mkdirSync} from 'node:fs'
import {createInterface} from 'node:readline'

import {Library} from './lib/store.js'
import {Connector} from './lib/whatsapp.js'
import {temporaryAuth} from './lib/temporary-auth.js'
import {buildServer} from './server.js'

// Solo el lanzador inicia este punto de entrada mediante tuberías privadas.
if(process.stdin.isTTY || process.stdout.isTTY || !process.env.LOCALAPPDATA) process.exit(1)
const persistent=process.argv[2]==='--save'
const dir=join(process.env.LOCALAPPDATA,'BroteDemo036')
if(persistent) mkdirSync(dir,{recursive:true})
const library=new Library(persistent?join(dir,'library.sqlite'):':memory:')

const wa=new Connector(library,dir,{auth:temporaryAuth(),autoTopics:true})
wa.temporary=true
const server=buildServer(library,wa,undefined,()=>{
  mkdirSync(dir,{recursive:true})
  library.persist(join(dir,'library.sqlite'))
  console.log('saved')
})
const input=createInterface({input:process.stdin})
let closing=false
function close() {
  if(closing) return
  closing=true
  wa.stop()
  server.close(()=>{library.db.close();process.exit(0)})
  server.closeAllConnections()
}
input.on('close',close)
server.on('error',()=>process.exit(1))
server.listen(3787,'127.0.0.1',()=>{
  input.on('line',line=>{
    if(line==='quit') close()
    if(line==='code' && !closing) console.log(server.issuePanelCode(true) || 'wait')
  })
  console.log('ready')
})
