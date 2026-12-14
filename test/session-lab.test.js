import test from 'node:test'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import fs from 'node:fs'
import {syncBuiltinESMExports} from 'node:module'
import {existsSync,readFileSync,readdirSync,writeFileSync,unlinkSync,linkSync} from 'node:fs'
import {createSessionLab} from '../lib/session-lab.js'
import {Connector} from '../lib/whatsapp.js'
import {EventEmitter} from 'node:events'

const windows={skip:process.platform!=='win32'}
const confirmation='RETIRAR SESIÓN FICTICIA'
function fixture(t) {
  const lab=createSessionLab()
  t.after(()=>{
    if(lab.status==='retirada') return
    lab.pause()
    if(lab.status==='pausada') lab.revoke()
    lab.remove(confirmation)
  })
  return lab
}
test('conector con socket simulado guarda cambios en DPAPI y respeta la pausa',windows,async t=>{
  const lab=fixture(t)
  const ev=new EventEmitter()
  let config,saved
  const connector=new Connector({get:()=>1},lab.dir,{
    auth:async()=>{
      const adapter=lab.activate()
      return {state:adapter.state,saveCreds:()=>saved=adapter.saveCreds()}
    },
    connect:options=>{
      config=options
      return {ev,end:async()=>lab.pause()}
    }
  })
  await connector.start()
  config.auth.creds.revision=3
  ev.emit('creds.update')
  await saved
  connector.stop()
  assert.equal(lab.status,'pausada')
  config.auth.creds.revision=4
  ev.emit('creds.update')
  assert.equal(lab.activate().state.creds.revision,3)
})
test('DPAPI protege credenciales y claves ficticias, inventario sin identificadores',windows,async t=>{
  const lab=fixture(t)
  const marker='MARCADOR-SINTETICO-SIN-VALOR'
  const {state,saveCreds}=lab.activate()
  state.creds.label=marker
  await saveCreds()
  await state.keys.set({session:{[marker]:new Uint8Array([5,8])},
    'message-secret':{demo:{secret:new Uint8Array(32)}},
    'app-state-sync-key':{demo:{keyData:new Uint8Array([4])}}})
  const report=lab.inventory()
  assert.equal(report.files,2)
  assert.equal(report.counts.session,1)
  assert.ok(report.bytes>0)
  assert.ok(!JSON.stringify(report).includes(marker))
  for(const name of readdirSync(lab.dir)) {
    assert.ok(name.endsWith('.dpapi'))
    assert.ok(!readFileSync(join(lab.dir,name)).includes(Buffer.from(marker)))
  }
  lab.pause()
  const reopened=lab.activate().state
  await assert.rejects(saveCreds(),/inactiva/)
  await assert.rejects(state.keys.get('session',[marker]),/inactiva/)
  assert.equal(reopened.creds.label,marker)
  assert.deepEqual([...(await reopened.keys.get('session',[marker]))[marker]],[5,8])
  assert.deepEqual(await Array.fromAsync(reopened.keys.listIds('session')),[marker])
  assert.equal((await Array.fromAsync(reopened.keys.list('app-state-sync-key')))[0][1].keyData[0],4)
  await reopened.keys.set({session:{[marker]:null}})
  assert.equal(lab.inventory().counts.session,0)
})
test('interrupción, fallo de escritura y recuperación explícita de copia cifrada',windows,async t=>{
  const lab=fixture(t)
  const {state,saveCreds}=lab.activate()
  state.creds.revision=1
  await saveCreds()
  state.creds.revision=2
  await saveCreds()
  const current=join(lab.dir,'actual.dpapi')
  const before=readFileSync(current)
  const original=fs.writeFileSync
  const failure=t.mock.method(fs,'writeFileSync',(file,...args)=>{
    if(file===join(lab.dir,'pendiente.dpapi')) throw Error('Disco lleno simulado')
    return original(file,...args)
  })
  syncBuiltinESMExports()
  try {
    await assert.rejects(state.keys.set({session:{demo:new Uint8Array(1)}}),/Disco lleno/)
    assert.deepEqual(readFileSync(current),before)
  } finally {
    failure.mock.restore()
    syncBuiltinESMExports()
  }
  writeFileSync(join(lab.dir,'pendiente.dpapi'),'incompleto')
  await assert.rejects(state.keys.set({session:{demo:new Uint8Array(1)}}),/Recuperación pendiente/)
  assert.deepEqual(readFileSync(current),before)
  assert.deepEqual(await state.keys.get('session',['demo']),{})
  lab.pause()
  lab.recover('actual')
  assert.equal(lab.activate().state.creds.revision,2)
  lab.pause()
  writeFileSync(current,'corrupto')
  assert.throws(()=>lab.activate(),/DPAPI/)
  assert.equal(lab.status,'pausada')
  lab.recover('anterior')
  assert.equal(lab.activate().state.creds.revision,1)
})
test('rechaza intercambio entre sesiones de la misma cuenta de Windows',windows,t=>{
  const a=fixture(t), b=fixture(t)
  writeFileSync(join(a.dir,'actual.dpapi'),readFileSync(join(b.dir,'actual.dpapi')))
  assert.throws(()=>a.activate(),/sesión inválida/)
})
test('retirada completa exige pausa, desvinculación simulada, carpeta segura y confirmación',windows,t=>{
  const lab=fixture(t)
  lab.activate()
  assert.throws(()=>lab.revoke())
  assert.throws(()=>lab.remove(confirmation))
  lab.pause()
  lab.revoke()
  assert.throws(()=>lab.activate())
  assert.throws(()=>lab.remove(''))
  const foreign=join(lab.dir,'biblioteca-ficticia.sqlite')
  writeFileSync(foreign,'simulado')
  try { assert.throws(()=>lab.remove(confirmation),/desconocido/) }
  finally { unlinkSync(foreign) }
  const extra=join(lab.dir,'copia.dpapi')
  linkSync(join(lab.dir,'actual.dpapi'),extra)
  try { assert.throws(()=>lab.remove(confirmation),/inseguro/) }
  finally { unlinkSync(extra) }
  lab.remove(confirmation)
  assert.equal(existsSync(lab.dir),false)
  assert.equal(lab.status,'retirada')
})
