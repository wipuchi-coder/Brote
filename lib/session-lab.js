// Laboratorio Windows. Sin rutas de entrada, sockets ni acceso a BroteLocal.
import {dpapi} from './dpapi-lab.js'
import {join,basename} from 'node:path'
import {tmpdir} from 'node:os'
import {deserialize,serialize} from 'node:v8'
import {randomUUID} from 'node:crypto'
import {mkdtempSync,lstatSync,readFileSync,writeFileSync,renameSync,
  readdirSync,unlinkSync,rmdirSync} from 'node:fs'
import {proto} from '@whiskeysockets/baileys'

const types=new Set(['pre-key','session','sender-key','sender-key-memory',
  'app-state-sync-key','app-state-sync-version','lid-mapping','device-list',
  'tctoken','identity-key','message-secret'])

const files=['actual.dpapi','anterior.dpapi','pendiente.dpapi','copia.dpapi']
const [current,previous,pending,copy]=files
const enabled='procesos.habilitados'
const confirmRemoval='RETIRAR SESIÓN FICTICIA'

export function createSessionLab() {
  return openLab()
}

// Solo para procesos de prueba secuenciales. El supervisor conserva el control de retirada.
export function resumeLabWorker(ticket) {
  if(!/^brote-lab-[a-zA-Z0-9]{6}$/.test(ticket?.name) || typeof ticket.name!=='string'
    || typeof ticket.id!=='string' || !ticket.id) throw Error('Referencia de laboratorio inválida')
  return openLab(ticket)
}

function openLab(ticket) {
  if(process.platform!=='win32') throw Error('DPAPI requiere Windows')
  const dir=ticket?join(tmpdir(),ticket.name):mkdtempSync(join(tmpdir(),'brote-lab-'))
  const path=name=>join(dir,name)
  const root=lstatSync(dir,{bigint:true})
  if(ticket && (!root.isDirectory() || String(root.ino)!==ticket.ino || String(root.dev)!==ticket.dev))
    throw Error('Directorio sustituido')
  const labId=ticket?.id ?? randomUUID()
  let status='pausada',generation=0,data
  function check() {
    if(status==='retirada') throw Error('Sesión retirada')
    const now=lstatSync(dir,{bigint:true})
    if(!now.isDirectory() || now.ino!==root.ino || now.dev!==root.dev) throw Error('Directorio sustituido')
    const names=readdirSync(dir)
    if(ticket && !names.includes(enabled)) throw Error('Acceso de proceso retirado')
    for(const name of names) {
      if(!files.includes(name) && name!==enabled) throw Error('Archivo desconocido')
      const info=lstatSync(path(name))
      if(!info.isFile() || info.nlink!==1) throw Error('Archivo inseguro')
    }
    return names
  }
  function read(name) {
    const bytes=dpapi(readFileSync(path(name)),false)
    try {
      // Las vistas binarias de deserialize pueden compartir la memoria que se limpia abajo.
      const value=structuredClone(deserialize(bytes))
      if(value.version!==1 || value.labId!==labId || !(value.keys instanceof Map) || !value.creds)
        throw Error('Formato o sesión inválida')
      return value
    } finally { bytes.fill(0) }
  }
  function publish(name,stage,bytes) {
    writeFileSync(path(stage),bytes,{flag:'wx',flush:true})
    renameSync(path(stage),path(name))
  }
  function save(next) {
    const names=check()
    if(names.includes(pending) || names.includes(copy)) throw Error('Recuperación pendiente')
    const plain=serialize(next)
    let encrypted
    try { encrypted=dpapi(plain,true) } finally { plain.fill(0) }
    if(names.includes(current)) read(current)
    writeFileSync(path(pending),encrypted,{flag:'wx',flush:true})
    if(names.includes(current)) publish(previous,copy,readFileSync(path(current)))
    renameSync(path(pending),path(current))
    data=next
  }
  function pause() {
    generation++
    data=undefined
    if(status==='activa') status='pausada'
  }
  function activate() {
    if(status!=='pausada') throw Error('Sesión no disponible')
    data=readAfterCheck(current)
    status='activa'
    const run=++generation
    function guard(type) {
      if(run!==generation || status!=='activa') throw Error('Sesión inactiva')
      if(type!==undefined && !types.has(type)) throw Error('Tipo desconocido')
    }
    function value(type,item) {
      // Copiar solo la vista pedida, no el búfer de la instantánea completa.
      const cloned=deserialize(serialize(item))
      return type==='app-state-sync-key' ? proto.Message.AppStateSyncKeyData.fromObject(cloned) : cloned
    }
    const keys={
      async get(type,ids) {
        guard(type)
        const group=data.keys.get(type)
        return Object.fromEntries(ids.filter(id=>group?.has(id)).map(id=>[id,value(type,group.get(id))]))
      },
      async set(batch) {
        guard()
        const next=structuredClone(data.keys)
        for(const [type,entries] of Object.entries(batch)) {
          guard(type)
          const group=next.get(type) || new Map()
          for(const [id,item] of Object.entries(entries)) {
            if(item===null) group.delete(id)
            else group.set(id,structuredClone(item))
          }
          next.set(type,group)
        }
        save({...data,keys:next})
      },
      async *list(type) {
        guard(type)
        for(const [id,item] of data.keys.get(type) || []) {
          guard(type)
          yield [id,value(type,item)]
        }
      },
      async *listIds(type) {
        guard(type)
        for(const id of data.keys.get(type)?.keys() || []) {
          guard(type)
          yield id
        }
      }
    }
    const creds=structuredClone(data.creds)
    return {state:{creds,keys},saveCreds:async()=>{
      guard()
      save({...data,creds:structuredClone(creds)})
    }}
  }
  function readAfterCheck(name) {
    if(!check().includes(name)) throw Error('Versión no disponible')
    return read(name)
  }
  function inventory() {
    const names=check()
    const snapshot=read(current)
    return {status,files:names.length,bytes:names.reduce((n,f)=>n+lstatSync(path(f)).size,0),
      counts:Object.fromEntries([...snapshot.keys].map(([type,group])=>[type,group.size]))}
  }
  function recover(source) {
    if(status!=='pausada' || !['actual','anterior'].includes(source)) throw Error('Recuperación no permitida')
    const name=source==='actual'?current:previous
    readAfterCheck(name)
    for(const stage of [pending,copy]) if(check().includes(stage)) unlinkSync(path(stage))
    if(name===previous) publish(current,pending,readFileSync(path(previous)))
  }
  function revoke() {
    if(status!=='pausada') throw Error('Primero pausa la sesión')
    if(check().includes(enabled)) unlinkSync(path(enabled))
    status='desvinculada'
  }
  function remove(confirmation) {
    if(status!=='desvinculada' || confirmation!==confirmRemoval) throw Error('Retirada no autorizada')
    for(const name of check()) unlinkSync(path(name))
    rmdirSync(dir)
    status='retirada'
  }
  function workerTicket() {
    if(status!=='pausada') throw Error('Primero pausa la sesión')
    if(!check().includes(enabled)) writeFileSync(path(enabled),'',{flag:'wx'})
    return {id:labId,name:basename(dir),ino:String(root.ino),dev:String(root.dev)}
  }
  if(ticket) return {activate,pause,recover,inventory}
  try { save({version:1,labId,creds:{fixture:true},keys:new Map()}) }
  catch(error) {
    for(const name of check()) unlinkSync(path(name))
    rmdirSync(dir)
    throw error
  }
  return {dir,get status(){return status},activate,pause,inventory,recover,revoke,remove,workerTicket}
}
