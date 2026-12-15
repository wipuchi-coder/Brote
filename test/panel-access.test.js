import test from 'node:test'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {buildServer} from '../server.js'
import {Library} from '../lib/store.js'
import {panelAccess} from '../lib/panel-access.js'

const minute=60000
test('código temporal, límite de intentos, reemplazo y expiración absoluta',()=>{
  let now=0,locks=0
  const access=panelAccess(()=>locks++,()=>now)
  const expired=access.issue()
  now+=2*minute
  assert.equal(access.login(expired).status,401)
  access.issue()
  for(let i=0;i<4;i++) assert.equal(access.login('inválido').status,401)
  assert.equal(access.login('inválido').status,429)
  assert.ok(access.issue()===undefined)
  now+=30000
  const code=access.issue()
  const first=access.login(code)
  assert.equal(first.status,200)
  assert.equal(access.login(code).status,401)
  const next=access.login(access.issue())
  assert.equal(locks,1)
  assert.equal(access.valid('Bearer '+first.token),false)
  for(let i=0;i<48;i++) {
    assert.ok(access.valid('Bearer '+next.token))
    access.touch()
    now+=10*minute
  }
  assert.equal(access.valid('Bearer '+next.token),false)
  assert.equal(locks,2)
})

async function fixture(t) {
  let now=0,starts=0,pauses=0
  const db=new Library()
  const wa={status:'Sin conectar',start(){starts++},stop(){pauses++},pairing(){return {active:true}}}
  const server=buildServer(db,wa,()=>now)
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  t.after(()=>{server.close();db.db.close()})
  const base='http://127.0.0.1:'+server.address().port
  function post(path,data={},token,headers={}) {
    return fetch(base+'/'+path,{method:'POST',headers:{origin:base,'Content-Type':'application/json',
      ...(token?{Authorization:'Bearer '+token}:{}),...headers},body:JSON.stringify(data)})
  }
  async function login() {
    const response=await post('login',{code:server.issuePanelCode()})
    assert.equal(response.status,200)
    return (await response.json()).token
  }
  return {post,login,server,wa,advance(ms){now+=ms},counts:()=>[starts,pauses]}
}

test('todas las operaciones exigen sesión incluso en demostración y con origen válido',async t=>{
  const {post,counts,server,login}=await fixture(t)
  for(const path of ['evaluation','vote','preview','review','state','import','edit','preference',
    'settings','goal','whatsapp','logout','activity','session']) {
    assert.equal((await post(path,{action:'start'})).status,401,path)
    assert.equal((await post(path,{demo:true},'inventado')).status,401,path)
  }
  assert.deepEqual(counts(),[0,0])
  const code=server.issuePanelCode()
  assert.equal((await post('login',{code},null,{origin:'https://otra.test'})).status,403)
  assert.equal((await post('login',{code},null,{'Content-Type':'text/plain'})).status,403)
  assert.equal((await post('login',{code:'x'.repeat(300)})).status,413)
  const token=await login()
  assert.equal((await post('whatsapp',{action:'start'},token,{origin:'null'})).status,403)
  assert.equal((await post('whatsapp',{action:'start',demo:true},token)).status,400)
  assert.deepEqual(counts(),[0,0])
  assert.equal((await post('whatsapp',{action:'start'},token)).status,200)
  assert.equal((await post('logout',{},token)).status,200)
  assert.deepEqual(counts(),[1,1])
  assert.equal((await post('state',{},token)).status,401)
})

test('las consultas automáticas no renuevan la sesión y la actividad sí',async t=>{
  const {post,login,advance,counts}=await fixture(t)
  const token=await login()
  advance(19*minute)
  assert.equal((await post('activity',{},token)).status,200)
  advance(19*minute)
  assert.equal((await post('state',{},token)).status,200)
  assert.equal((await post('session',{},token)).status,200)
  advance(minute)
  assert.equal((await post('state',{},token)).status,401)
  assert.deepEqual(counts(),[0,1])
})

test('el bloqueo durante una vinculación impide devolver el QR',async t=>{
  const {post,login,wa}=await fixture(t)
  const token=await login()
  const started=Promise.withResolvers(),finish=Promise.withResolvers()
  wa.pairing=async()=>{started.resolve();await finish.promise;return {image:'ficticia'}}
  const pending=post('whatsapp',{},token)
  await started.promise
  await post('logout',{},token)
  finish.resolve()
  const response=await pending
  assert.equal(response.status,401)
  assert.equal((await response.json()).image,undefined)
})
