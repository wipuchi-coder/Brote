import test from 'node:test'
import assert from 'node:assert/strict'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {createInterface} from 'node:readline'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {mkdtempSync,readdirSync,lstatSync,unlinkSync,rmdirSync,existsSync} from 'node:fs'

const worker=fileURLToPath(new URL('./memory-worker.js',import.meta.url))
const exec=promisify(execFile)
const minutes=process.env.BROTE_MEMORY_MINUTES||'0'

async function together(tasks) {
  const results=await Promise.allSettled(tasks)
  for(const result of results) if(result.status==='rejected') throw result.reason
  return results.map(r=>r.value)
}

test('memoria con y sin Baileys, ciclos de carga y reposo',{skip:process.platform!=='win32'},async t=>{
  assert.ok(['0','10','30'].includes(minutes))
  const cycles=Number(minutes)/5||1
  async function compare(mode) {
    const cwd=mkdtempSync(join(tmpdir(),'brote-inc-'))
    const original=lstatSync(cwd,{bigint:true})
    t.after(()=>{
      const now=lstatSync(cwd,{bigint:true})
      assert.ok(now.isDirectory() && now.ino===original.ino && now.dev===original.dev)
      const files=readdirSync(cwd).map(name=>{
        assert.ok(['ficticia.sqlite','ficticia.sqlite-journal'].includes(name))
        const path=join(cwd,name)
        const stat=lstatSync(path)
        assert.ok(stat.isFile() && stat.nlink===1)
        return path
      })
      for(const path of files) unlinkSync(path)
      rmdirSync(cwd)
      assert.ok(!existsSync(cwd))
    })
    async function run(step,arg='') {
      const task=exec(process.execPath,['--expose-gc',worker,step,arg,minutes],
        {cwd,windowsHide:true,timeout:Number(minutes)*60000+120000})
      if(minutes!=='0') {
        const lines=createInterface({input:task.child.stdout})
        lines.on('line',line=>{
          if(line.includes('"phase":"idle"')) console.log('Reposo',line)
        })
      }
      const {stdout}=await task
      return stdout.trim().split(/\r?\n/).filter(Boolean).map(line=>JSON.parse(line))
    }
    await run('seed')
    const results=await together(['a','b'].map(writer=>run(mode,writer)))
    const totals={}
    for(const rows of results) {
      assert.equal(rows[0].phase,'start')
      assert.equal(rows.at(-1).phase,'gc')
      assert.equal(rows.filter(row=>row.phase==='idle').length,cycles)
      const active=rows.filter(row=>row.phase==='active')
      assert.equal(active.length,cycles)
      assert.ok(active.every(row=>row.batches>0 && row.p50<=row.p95 && row.p95<=row.p99))
      assert.ok(rows.every(row=>row.rss>0 && row.heapUsed<=row.heapTotal))
      assert.ok(rows.at(-1).elapsed>=Number(minutes)*60)
      totals[rows[0].writer]=rows.at(-1).total
      for(const row of rows) t.diagnostic(JSON.stringify(row))
    }
    assert.equal((await run('verify',JSON.stringify(totals)))[0].verified,32)
    return results.map(rows=>rows[0].utc)
  }
  const starts=(await together(['control','baileys'].map(compare))).flat()
  if(minutes!=='0') assert.ok(Math.max(...starts)-Math.min(...starts)<15000)
})
