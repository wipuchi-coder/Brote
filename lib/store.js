import {linkSync,unlinkSync} from 'node:fs'
import {randomUUID} from 'node:crypto'
import {DatabaseSync} from 'node:sqlite'
import {classify, defaults, pending, fold, extract, metadata,creatorIdentity} from '../public/rules.js'
import {dictionary,scoreTopics} from './topics.js'

function editedTopic(title,rules) {
  const base=classify(title,rules)
  if(base!==pending || !title.trim()) return base
  return scoreTopics({title}).suggestion || pending
}

export function dateKey(date=new Date()) {
  return [date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-')
}
export function check(value, message='Datos no válidos') {
  if (!value) throw new RangeError(message)
}
export class Library {
  constructor(file=':memory:', clock=()=>new Date()) {
    this.db = new DatabaseSync(file)
    this.clock = clock
    this.db.exec(`
      PRAGMA busy_timeout=3000;
      CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY, value TEXT);
      CREATE TABLE IF NOT EXISTS reels(
        id INTEGER PRIMARY KEY, code TEXT UNIQUE, url TEXT, title TEXT, category TEXT,
        manual INTEGER DEFAULT 0, note TEXT DEFAULT '', done TEXT, saved INTEGER);
      CREATE TABLE IF NOT EXISTS tasks(
        day TEXT, reel INTEGER REFERENCES reels(id), PRIMARY KEY(day,reel));
      CREATE TABLE IF NOT EXISTS reel_meta(
        code TEXT PRIMARY KEY REFERENCES reels(code), handle TEXT, tags TEXT);
      CREATE INDEX IF NOT EXISTS previous ON tasks(reel,day);
    `)
  }
  persist(file) {
    check(this.db.location()===null)
    const staging=file+'.'+randomUUID()+'.tmp'
    let next
    try {
      // Instantánea completa sin intercalar importaciones ni reemplazar otra biblioteca.
      this.db.prepare('VACUUM INTO ?').run(staging)
      const copy=new DatabaseSync(staging,{readOnly:true})
      try {
        check(copy.prepare('PRAGMA integrity_check').get().integrity_check==='ok')
        const count=db=>db.prepare('SELECT count(*) AS n FROM reels').get().n
        check(count(copy)===count(this.db))
      } finally {copy.close()}
      linkSync(staging,file)
      next=new DatabaseSync(file)
      next.exec('PRAGMA busy_timeout=3000')
      this.db.close()
      this.db=next
    } catch(e) {
      next?.close()
      throw new RangeError(e.code==='EEXIST'?'Ya hay una biblioteca en este PC. No se reemplazó. Mantén abierto el panel temporal.':'No se pudo guardar. Mantén abierto el panel temporal.')
    } finally {
      try {unlinkSync(staging)} catch {}
    }
  }
  get(key,fallback) {
    const row=this.db.prepare('SELECT value FROM settings WHERE key=?').get(key)
    return row ? JSON.parse(row.value) : fallback
  }
  set(key,value) {
    this.db.prepare('INSERT OR REPLACE INTO settings VALUES (?,?)').run(key,JSON.stringify(value))
  }
  write(fn) {
    this.db.exec('BEGIN IMMEDIATE')
    try { const result=fn(); this.db.exec('COMMIT'); return result }
    catch (e) { this.db.exec('ROLLBACK'); throw e }
  }
  import(items) {
    const rules=this.get('rules', defaults)
    const creators=new Map(this.get('creators',[]).map(r=>[r.key,r.category]))
    const find=this.db.prepare('SELECT id,title,manual FROM reels WHERE code=?')
    const add=this.db.prepare('INSERT INTO reels(code,url,title,category,saved,manual) VALUES(?,?,?,?,?,?)')
    const update=this.db.prepare('UPDATE reels SET title=? WHERE id=?')
    const lookup=this.db.prepare('SELECT handle,tags FROM reel_meta WHERE code=?')
    const save=this.db.prepare('INSERT OR REPLACE INTO reel_meta VALUES(?,?,?)')
    return this.write(()=>{
      let added=0, improved=0
      for(const {url,title,saved,meta,autoTopic} of items) {
        check(autoTopic===undefined || Object.hasOwn(dictionary,autoTopic))
        check(typeof url==='string' && typeof title==='string' && title.length<=240)
        const [item]=extract(url)
        check(item && item.url===url)
        const old=find.get(item.code)
        const prior=lookup.get(item.code)
        const handle=prior?.handle || meta?.handle || ''
        const incoming=meta?.tags ?? []
        check(typeof handle==='string' && /^[\w.]{0,30}$/.test(handle))
        check(Array.isArray(incoming) && incoming.length<=30 && incoming.every(t=>
          typeof t==='string' && /^[\p{L}\p{M}\d_]{1,64}$/u.test(t)))
        const tags=JSON.stringify([...new Set([...JSON.parse(prior?.tags || '[]'),...incoming])].slice(0,30))
        const changed=!!(handle || tags!=='[]') && (prior?.handle!==handle || prior?.tags!==tags)
        if (!old) {
          const identity=creatorIdentity(metadata(title,handle))
          const preferred=identity && creators.get(identity.key)
          add.run(item.code,url,title,preferred || autoTopic || classify(title,rules),saved || this.clock().getTime(),preferred?1:0)
          added++
        } else if (!old.manual && autoTopic) {
          improved+=this.db.prepare('UPDATE reels SET category=? WHERE id=? AND category=? AND manual=0').run(autoTopic,old.id,pending).changes
        } else if (!old.manual && !old.title && title) {
          update.run(title,old.id)
          improved++
        } else if(changed) improved++
        if(changed) save.run(item.code,handle,tags)
      }
      return {added,improved,repeated:items.length-added-improved}
    })
  }
  preference({id,key,category,previous}) {
    const prefs=this.get('creators',[])
    check(typeof key==='string' && (prefs.find(p=>p.key===key)?.category || '')===previous,
      'La preferencia cambió. Vuelve a abrir el editor.')
    const rest=prefs.filter(p=>p.key!==key)
    if(category===null) {
      check(rest.length<prefs.length)
    } else {
      check(Number.isSafeInteger(id))
      const row=this.db.prepare('SELECT title,handle FROM reels LEFT JOIN reel_meta USING(code) WHERE id=?').get(id)
      const identity=row && creatorIdentity(metadata(row.title,row.handle))
      check(identity && identity.key===key,'El creador cambió. Revisa el enlace.')
      check(typeof category==='string' && category!==pending &&
        (Object.hasOwn(this.get('rules',defaults),category) || Object.hasOwn(dictionary,category)),
        'Elige una categoría válida.')
      rest.push({...identity,category})
    }
    this.set('creators',rest)
  }
  edit({id,title,category,note,done,remember}) {
    check(Number.isSafeInteger(id))
    const row=this.db.prepare('SELECT * FROM reels WHERE id=?').get(id)
    check(row,'No se encontró el reel')
    if (done !== undefined) {
      check(typeof done==='boolean')
      const day=dateKey(this.clock())
      check(this.db.prepare('SELECT 1 FROM tasks WHERE day=? AND reel=?').get(day,id) && (!row.done || row.done===day),'Actualiza el plan del día')
      this.db.prepare('UPDATE reels SET done=? WHERE id=?').run(done?day:null,id)
      return
    }
    check(typeof note==='string' && note.length<=3000 && typeof title==='string' && title.length<=240)
    const rules=this.get('rules', defaults)
    check(typeof category==='string' && (category==='' || category===pending ||
      Object.hasOwn(rules,category) || Object.hasOwn(dictionary,category) || (row.manual && category===row.category)))
    this.write(()=>{
      if(remember) this.preference({id,category,key:remember.key,previous:remember.previous})
      this.db.prepare('UPDATE reels SET note=?,title=?,category=?,manual=? WHERE id=?')
        .run(note.trim(), title.trim(),category || (!row.manual && row.title===title.trim()?row.category:editedTopic(title,rules)),category?1:0,id)
    })
  }
  changeCategory({id,category,previous,manual}) {
    check(Number.isSafeInteger(id) && typeof category==='string' && typeof previous==='string' && [0,1].includes(manual))
    check(category===pending || Object.hasOwn(dictionary,category) || Object.hasOwn(this.get('rules',defaults),category))
    const result=this.db.prepare('UPDATE reels SET category=?,manual=1 WHERE id=? AND category=? AND manual=?')
      .run(category,id,previous,manual)
    check(result.changes===1,'La categoría cambió. Actualiza la biblioteca.')
  }
  setGoal(goal) {
    check(Number.isInteger(goal) && goal>=1 && goal<=10)
    this.write(()=>{
      const day=dateKey(this.clock())
      this.set('goal',goal)
      // Reajustar solo pendientes de hoy. Los vídeos siguen en la biblioteca.
      this.db.prepare('DELETE FROM tasks WHERE day=? AND reel IN ('+
        'SELECT t.reel FROM tasks t JOIN reels r ON r.id=t.reel WHERE t.day=? AND r.done IS NULL '+
        'ORDER BY t.rowid LIMIT -1 OFFSET max(0,?-(SELECT count(*) FROM reels WHERE done=?)))')
        .run(day,day,goal,day)
      this.schedule()
    })
  }
  configure({goal,rules}) {
    check(Number.isInteger(goal) && goal>=1 && goal<=10)
    check(rules && typeof rules==='object' && !Array.isArray(rules))
    const names=Object.keys(rules)
    check(names.length && names.length<=40 && new Set(names.map(fold)).size===names.length)
    for (const name of names) {
      check(name.trim()===name && fold(name) && name.length<=40 && fold(name)!==fold(pending)
        && typeof rules[name]==='string' && rules[name].length<=600,'Revisa nombres y palabras clave')
    }
    this.write(()=>{
      this.set('goal',goal)
      const previous=this.get('rules',defaults)
      this.set('rules',rules)
      if(JSON.stringify(previous)===JSON.stringify(rules)) return
      const update=this.db.prepare('UPDATE reels SET category=? WHERE id=?')
      for(const row of this.db.prepare('SELECT id,title FROM reels WHERE manual=0').all()) {
        update.run(classify(row.title,rules),row.id)
      }
    })
  }
  schedule() {
    const day=dateKey(this.clock())
    const goal=this.get('goal',3)
    const count=this.db.prepare('SELECT count(*) n FROM tasks WHERE day=?').get(day).n
    if(count>=goal) return
    // Un turno por categoría antes de repetir. Un pendiente aplazado vuelve al final de la cola.
    this.db.prepare(`
      WITH queue AS (
        SELECT r.id,category,saved,max(t.day) prior FROM reels r LEFT JOIN tasks t ON t.reel=r.id
        WHERE done IS NULL GROUP BY r.id HAVING max(t.day) IS NULL OR max(t.day) < ?
      ), ranked AS (
        SELECT *,row_number() OVER(PARTITION BY category ORDER BY prior,saved,id)
        + (SELECT count(*) FROM tasks t JOIN reels r ON r.id=t.reel WHERE day=? AND r.category=queue.category) turn
        FROM queue
      )
      INSERT OR IGNORE INTO tasks(day,reel) SELECT ?,id FROM ranked ORDER BY turn,prior,saved,id LIMIT ?
    `).run(day,day,day,goal-count)
  }
  state() {
    this.schedule()
    const day=dateKey(this.clock())
    const tasks=this.db.prepare('SELECT reel FROM tasks WHERE day=? ORDER BY rowid').all(day).map(t=>t.reel)
    const reels=this.db.prepare('SELECT id,title,url,category,manual,note,done,handle,tags FROM reels LEFT JOIN reel_meta USING(code) ORDER BY saved DESC,id DESC').all()
      .map(({handle,tags,...r})=>{
        const meta=metadata(r.title,handle || '')
        meta.tags=[...new Set([...JSON.parse(tags || '[]'),...meta.tags])].slice(0,30)
        return {...r,meta}
      })
    const week=Array.from({length:7},(_,i)=>{
      const d=this.clock()
      d.setDate(d.getDate()-6+i)
      const key=dateKey(d)
      return {date:key,count:reels.filter(r=>r.done===key).length}
    })
    return {day,tasks,reels,week,goal:this.get('goal',3),rules:this.get('rules',defaults),
      creators:this.get('creators',[]),topics:Object.keys(dictionary)}
  }
}
