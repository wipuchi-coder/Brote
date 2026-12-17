import {createHash} from 'node:crypto'
import {gzipSync,gunzipSync} from 'node:zlib'
import {Library} from './store.js'
import {dpapi} from './dpapi-lab.js'

// Laboratorio sin rutas de entrada, SQL de terceros ni destino persistente.
const columns={
  categories:'id,name,keywords',
  reels:'id,code,url,title,category,manual,note,done,saved,category_id',
  reel_meta:'code,handle,tags',
  tasks:'day,reel',
  settings:'key,value'
}
const tables=Object.keys(columns)
const limit=4*1024*1024
const logicalLimit=24*1024*1024
const digest=bytes=>createHash('sha256').update(bytes).digest('hex')
function requireValid(ok) {
  if(!ok) throw Error('Biblioteca de prueba incompatible o dañada')
}

function snapshot(lib) {
  const db=lib.db
  requireValid(db.location()===null)
  requireValid(db.prepare("SELECT name FROM sqlite_schema WHERE type='table'").all().length===tables.length)
  for(const table of tables) {
    const names=db.prepare('PRAGMA table_xinfo('+table+')').all().map(col=>col.name)
    requireValid(names.join(',')===columns[table])
  }
  requireValid(db.prepare('PRAGMA integrity_check').get().integrity_check==='ok')
  requireValid(!db.prepare('PRAGMA foreign_key_check').get())
  const rows=tables.map(table=>db.prepare('SELECT * FROM '+table+' ORDER BY rowid').all())
  return Buffer.from(JSON.stringify({format:'Brote.library.lab.v2',rows}))
}

export function protectLibrary(lib) {
  requireValid(lib.db.location()===null)
  const data=lib.write(()=>snapshot(lib))
  let packed
  try {
    requireValid(data.length<=logicalLimit)
    packed=data.length>limit?gzipSync(data):data
    requireValid(packed.length<=limit)
    const encrypted=dpapi(packed,true)
    return {encrypted,fingerprint:digest(encrypted)}
  } finally { packed?.fill(0);data.fill(0) }
}

export function recoverLibrary(encrypted,fingerprint) {
  requireValid(Buffer.isBuffer(encrypted) && encrypted.length<=limit+65536 &&
    digest(encrypted)===fingerprint)
  const packed=dpapi(encrypted,false)
  let lib,data
  try {
    requireValid(packed.length<=limit)
    data=packed[0]===0x1f?gunzipSync(packed,{maxOutputLength:logicalLimit}):packed
    const {format,rows}=JSON.parse(data)
    requireValid(format==='Brote.library.lab.v2' && Array.isArray(rows) && rows.length===tables.length)
    lib=new Library()
    lib.write(()=>{
      lib.db.exec('DELETE FROM categories')
      tables.forEach((table,i)=>{
        const names=columns[table].split(',')
        const insert=lib.db.prepare('INSERT INTO '+table+' VALUES ('+names.map(()=>'?').join(',')+')')
        for(const row of rows[i]) insert.run(...names.map(name=>row[name]))
      })
      const check=snapshot(lib)
      try { requireValid(check.equals(data)) } finally { check.fill(0) }
    })
    return lib
  } catch {
    lib?.db.close()
    throw Error('Recuperación de prueba rechazada')
  } finally { data?.fill(0);packed.fill(0) }
}

export function deletionPreview(lib) {
  requireValid(lib.db.location()===null)
  return Object.fromEntries(tables.map(table=>[table,
    lib.db.prepare('SELECT count(*) AS total FROM '+table).get().total]))
}
