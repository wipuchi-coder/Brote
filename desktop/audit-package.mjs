import {readFileSync, writeFileSync, readdirSync, lstatSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'

const packages=JSON.parse(readFileSync('package-lock.json')).packages
const inventory=[]
for(const [path,p] of Object.entries(packages)){
  if(!path) continue
  const name=path.split('node_modules/').at(-1)
  assert.match(path,/^node_modules\/(?:@[\w.-]+\/)?[\w.-]+(?:\/node_modules\/(?:@[\w.-]+\/)?[\w.-]+)*$/)
  assert(p.resolved.startsWith('https://registry.npmjs.org/'+name+'/-/'),name)
  assert.match(p.integrity,/^sha512-[A-Za-z0-9+/]{86}==$/)
  if(p.hasInstallScript) assert(['protobufjs','@whiskeysockets/baileys'].includes(name),name)
  if(process.argv[2]==='pre') continue
  const meta=JSON.parse(readFileSync(path+'/package.json'))
  assert.equal(meta.version,p.version)
  assert.equal(meta.name,name)
  const notices=readdirSync(path).filter(n=>/^(licen[sc]e|copying|notice|third_party_licenses)/i.test(n))
  assert(p.license && notices.length,name)
  inventory.push({name,version:p.version,license:p.license,notices,integrity:p.integrity,path})
}
if(process.argv[2]==='pre') process.exit(0)
assert.equal(process.argv[2],'post')
const files={}
function visit(dir){
  for(const name of readdirSync(dir).sort()){
    const path=dir+'/'+name
    const stat=lstatSync(path)
    assert(!stat.isSymbolicLink(),path)
    assert(!/^(\.env.*|\.npmrc|auth|creds\.json|\.git|session-.*\.json)$|\.(sqlite.*|db|pem|pfx|p12|key|log|cmd|ps1|bat|vbs|dll|node)$/i.test(name),path)
    if(stat.isDirectory()){assert(!/^session-/i.test(name),path);visit(path);continue}
    assert(stat.isFile(),path)
    const bytes=readFileSync(path)
    if(/\.exe$/i.test(name)||bytes.toString('ascii',0,2)==='MZ')
      assert(['../Brote.exe','../app/node.exe'].includes(path),path)
    files[path.slice(3)]=createHash('sha256').update(bytes).digest('hex')
  }
}
visit('..')
writeFileSync('../../inventario.json',JSON.stringify({node:process.version,inventory,files},null,2)+'\n')
