import assert from 'node:assert/strict'
import {isDeepStrictEqual} from 'node:util'
import {serialize} from 'node:v8'
import {DatabaseSync} from 'node:sqlite'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {setTimeout as delay} from 'node:timers/promises'
import {proto,addTransactionCapability,DEFAULT_CONNECTION_CONFIG} from '@whiskeysockets/baileys'
import {openBaileysLab,verifyColdLab} from '../lib/baileys-lab.js'

const [step,who]=process.argv.slice(2)
const digest=bytes=>createHash('sha256').update(bytes).digest('hex')
const bytes=n=>new Uint8Array(32).fill(n)
const example={
  'pre-key':{public:bytes(1),private:bytes(2)},
  session:bytes(3),'sender-key':bytes(4),'sender-key-memory':{'demo@lid':true},
  'app-state-sync-key':proto.Message.AppStateSyncKeyData.fromObject({keyData:bytes(5),timestamp:123456,fingerprint:{rawId:7}}),
  'app-state-sync-version':{version:4,hash:Buffer.alloc(128,6),indexValueMap:{demo:{valueMac:bytes(7)}}},
  'lid-mapping':'cuenta-ficticia','device-list':['1','2'],
  tctoken:{token:Buffer.alloc(16,8),timestamp:'100',senderTimestamp:101},
  'identity-key':bytes(9),'message-secret':{secret:bytes(10),timestampS:123,expiresAtS:456}
}
const id='ficticio:/ñ'
const report={step}
if(step==='stale') {
  const {expected}=JSON.parse(readFileSync(0,'utf8'))
  assert.throws(()=>openBaileysLab(false,expected),/no acreditada/)
} else if(step==='restore' || step==='reject') {
  const input=JSON.parse(readFileSync(0,'utf8'))
  const restore=()=>verifyColdLab(input.expected,input.backup?Buffer.from(input.backup,'base64'):undefined)
  if(step==='reject') assert.throws(restore,/no acreditada/)
  else restore()
} else if(step==='foreign') {
  assert.throws(()=>openBaileysLab(),/Laboratorio distinto/)
} else {
  const lab=openBaileysLab(step==='seed')
  const {keys,creds}=lab.state
  try {
    if(step==='seed') {
      creds.platform=who
      creds.routingInfo=Buffer.from([3,2,1])
      await lab.saveCreds()
      await keys.set(Object.fromEntries(Object.entries(example).map(([type,value])=>[type,{[id]:value}])))
      await assert.rejects(keys.set({session:{invalid:bytes(11)},unknown:{}}),/desconocido/)
      assert.equal((await keys.get('session',['invalid'])).invalid,undefined)
      await keys.set({session:{temporary:bytes(1)}})
      await keys.set({session:{temporary:null}})
      assert.equal((await keys.get('session',['temporary'])).temporary,undefined)
    } else if(step==='verify') {
      assert.ok(creds.platform===who && Buffer.isBuffer(creds.routingInfo) && creds.routingInfo.equals(Buffer.from([3,2,1])))
      assert.ok(creds.noiseKey.private.length===32 && creds.signedIdentityKey.public.length===32)
      for(const [type,value] of Object.entries(example)) {
        const saved=(await keys.get(type,[id]))[id]
        assert.ok(isDeepStrictEqual(saved,value),'Cambio de tipo o contenido en '+type)
        assert.ok((await Array.fromAsync(keys.listIds(type))).includes(id))
      }
      report.types=Object.keys(example).length
    } else if(step==='busy') {
      const blocker=new DatabaseSync('ficticia.sqlite')
      blocker.exec('BEGIN IMMEDIATE')
      let released=false
      const timer=setTimeout(()=>{
        blocker.exec('ROLLBACK')
        released=true
      },10)
      try {
        // El primer BEGIN síncrono agota su espera. El temporizador se ejecuta
        // cuando el reintento cede el control al bucle de eventos.
        await keys.set({session:{blocked:bytes(17)}})
        assert.ok(released)
        assert.ok(isDeepStrictEqual((await keys.get('session',['blocked'])).blocked,bytes(17)))
      } finally {
        clearTimeout(timer)
        blocker.close()
      }
    } else if(step==='transactions') {
      const stale=openBaileysLab()
      try {
        creds.accountSyncCounter++
        await lab.saveCreds()
        await assert.rejects(stale.saveCreds(),/desactualizadas/)
      } finally { stale.close() }
      const tx=addTransactionCapability(keys,DEFAULT_CONNECTION_CONFIG.logger.child({},{level:'silent'}),
        {maxCommitRetries:1,delayBetweenTriesMs:1})
      const scope={records:[{type:'lid-mapping',id:'counter'}]}
      const increment=()=>tx.transactWith(scope,async()=>{
        const row=await tx.get('lid-mapping',['counter'])
        await delay(2)
        await tx.set({'lid-mapping':{counter:String(Number(row.counter||0)+1)}})
      })
      await Promise.all(Array.from({length:16},increment))
      await assert.rejects(tx.transactWith(scope,async()=>{
        await tx.set({'lid-mapping':{counter:'99'}})
        throw Error('Cancelar')
      }),/Cancelar/)
      assert.equal((await keys.get('lid-mapping',['counter'])).counter,'16')
    } else if(step==='load') {
      const start=Date.now()
      const latency=[]
      let round=0
      const rss=()=>Math.round(process.memoryUsage().rss/1048576)
      report.start=start
      report.initialMiB=rss()
      do {
        const batch={}
        for(let i=0;i<16;i++) batch[who+'-'+i]=Buffer.from(who+'-'+i+'-'+round)
        const begin=performance.now()
        await keys.set({session:batch})
        latency.push(performance.now()-begin)
        round++
        if(round%10===0) await delay(10)
      } while(Date.now()-start<(process.env.BROTE_LAB_LONG==='1'?120000:30000))
      report.end=Date.now()
      report.rounds=round
      report.finalMiB=rss()
      report.peakMiB=Math.round(process.resourceUsage().maxRSS/1024)
      latency.sort((a,b)=>a-b)
      report.p95Ms=Number(latency[Math.floor(latency.length*0.95)].toFixed(2))
    } else if(step==='writers') {
      const rounds=JSON.parse(readFileSync(0,'utf8'))
      for(const [writer,n] of Object.entries(rounds)) {
        for(let i=0;i<16;i++) {
          const key=writer+'-'+i
          const row=(await keys.get('session',[key]))[key]
          assert.ok(row.equals(Buffer.from(key+'-'+(n-1))))
        }
      }
    } else throw Error('Paso desconocido')
    report.identity=digest(creds.signedIdentityKey.public)
    if(step==='seed' || step==='verify') report.credsDigest=digest(serialize(creds))
  } finally {lab.close()}
}
console.log(JSON.stringify(report))
