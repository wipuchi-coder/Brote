// Laboratorio sin socket. Solo acepta la base ficticia del directorio temporal de prueba.
import {initAuthCreds,proto} from '@whiskeysockets/baileys'
import {serialize,deserialize} from 'node:v8'
import {createHash} from 'node:crypto'
import {setTimeout as delay} from 'node:timers/promises'
import {readFileSync,existsSync,writeFileSync,renameSync,unlinkSync} from 'node:fs'
import {BusyBeforeWrite,labPath,openIncrementalLab} from './incremental-lab.js'

const types=new Set(['pre-key','session','sender-key','sender-key-memory','app-state-sync-key',
  'app-state-sync-version','lid-mapping','device-list','tctoken','identity-key','message-secret'])
const syncType='app-state-sync-key'
const syncKey=proto.Message.AppStateSyncKeyData
const hash=bytes=>createHash('sha256').update(bytes).digest('hex')
// Solo se reintenta BEGIN ocupado. Nunca se reproduce un lote consumido o confirmado.
async function commit(store,entries) {
  for(let attempt=0;;attempt++) {
    try { store.write(entries); return }
    catch(error) {
      if(!(error instanceof BusyBeforeWrite) || attempt>=3) throw error
      await delay(20*2**attempt+Math.floor(Math.random()*20))
    }
  }
}
function check(type) {
  if(!types.has(type)) throw Error('Tipo desconocido')
}
function ref(type,id) {
  if(typeof id!=='string' || !id) throw Error('Identificador inválido')
  return JSON.stringify([type,id])
}
function unpack(type,bytes) {
  const value=deserialize(bytes)
  return type===syncType?syncKey.fromObject(value):value
}

// Requiere acceso exclusivo del supervisor, sin procesos escritores ni diario pendiente.
export function verifyColdLab(expected,recovery) {
  const path=labPath()
  if(existsSync(path+'-journal')) throw Error('Diario pendiente')
  if(hash(readFileSync(path))===expected) return
  if(!recovery || hash(recovery)!==expected) throw Error('Versión no acreditada')
  const stage=path+'.restore'
  let owned=false
  try {
    writeFileSync(stage,recovery,{flag:'wx',flush:true})
    owned=true
    if(hash(readFileSync(stage))!==expected) throw Error('Copia inválida')
    renameSync(stage,path)
  } finally { if(owned && existsSync(stage)) unlinkSync(stage) }
}

export function openBaileysLab(create=false,expected) {
  if(expected!==undefined) {
    if(create) throw Error('Una base nueva no admite una huella previa')
    verifyColdLab(expected)
  }
  const store=openIncrementalLab(create,true)
  try {
    if(create) store.write([['credentials',serialize(initAuthCreds())]])
    const initial=store.get('credentials')
    if(!initial) throw Error('Faltan credenciales ficticias')
    const creds=deserialize(initial)
    let version=hash(initial)
    const keys={
      async get(type,ids) {
        check(type)
        const result={}
        for(const id of ids) {
          const bytes=store.get(ref(type,id))
          if(bytes) Object.defineProperty(result,id,{value:unpack(type,bytes),enumerable:true,
            writable:true,configurable:true})
        }
        return result
      },
      async set(batch) {
        function* entries() {
          for(const [type,values] of Object.entries(batch)) {
            check(type)
            for(const [id,value] of Object.entries(values)) {
              if(value===undefined) throw Error('Valor inválido')
              yield [ref(type,id),value===null?null:serialize(value)]
            }
          }
        }
        await commit(store,entries())
      },
      async *list(type) {
        check(type)
        for(const [name,bytes] of store.list()) {
          if(name==='credentials') continue
          const [kind,id]=JSON.parse(name)
          if(kind===type) yield [id,unpack(type,bytes)]
        }
      },
      async *listIds(type) {
        for await(const [id] of keys.list(type)) yield id
      }
    }
    async function saveCreds() {
      const next=serialize(creds)
      const expectedVersion=version
      // El generador se consume dentro de BEGIN IMMEDIATE.
      function* changes() {
        if(hash(store.get('credentials'))!==expectedVersion) throw Error('Credenciales desactualizadas')
        yield ['credentials',next]
      }
      await commit(store,changes())
      version=hash(next)
    }
    return {state:{creds,keys},saveCreds,close:store.close}
  } catch(error) { store.close(); throw error }
}
