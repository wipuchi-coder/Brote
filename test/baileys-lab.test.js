import test from 'node:test'
import assert from 'node:assert/strict'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import {mkdtempSync,readFileSync,writeFileSync,lstatSync,readdirSync,rmdirSync,unlinkSync,existsSync} from 'node:fs'

const exec=promisify(execFile)
const worker=fileURLToPath(new URL('./baileys-worker.js',import.meta.url))
const windows={skip:process.platform!=='win32'}
const digest=bytes=>createHash('sha256').update(bytes).digest('hex')
function fixture(t) {
  const cwd=mkdtempSync(join(tmpdir(),'brote-inc-'))
  const path=join(cwd,'ficticia.sqlite')
  const root=lstatSync(cwd,{bigint:true})
  function guard() {
    const now=lstatSync(cwd,{bigint:true})
    assert.ok(now.isDirectory() && now.ino===root.ino && now.dev===root.dev)
    return readdirSync(cwd).map(name=>{
      assert.ok(['ficticia.sqlite','ficticia.sqlite-journal','ficticia.sqlite.restore'].includes(name))
      const file=join(cwd,name)
      const info=lstatSync(file)
      assert.ok(info.isFile() && info.nlink===1)
      return file
    })
  }
  t.after(()=>{
    for(const file of guard()) unlinkSync(file)
    rmdirSync(cwd)
    assert.equal(existsSync(cwd),false)
  })
  return {
    read(){guard();return readFileSync(path)},
    replace(bytes){guard();writeFileSync(path,bytes)},
    async run(step,who='',input) {
      const task=exec(process.execPath,[worker,step,who],{cwd,windowsHide:true,timeout:180000})
      task.child.stdin.end(input?JSON.stringify(input):'')
      return JSON.parse((await task).stdout)
    }
  }
}

test('Baileys conserva 11 familias, separa sesiones y revierte transacciones',windows,async t=>{
  const a=fixture(t),b=fixture(t)
  const first=await a.run('seed','A')
  const second=await b.run('seed','B')
  assert.notEqual(first.identity,second.identity)
  await a.run('transactions')
  const result=await a.run('verify','A')
  assert.equal(result.types,11)
  assert.equal(result.identity,first.identity)
  const untouched=await b.run('verify','B')
  assert.equal(untouched.identity,second.identity)
  assert.equal(untouched.credsDigest,second.credsDigest)
  assert.ok(!a.read().includes('cuenta-ficticia'))
  b.replace(a.read())
  await b.run('foreign')
})

test('rechaza versiones antiguas y restaura solo la copia cifrada acreditada',windows,async t=>{
  const a=fixture(t)
  const original=await a.run('seed','C')
  const old=a.read()
  await a.run('transactions')
  const latest=a.read()
  const expected=digest(latest)
  assert.notEqual(digest(old),expected)
  a.replace(old)
  await a.run('stale','',{expected})
  a.replace(Buffer.from('corrupción ficticia'))
  await a.run('reject','',{expected,backup:old.toString('base64')})
  await a.run('restore','',{expected,backup:latest.toString('base64')})
  assert.equal(digest(a.read()),expected)
  assert.equal((await a.run('verify','C')).identity,original.identity)
})

test('un bloqueo al iniciar cede el turno y conserva el lote pendiente',windows,async t=>{
  const a=fixture(t)
  await a.run('seed','E')
  await a.run('busy')
  await a.run('verify','E')
})

test('dos procesos escriben lotes simultáneos sostenidos',windows,async t=>{
  const a=fixture(t)
  await a.run('seed','D')
  const results=await Promise.allSettled(['uno','dos'].map(name=>a.run('load',name)))
  for(const result of results) if(result.status==='rejected') throw result.reason
  const [one,two]=results.map(result=>result.value)
  const overlap=Math.min(one.end,two.end)-Math.max(one.start,two.start)
  assert.ok(overlap>=(process.env.BROTE_LAB_LONG==='1'?110000:20000))
  await a.run('writers','',{uno:one.rounds,dos:two.rounds})
  await a.run('verify','D')
  for(const r of [one,two]) {
    const {rounds,initialMiB,finalMiB,peakMiB,p95Ms}=r
    t.diagnostic(JSON.stringify({rounds,initialMiB,finalMiB,peakMiB,p95Ms,overlap}))
  }
})
