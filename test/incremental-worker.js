import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {DatabaseSync} from 'node:sqlite'
import {openIncrementalLab} from '../lib/incremental-lab.js'

const [phase,size]=process.argv.slice(2)
const count=Number(size)
assert.ok([30000,100000].includes(count))
assert.ok(['seed','update','interrupt','recover','tamper'].includes(phase))
const id=i=>'chat-ficticio:autor-ficticio:mensaje-'+i
const secret=(i,revision)=>createHash('sha256').update(id(i)+'/'+revision).digest()
const report={phase,count}
function timed(name,fn) {
  const start=performance.now()
  const result=fn()
  report[name]=Number((performance.now()-start).toFixed(3))
  return result
}
const store=timed('openMs',()=>openIncrementalLab(phase==='seed'))
function verify(revision) {
  let n=0
  for(const [name,bytes] of store.list()) {
    assert.ok(name===id(n) && secret(n,n===0?revision:0).equals(bytes),'Registro inesperado')
    n++
  }
  assert.equal(n,count)
  report.verified=n
}
function* batch(length,revision) {
  for(let i=0;i<length;i++) yield [id(i),secret(i,revision)]
}
try {
  if(phase==='seed') {
    timed('batchMs',()=>store.write(batch(count,0)))
  } else if(phase==='update') {
    timed('verifyMs',()=>verify(0))
    for(let r=1;r<=3;r++) timed('single'+r+'Ms',()=>store.write(batch(1,r)))
    assert.throws(()=>store.write([[id(0),secret(0,4)],['mal',new Uint8Array(1)]]),/inválida/)
    assert.ok(store.get(id(0)).equals(secret(0,3)))
  } else if(phase==='interrupt') {
    function* interrupted() {
      yield* batch(10000,4)
      process.exit(73)
    }
    store.write(interrupted())
    throw Error('Se esperaba una interrupción')
  } else if(phase==='recover') {
    timed('verifyMs',()=>verify(3))
    const db=new DatabaseSync('ficticia.sqlite')
    try {
      assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check,'ok')
      assert.equal(db.prepare('SELECT COUNT(*) AS n FROM records').get().n,count)
      db.exec('UPDATE records SET tag=zeroblob(16) WHERE rowid=1')
    } finally { db.close() }
  } else {
    assert.throws(()=>store.get(id(0)),/alterado/)
    assert.ok(store.get(id(1)).equals(secret(1,0)))
  }
} finally { store.close() }
report.peakNodeMiB=Number((process.resourceUsage().maxRSS/1024).toFixed(1))
console.log(JSON.stringify(report))
