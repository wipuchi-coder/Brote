import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {createInterface} from 'node:readline'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'

const child=spawn(process.execPath,['start.mjs'],{
  env:{SystemRoot:process.env.SystemRoot,LOCALAPPDATA:resolve('../../sandbox-local')},
  stdio:['pipe','pipe','ignore'],timeout:30000
})
const closed=once(child,'close')
try {
  const output=createInterface({input:child.stdout})
  const [status]=await once(output,'line',{signal:AbortSignal.timeout(15000)})
  assert.equal(status,'ready')
  const base='http://127.0.0.1:3787'
  const response=await fetch(base+'/',{signal:AbortSignal.timeout(5000)})
  assert.equal(response.status,200)
  assert.match(await response.text(),/data-desktop/)
  const denied=await fetch(base+'/session',{method:'POST',headers:{origin:base,'content-type':'application/json'},body:'{}',signal:AbortSignal.timeout(5000)})
  assert.equal(denied.status,401)
} finally {
  child.stdin.end('quit\n')
}
assert.equal((await closed)[0],0)
console.log('OK: panel temporal, HTTP 200, sesion sin acceso 401 y cierre')
