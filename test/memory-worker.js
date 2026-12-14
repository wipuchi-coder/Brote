// Cada proceso solo puede abrir una base de laboratorio bajo el directorio temporal.
import assert from 'node:assert/strict'
import {setTimeout as wait} from 'node:timers/promises'
import {openTypedLab} from '../lib/typed-lab.js'

const [mode,writer,minutes]=process.argv.slice(2)
assert.ok(['control','baileys','seed','verify'].includes(mode))
const open=mode==='control'?()=>openTypedLab({}):(await import('../lib/baileys-lab.js')).openBaileysLab
const lab=open(mode==='seed')
const {keys}=lab.state
const stamp=()=>performance.now()
const round=x=>Number(x.toFixed(2))
function memory() {
  const {rss,heapUsed,heapTotal,external,arrayBuffers}=process.memoryUsage()
  return Object.fromEntries(Object.entries({rss,heapUsed,heapTotal,external,arrayBuffers})
    .map(([k,v])=>[k,round(v/1048576)]))
}
const value=(key,n)=>Buffer.from(key+'-'+String(n).padStart(8,'0'))
const log=row=>console.log(JSON.stringify(row))
try {
  if(mode==='verify') {
    const totals=JSON.parse(writer)
    let count=0
    for await(const [key,bytes] of keys.list('session')) {
      const [who,index]=key.split(':')
      assert.ok(Object.hasOwn(totals,who) && Number(index)>=0 && Number(index)<16)
      assert.ok(bytes.equals(value(key,totals[who]-1)))
      count++
    }
    assert.equal(count,32)
    log({verified:count})
  } else if(mode!=='seed') {
    assert.ok(['a','b'].includes(writer) && ['0','10','30'].includes(minutes))
    const cycles=minutes==='0'?1:Number(minutes)/5
    const active=minutes==='0'?1800:240000
    const idle=minutes==='0'?200:60000
    const start=stamp()
    let total=0
    const report=(phase,cycle,extra={})=>log({mode,writer,phase,cycle,elapsed:round((stamp()-start)/1000),
      total,...memory(),peak:round(process.resourceUsage().maxRSS/1024),...extra})
    report('start',0,{utc:Date.now()})
    for(let cycle=1;cycle<=cycles;cycle++) {
      const begin=stamp()
      let sample=begin+30000
      const times=[]
      while(stamp()-begin<active) {
        const before=stamp()
        const batch={}
        for(let i=0;i<16;i++) {
          const key=writer+':'+i
          batch[key]=value(key,total)
        }
        const then=stamp()
        await keys.set({session:batch})
        times.push(stamp()-then)
        total++
        if(stamp()>=sample) {
          report('sample',cycle)
          sample=stamp()+30000
        }
        // Limitar la carga y evitar ráfagas para recuperar tiempo perdido.
        await wait(Math.max(1,40-(stamp()-before)))
      }
      times.sort((a,b)=>a-b)
      const percentile=p=>round(times[Math.ceil(p*times.length)-1])
      report('active',cycle,{batches:times.length,p50:percentile(.5),p95:percentile(.95),
        p99:percentile(.99),max:percentile(1)})
      await wait(idle)
      report('idle',cycle)
    }
    global.gc()
    await wait(100)
    report('gc',cycles)
  }
} finally {lab.close()}
