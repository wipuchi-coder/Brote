import {Library} from '../lib/store.js'
import {publish,restore} from '../lib/archive-lab.js'
import {createHash} from 'node:crypto'

const [mode,id,count,cut]=process.argv.slice(2)
function fingerprint(lib) {
  const hash=createHash('sha256')
  for(const table of ['categories','reels','tasks','reel_meta','settings']) {
    hash.update(table)
    for(const row of lib.db.prepare('SELECT * FROM '+table+' ORDER BY rowid').iterate())
      hash.update(JSON.stringify(row))
  }
  return hash.digest('hex')
}
function fixture(n) {
  const lib=new Library()
  lib.catalog({name:"Cocina"})
  lib.write(()=>{
    const reel=lib.db.prepare('INSERT INTO reels(id,code,url,title,category,manual,note,done,saved) VALUES(?,?,?,?,?,?,?,?,?)')
    const task=lib.db.prepare('INSERT INTO tasks VALUES(?,?)')
    const meta=lib.db.prepare('INSERT INTO reel_meta VALUES(?,?,?)')
    for(let i=1;i<=n;i++) {
      const code='Ensayo'+i
      reel.run(i,code,'https://www.instagram.com/reel/'+code+'/','Ejemplo '+i,
        'Cocina',i%2,'Nota ficticia '+i,null,1700000000000+i)
      task.run('2026-01-01',i)
      meta.run(code,'autor_'+i,'["prueba"]')
    }
    lib.set('goal',3)
  })
  return lib
}
let lib,bytes
if(mode==='write') lib=fixture(Number(count))
const start=performance.now()
if(mode==='write') bytes=publish(lib,'.',id,step=>{if(step===cut) process.exit(73)})
else lib=restore('.',id)
const ms=Math.round(performance.now()-start)
const peakMiB=Math.round(process.resourceUsage().maxRSS/1024)
console.log(JSON.stringify({ms,peakMiB,bytes,hash:fingerprint(lib),
  count:lib.db.prepare('SELECT count(*) AS n FROM reels').get().n}))
lib.db.close()
