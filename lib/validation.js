import {createHash} from 'node:crypto'
import {existsSync} from 'node:fs'
import {DatabaseSync} from 'node:sqlite'
import {linksOnly} from '../public/rules.js'
import {check} from './store.js'
import {dictionary} from './topics.js'

const reference=url=>createHash('sha256').update(url).digest('hex')
const topics=Object.keys(dictionary).sort((a,b)=>a.localeCompare(b,'es'))

// No instanciar Library aquí. Su inicialización y su agenda escriben en la base.
export function readLibrary(path) {
  const db=new DatabaseSync(path,{readOnly:true})
  try {
    db.exec('PRAGMA query_only=ON')
    const rows=db.prepare('SELECT url,title,category,manual FROM reels ORDER BY id').all()
    check(rows.length && rows.every(r=>linksOnly(r.url)[0]?.url===r.url),
      'No hay una biblioteca compatible para revisar.')
    return rows
  } finally {db.close()}
}

export function validationStore(rows,file=':memory:') {
  const library=new Map(rows.map(row=>[reference(row.url),row]))
  check(library.size===rows.length)
  let db
  function open() {
    if(db) return
    const next=new DatabaseSync(file)
    try {
      // Rechazar también un enlace físico que apunte a la biblioteca original.
      check(!next.prepare("SELECT 1 FROM sqlite_schema WHERE type='table' AND name<>'recommendations'").get(),
        'El archivo de validación contiene otra base de datos. No se modificó.')
      next.exec(`PRAGMA busy_timeout=3000;
        CREATE TABLE IF NOT EXISTS recommendations(
          ref TEXT PRIMARY KEY,topic TEXT NOT NULL,level TEXT NOT NULL,platform TEXT NOT NULL,
          points INTEGER NOT NULL,margin INTEGER NOT NULL,terms TEXT NOT NULL,
          decision TEXT NOT NULL DEFAULT 'pendiente',correction TEXT,revision INTEGER NOT NULL DEFAULT 0
        ) STRICT`)
      db=next
    } catch(e) {next.close();throw e}
  }
  function current() {
    if(!db && !existsSync(file)) return []
    open()
    return db.prepare('SELECT * FROM recommendations ORDER BY rowid').all().map(row=>{
      const source=library.get(row.ref)
      check(source,'El lote guardado contiene enlaces ausentes de esta biblioteca. No se reemplazó.')
      return {...row,terms:JSON.parse(row.terms),...source}
    })
  }
  function save(items) {
    check(items.length>0,'No hay sugerencias para guardar.')
    open()
    db.exec('BEGIN IMMEDIATE')
    try {
      check(!db.prepare('SELECT 1 FROM recommendations LIMIT 1').get(),'Ya existe un lote. Vuelve a abrir el centro.')
      const insert=db.prepare(`INSERT INTO recommendations(ref,topic,level,platform,points,margin,terms)
        VALUES (?,?,?,?,?,?,?)`)
      for(const {url,topic,level,platform,points,margin,terms} of items) {
        const ref=reference(url)
        check(library.has(ref) && topics.includes(topic) && ['alta','media'].includes(level)
          && terms.length && terms.every(term=>dictionary[topic].includes(term)))
        insert.run(ref,topic,level,platform,points,margin,JSON.stringify(terms))
      }
      db.exec('COMMIT')
    } catch(e) {db.exec('ROLLBACK');throw e}
  }
  function decide({ref,revision,decision,correction=null}) {
    check(typeof ref==='string' && library.has(ref) && Number.isSafeInteger(revision) && revision>=0)
    check(['aceptada','corregida','rechazada','pendiente'].includes(decision))
    const item=current().find(r=>r.ref===ref)
    check(item,'La sugerencia no pertenece al lote.')
    check(decision==='corregida'?topics.includes(correction) && correction!==item.topic:correction===null,
      'Elige una categoría diferente para corregir la sugerencia.')
    const result=db.prepare(`UPDATE recommendations SET decision=?,correction=?,revision=revision+1
      WHERE ref=? AND revision=?`).run(decision,correction,ref,revision)
    check(result.changes===1,'La decisión cambió. Actualiza el centro para ver la última versión.')
  }
  return {current,save,decide,topics,close:()=>db?.close()}
}
