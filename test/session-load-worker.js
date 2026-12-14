// Proceso desechable. El supervisor nunca entrega una ruta libre.
import fs from 'node:fs'
import {syncBuiltinESMExports} from 'node:module'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {resumeLabWorker} from '../lib/session-lab.js'

const {ticket,step}=JSON.parse(fs.readFileSync(0,'utf8'))
const lab=resumeLabWorker(ticket)
const type='message-secret'
const count=30000
const id=i=>'chat-ficticio:autor-ficticio:mensaje-'+i
const secret=(i,revision)=>createHash('sha256').update(id(i)+'/'+revision).digest()
const metrics={step}
function elapsed(start) {return Math.round(performance.now()-start)}
async function time(name,fn) {
  const start=performance.now()
  const result=await fn()
  metrics[name]=elapsed(start)
  return result
}
async function verify(keys,revision) {
  let n=0
  for await(const [key,item] of keys.list(type)) {
    assert.equal(key,id(n))
    assert.ok(secret(n,n===0?revision:0).equals(item.secret),'Contenido sintético distinto')
    n++
  }
  assert.equal(n,count)
  metrics.records=n
}
if(step==='recover') {
  assert.throws(()=>lab.activate(),/DPAPI/)
  await time('restoreMs',()=>lab.recover('anterior'))
}
if(step==='restart') await time('discardMs',()=>lab.recover('actual'))
const {state:{keys}}=await time('openMs',()=>lab.activate())
if(step==='seed') {
  const batch=Object.fromEntries(Array.from({length:count},(_,i)=>[id(i),{secret:secret(i,0)}]))
  await time('batchMs',()=>keys.set({[type]:batch}))
} else if(step==='update') {
  await time('verifyMs',()=>verify(keys,0))
  for(let revision=1;revision<=3;revision++)
    await time('single'+revision+'Ms',()=>keys.set({[type]:{[id(0)]:{secret:secret(0,revision)}}}))
} else if(step==='interrupt') {
  // Interrumpir después de escribir el nuevo cifrado y antes de sustituir la copia.
  const rename=fs.renameSync
  fs.renameSync=(from,to)=>{
    if(from.endsWith('copia.dpapi')) process.exit(73)
    return rename(from,to)
  }
  syncBuiltinESMExports()
  await keys.set({[type]:{[id(0)]:{secret:secret(0,4)}}})
  throw Error('No se interrumpió la escritura')
} else {
  assert.ok(['restart','recover','final'].includes(step))
  await time('verifyMs',()=>verify(keys,step==='restart'?3:2))
}
lab.pause()
metrics.peakNodeMiB=Number((process.resourceUsage().maxRSS/1024).toFixed(1))
console.log(JSON.stringify(metrics))
