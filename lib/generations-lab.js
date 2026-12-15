import {mkdirSync,readdirSync,renameSync,statSync} from 'node:fs'
import {join} from 'node:path'
import {randomBytes} from 'node:crypto'
import {publish,restore} from './archive-lab.js'

// Un solo escritor y mantenimiento exclusivo en un directorio temporal de confianza.
function list(root) {
  return readdirSync(root,{withFileTypes:true})
    .filter(entry=>entry.isDirectory() && /^[a-f0-9]{32}$/.test(entry.name))
    .map(entry=>entry.name).sort().reverse()
}

export function saveNext(root,lib,checkpoint) {
  const last=list(root)[0]
  const number=last?parseInt(last.slice(0,12),16)+1:1
  if(number>=2**48) throw Error('Secuencia agotada')
  const id=number.toString(16).padStart(12,'0')+randomBytes(10).toString('hex')
  const dir=join(root,id)
  mkdirSync(dir)
  for(const name of ['copies','vault']) mkdirSync(join(dir,name))
  publish(lib,dir,id,checkpoint)
  return id
}

export function recoverLatest(root) {
  let skipped=0
  for(const id of list(root)) {
    try { return {lib:restore(join(root,id),id),skipped} }
    catch { skipped++ }
  }
  throw Error('No se encontró una copia verificable')
}

// Solo se apartan copias antiguas verificadas o escrituras sin recibo final.
// Si ninguna se puede leer, se conserva todo para diagnóstico.
export function quarantine(root) {
  const pending=[]
  let valid=0,unreadable=0
  for(const id of list(root)) {
    const dir=join(root,id)
    try { statSync(join(dir,'vault',id+'.dpapi')) }
    catch(error) {
      if(error.code!=='ENOENT') throw error
      pending.push(id)
      continue
    }
    try {
      restore(dir,id).db.close()
      if(++valid>3) pending.push(id)
    } catch { unreadable++ }
  }
  if(!valid) throw Error('Sin copia válida para conservar')
  const target=join(root,'quarantine')
  mkdirSync(target,{recursive:true})
  for(const id of pending) renameSync(join(root,id),join(target,id))
  return {moved:pending.length,unreadable,kept:Math.min(valid,3)}
}
