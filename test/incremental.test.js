import test from 'node:test'
import assert from 'node:assert/strict'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {mkdtempSync,readdirSync,readFileSync,lstatSync,unlinkSync,rmdirSync,existsSync} from 'node:fs'
import {openIncrementalLab} from '../lib/incremental-lab.js'

const exec=promisify(execFile)
const worker=fileURLToPath(new URL('./incremental-worker.js',import.meta.url))
for(const count of [30000,100000]) {
  test('SQLite incremental con DPAPI y '+count+' registros ficticios',{skip:process.platform!=='win32'},async t=>{
    assert.throws(()=>openIncrementalLab(),/temporal/)
    const cwd=mkdtempSync(join(tmpdir(),'brote-inc-'))
    const original=lstatSync(cwd,{bigint:true})
    function files() {
      const dir=lstatSync(cwd,{bigint:true})
      assert.ok(dir.isDirectory() && dir.ino===original.ino && dir.dev===original.dev)
      return readdirSync(cwd).map(name=>{
        assert.ok(['ficticia.sqlite','ficticia.sqlite-journal'].includes(name))
        const path=join(cwd,name)
        const stat=lstatSync(path)
        assert.ok(stat.isFile() && stat.nlink===1)
        return path
      })
    }
    t.after(()=>{
      for(const file of files()) unlinkSync(file)
      rmdirSync(cwd)
      assert.equal(existsSync(cwd),false)
    })
    for(const phase of ['seed','update','interrupt','recover','tamper']) {
      const task=exec(process.execPath,[worker,phase,String(count)],{cwd,windowsHide:true,timeout:120000})
      let metrics={phase,count}
      if(phase==='interrupt') {
        await assert.rejects(task,{code:73})
        assert.ok(existsSync(join(cwd,'ficticia.sqlite-journal')))
      } else {
        metrics=JSON.parse((await task).stdout)
        assert.equal(metrics.count,count)
      }
      const paths=files()
      metrics.bytes=paths.reduce((sum,path)=>sum+lstatSync(path).size,0)
      for(const path of paths) assert.equal(readFileSync(path).includes('chat-ficticio:'),false)
      t.diagnostic(JSON.stringify(metrics))
    }
  })
}
