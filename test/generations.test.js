import test from 'node:test'
import assert from 'node:assert/strict'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {randomBytes} from 'node:crypto'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {mkdtempSync,rmSync,readdirSync,appendFileSync,existsSync} from 'node:fs'
import {Library} from '../lib/store.js'
import {saveNext,recoverLatest,quarantine} from '../lib/generations-lab.js'
import {restore} from '../lib/archive-lab.js'

const windows={skip:process.platform!=='win32'}
const worker=fileURLToPath(new URL('./generation-worker.js',import.meta.url))
function setup(t) {
  const root=mkdtempSync(join(tmpdir(),'brote-242-'))
  t.after(()=>rmSync(root,{recursive:true,force:true}))
  async function run(mode,value=0) {
    const {stdout}=await promisify(execFile)(process.execPath,[worker,mode,String(value)],
      {cwd:root,timeout:60000,windowsHide:true})
    return JSON.parse(stdout)
  }
  return {root,run}
}

test('reinicio sin identificador, retorno a la copia válida y retención reversible',windows,async t=>{
  const {root,run}=setup(t)
  const ids=[]
  let ticks=0
  const timer=setInterval(()=>ticks++,25)
  try { ids.push((await run('write',1)).id) } finally { clearInterval(timer) }
  assert.ok(ticks>1)
  t.diagnostic('Pulsos del supervisor durante la escritura: '+ticks)
  for(let n=2;n<=5;n++) ids.push((await run('write',n)).id)
  assert.deepEqual(await run('read'),{goal:5,skipped:0})
  appendFileSync(join(root,ids[4],'copies',ids[4],'library.dpapi'),'x')
  assert.deepEqual(await run('read'),{goal:4,skipped:1})
  assert.deepEqual(quarantine(root),{moved:1,unreadable:1,kept:3})
  assert.deepEqual(readdirSync(join(root,'quarantine')),[ids[0]])
  const old=restore(join(root,'quarantine',ids[0]),ids[0])
  try { assert.equal(old.get('goal'),1) } finally { old.db.close() }
  assert.deepEqual(await run('read'),{goal:4,skipped:1})
})

test('espacio agotado en dos etapas y limpieza de incompletas',windows,async t=>{
  const {root,run}=setup(t)
  const lib=new Library()
  t.after(()=>lib.db.close())
  await run('write',3)
  for(const stage of ['partial','beforeCommit']) {
    assert.throws(()=>saveNext(root,lib,step=>{
      if(step===stage) throw Object.assign(Error('Sin espacio simulado'),{code:'ENOSPC'})
    }),{code:'ENOSPC'})
  }
  assert.deepEqual(await run('read'),{goal:3,skipped:2})
  assert.deepEqual(quarantine(root),{moved:2,unreadable:0,kept:1})
  assert.deepEqual(await run('read'),{goal:3,skipped:0})
})

test('sin copia válida se conserva el directorio y se informa del fallo',windows,async t=>{
  const {root,run}=setup(t)
  const {id}=await run('write',1)
  appendFileSync(join(root,id,'copies',id,'library.dpapi'),'x')
  assert.throws(()=>recoverLatest(root),/verificable/)
  assert.throws(()=>quarantine(root),/válida/)
  assert.ok(existsSync(join(root,id)))
})

test('datos poco compresibles a ambos lados del límite',windows,t=>{
  const {root}=setup(t)
  const lib=new Library()
  t.after(()=>lib.db.close())
  const noise=randomBytes(3500000).toString('base64')
  lib.set('noise',noise)
  saveNext(root,lib)
  lib.set('noise',randomBytes(4600000).toString('base64'))
  assert.throws(()=>saveNext(root,lib),/incompatible/)
  const {lib:copy,skipped}=recoverLatest(root)
  t.after(()=>copy.db.close())
  assert.equal(skipped,1)
  assert.ok(copy.get('noise')===noise)
})
