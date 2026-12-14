import test from 'node:test'
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'
import {existsSync,statSync,readdirSync,writeFileSync} from 'node:fs'
import {createSessionLab,resumeLabWorker} from '../lib/session-lab.js'

test('DPAPI conserva 30.000 registros entre procesos y recupera una generación válida',
  {skip:process.platform!=='win32'},t=>{
  const lab=createSessionLab()
  t.after(()=>{
    lab.pause()
    if(lab.status==='pausada') lab.revoke()
    lab.remove('RETIRAR SESIÓN FICTICIA')
    assert.equal(existsSync(lab.dir),false)
  })
  const ticket=lab.workerTicket()
  assert.throws(()=>resumeLabWorker({...ticket,name:'../fuera'}),/inválida/)
  assert.throws(()=>resumeLabWorker({...ticket,ino:'-1'}),/sustituido/)
  const worker=fileURLToPath(new URL('./session-load-worker.js',import.meta.url))
  const file=name=>join(lab.dir,name+'.dpapi')
  function run(step) {
    const result=spawnSync(process.execPath,[worker],{input:JSON.stringify({step,ticket}),
      encoding:'utf8',windowsHide:true,timeout:90000})
    assert.ifError(result.error)
    assert.equal(result.status,step==='interrupt'?73:0,step+' '+result.stderr)
    const report=step==='interrupt'?{step}:JSON.parse(result.stdout)
    report.bytes=readdirSync(lab.dir).reduce((n,f)=>n+statSync(join(lab.dir,f)).size,0)
    report.currentBytes=statSync(file('actual')).size
    t.diagnostic(JSON.stringify(report))
  }
  run('seed')
  run('update')
  run('interrupt')
  assert.ok(existsSync(file('pendiente')) && existsSync(file('copia')))
  run('restart')
  assert.deepEqual(readdirSync(lab.dir).sort(),['actual.dpapi','anterior.dpapi','procesos.habilitados'])
  writeFileSync(file('actual'),'corrupción sintética')
  run('recover')
  run('final')
  lab.revoke()
  assert.throws(()=>resumeLabWorker(ticket).activate(),/retirado/)
})
