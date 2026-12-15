import test from 'node:test'
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {randomBytes} from 'node:crypto'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {mkdtempSync,mkdirSync,rmSync,copyFileSync,readFileSync,writeFileSync} from 'node:fs'
import {restore} from '../lib/archive-lab.js'

const worker=fileURLToPath(new URL('./archive-worker.js',import.meta.url))
const id=()=>randomBytes(16).toString('hex')
function sandbox(t) {
  const root=mkdtempSync(join(tmpdir(),'brote-241-'))
  t.after(()=>rmSync(root,{recursive:true,force:true}))
  for(const name of ['copies','vault']) mkdirSync(join(root,name))
  function run(mode,key,n=0,cut='') {
    const child=spawnSync(process.execPath,[worker,mode,key,String(n),cut],
      {cwd:root,encoding:'utf8',timeout:90000,windowsHide:true})
    assert.equal(child.status,cut?73:0,child.stderr)
    if(!cut) return JSON.parse(child.stdout)
  }
  return {root,run}
}
const windows={skip:process.platform!=='win32'}
for(const n of [1000,10000,30000]) test('recuperación entre procesos con '+n+' enlaces',windows,t=>{
  const {run}=sandbox(t)
  const key=id()
  const a=run('write',key,n),b=run('read',key)
  assert.equal(a.count,n)
  assert.equal(b.count,n)
  assert.equal(b.hash,a.hash)
  t.diagnostic(JSON.stringify({n,bytes:a.bytes,writeMs:a.ms,readMs:b.ms,
    writeMiB:a.peakMiB,readMiB:b.peakMiB}))
})

test('cortes y recibos sustituidos conservan la generación anterior',windows,t=>{
  const {root,run}=sandbox(t)
  const first=id(),other=id()
  const expected=run('write',first,1000)
  const original=restore(root,first)
  t.after(()=>original.db.close())
  original.set('goal',8)
  for(const cut of ['partial','beforeCommit']) {
    const next=id()
    run('write',next,1000,cut)
    assert.throws(()=>restore(root,next),{code:'ENOENT'})
    assert.equal(run('read',first).hash,expected.hash)
  }
  run('write',other,1000)
  const receipt=key=>join(root,'vault',key+'.dpapi')
  const corrupted=readFileSync(receipt(other))
  corrupted[Math.floor(corrupted.length/2)]^=1
  writeFileSync(receipt(other),corrupted)
  assert.throws(()=>restore(root,other),/DPAPI/)
  copyFileSync(receipt(first),receipt(other))
  assert.throws(()=>restore(root,other),/ajeno/)
  assert.equal(original.get('goal'),8)
  assert.equal(original.db.prepare('SELECT count(*) AS n FROM reels').get().n,1000)
  assert.equal(run('read',first).hash,expected.hash)
})
