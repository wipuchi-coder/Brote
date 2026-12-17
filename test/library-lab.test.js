import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdtempSync,readFileSync,writeFileSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {Library} from '../lib/store.js'
import {protectLibrary,recoverLibrary,deletionPreview} from '../lib/library-lab.js'
import {dpapi} from '../lib/dpapi-lab.js'

const windows={skip:process.platform!=='win32'}
const hash=b=>createHash('sha256').update(b).digest('hex')
function sample(t) {
  const lib=new Library()
  t.after(()=>lib.db.close())
  lib.import([{url:'https://www.instagram.com/reel/Ensayo24/',title:'Ejemplo sintético',
    meta:{handle:'autor_ficticio',tags:['prueba']}}])
  lib.db.exec("UPDATE reels SET note='Nota ficticia 24',manual=1; INSERT INTO tasks VALUES ('2026-01-01',1)")
  lib.set('creators',[{key:'autor_ficticio',category:'Cocina'}])
  lib.set('lastReview',{items:[]})
  return lib
}

test('respaldo cifrado en disco y recuperación independiente de las cinco tablas',windows,t=>{
  const lib=sample(t)
  const dir=mkdtempSync(join(tmpdir(),'brote-lab24-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const file=join(dir,'ensayo.dpapi')
  const {encrypted,fingerprint}=protectLibrary(lib)
  writeFileSync(file,encrypted,{flag:'wx'})
  const bytes=readFileSync(file)
  for(const marker of ['Nota ficticia 24','autor_ficticio','Ensayo24']) assert.ok(!bytes.includes(marker))
  const recovered=recoverLibrary(bytes,fingerprint)
  t.after(()=>recovered.db.close())
  const counts={categories:1,reels:1,reel_meta:1,tasks:1,settings:2}
  assert.deepEqual(deletionPreview(recovered),counts)
  for(const table of Object.keys(counts)) {
    const sql='SELECT * FROM '+table
    assert.deepEqual(recovered.db.prepare(sql).all(),lib.db.prepare(sql).all())
  }
  recovered.set('goal',7)
  assert.deepEqual(deletionPreview(lib),counts)
})

test('rechaza sustitución, truncamiento y alteración incluso con huella recalculada',windows,t=>{
  const lib=sample(t)
  const {encrypted,fingerprint}=protectLibrary(lib)
  assert.throws(()=>recoverLibrary(protectLibrary(lib).encrypted,fingerprint),/incompatible/)
  assert.throws(()=>recoverLibrary(encrypted.subarray(1),fingerprint),/incompatible/)
  encrypted[Math.floor(encrypted.length/2)]^=1
  assert.throws(()=>recoverLibrary(encrypted,hash(encrypted)),/DPAPI/)
  assert.equal(deletionPreview(lib).tasks,1)
})

test('rechaza referencias huérfanas en una copia auténtica',windows,()=>{
  const b=dpapi(Buffer.from(JSON.stringify({format:'Brote.library.lab.v1',
    rows:[[],[],[{day:'2026-01-01',reel:99}],[]]})),true)
  assert.throws(()=>recoverLibrary(b,hash(b)),/rechazada/)
})

test('el laboratorio rechaza cambios de esquema y exceso de tamaño',t=>{
  const lib=sample(t)
  lib.set('extra','x'.repeat(24*1024*1024))
  assert.throws(()=>protectLibrary(lib),/incompatible/)
  lib.db.exec("DELETE FROM settings; CREATE TABLE nueva(id INTEGER)")
  assert.throws(()=>protectLibrary(lib),/incompatible/)
  lib.db.exec("DROP TABLE nueva; ALTER TABLE reels ADD COLUMN extra TEXT")
  assert.throws(()=>protectLibrary(lib),/incompatible/)
})
