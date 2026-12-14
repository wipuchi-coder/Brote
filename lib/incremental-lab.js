// Solo para pruebas en un directorio temporal. El servidor no importa este módulo.
import {DatabaseSync} from 'node:sqlite'
import {randomBytes,createHmac,createCipheriv,createDecipheriv} from 'node:crypto'
import {basename,dirname,join} from 'node:path'
import {tmpdir} from 'node:os'
import {realpathSync,lstatSync,readdirSync,openSync,closeSync} from 'node:fs'
import {dpapi} from './dpapi-lab.js'

export class BusyBeforeWrite extends Error {}

export function labPath() {
  const dir=realpathSync(process.cwd())
  const name=basename(dir)
  const file='ficticia.sqlite'
  if(dirname(dir)!==realpathSync(tmpdir()) || !/^brote-inc-[a-zA-Z0-9]{6}$/.test(name))
    throw Error('Se requiere un laboratorio temporal')
  for(const entry of readdirSync(dir)) {
    const stat=lstatSync(join(dir,entry),{throwIfNoEntry:false})
    if(!stat && entry===file+'-journal') continue
    if(![file,file+'-journal'].includes(entry) || !stat?.isFile() || stat.nlink!==1)
      throw Error('Directorio de prueba inesperado')
  }
  return join(dir,file)
}

export function openIncrementalLab(create=false,typed=false) {
  const path=labPath()
  const dir=dirname(path)
  const name=basename(dir)
  if(create) closeSync(openSync(path,'wx'))
  else if(!readdirSync(dir).includes(basename(path))) throw Error('Falta la base de prueba')
  const db=new DatabaseSync(path)
  const context=Buffer.from((typed?'Brote.auth.v2/':'Brote.incremental.v1/')+name)
  let material
  try {
    db.exec('PRAGMA busy_timeout=3000; PRAGMA trusted_schema=OFF; PRAGMA synchronous=FULL')
    if(create) {
      material=randomBytes(64)
      const envelope=Buffer.concat([context,material])
      let wrapped
      try { wrapped=dpapi(envelope,true) } finally { envelope.fill(0) }
      db.exec(`BEGIN IMMEDIATE;
        CREATE TABLE vault (id INTEGER PRIMARY KEY CHECK(id=1), wrapped BLOB NOT NULL);
        CREATE TABLE records (ref BLOB PRIMARY KEY, nonce BLOB NOT NULL UNIQUE,
          body BLOB NOT NULL, tag BLOB NOT NULL CHECK(length(tag)=16)) STRICT;`)
      db.prepare('INSERT INTO vault VALUES(1,?)').run(wrapped)
      db.exec('COMMIT')
    } else {
      const bytes=dpapi(db.prepare('SELECT wrapped FROM vault WHERE id=1').get().wrapped,false)
      try {
        if(bytes.length!==context.length+64 || !bytes.subarray(0,context.length).equals(context))
          throw Error('Laboratorio distinto')
        material=Buffer.from(bytes.subarray(context.length))
      } finally { bytes.fill(0) }
    }
    const key=material.subarray(0,32)
    const reference=id=>createHmac('sha256',material.subarray(32)).update(id).digest()
    const upsert=db.prepare(`INSERT INTO records VALUES(?,?,?,?)
      ON CONFLICT(ref) DO UPDATE SET nonce=excluded.nonce,body=excluded.body,tag=excluded.tag`)
    const lookup=db.prepare('SELECT * FROM records WHERE ref=?')
    const remove=db.prepare('DELETE FROM records WHERE ref=?')
    const scan=db.prepare('SELECT * FROM records ORDER BY rowid')
    function put(id,secret) {
      if(typeof id!=='string' || !id || !(secret instanceof Uint8Array) ||
        (typed ? !secret.length || secret.length>8*1024*1024 : secret.length!==32))
        throw Error('Entrada ficticia inválida')
      const ref=reference(id)
      const nonce=randomBytes(12)
      const cipher=createCipheriv('aes-256-gcm',key,nonce)
      cipher.setAAD(ref)
      const plain=Buffer.concat([Buffer.from(id),secret,Buffer.alloc(typed?4:0)])
      if(typed) plain.writeUInt32BE(secret.length,plain.length-4)
      try {
        const body=Buffer.concat([cipher.update(plain),cipher.final()])
        upsert.run(ref,nonce,body,cipher.getAuthTag())
      } finally { plain.fill(0) }
    }
    function decode({ref,nonce,body,tag}) {
      if(tag.length!==16 || nonce.length!==12) throw Error('Registro alterado')
      const decipher=createDecipheriv('aes-256-gcm',key,nonce,{authTagLength:16})
      decipher.setAAD(ref)
      decipher.setAuthTag(tag)
      const plain=decipher.update(body)
      try {
        decipher.final()
        const end=plain.length-(typed?4:0)
        const start=end-(typed?plain.readUInt32BE(end):32)
        if(start<=0 || start>=end) throw Error('Longitud inválida')
        const id=plain.subarray(0,start).toString()
        if(!reference(id).equals(ref)) throw Error('Índice incorrecto')
        return [id,Buffer.from(plain.subarray(start,end))]
      } catch { throw Error('Registro alterado') }
      finally { plain.fill(0) }
    }
    return {
      write(entries) {
        try { db.exec('BEGIN IMMEDIATE') }
        catch(error) {
          if(error.errcode===5) throw new BusyBeforeWrite('Escritor ocupado',{cause:error})
          throw error
        }
        try {
          for(const [id,value] of entries) {
            if(typed && value===null) remove.run(reference(id))
            else put(id,value)
          }
          db.exec('COMMIT')
        } catch(error) {
          if(db.isTransaction) db.exec('ROLLBACK')
          throw error
        }
      },
      get(id) {
        const row=lookup.get(reference(id))
        return row && decode(row)[1]
      },
      *list() {
        for(const row of scan.iterate()) yield decode(row)
      },
      close() { material.fill(0); db.close() }
    }
  } catch(error) {
    material?.fill(0)
    db.close()
    throw error
  }
}
