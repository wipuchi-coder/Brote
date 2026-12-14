import {DatabaseSync} from 'node:sqlite'
import {classify, defaults, pending, fold, extract, metadata} from '../public/rules.js'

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
    const find=this.db.prepare('SELECT id,title,manual FROM reels WHERE code=?')
    const add=this.db.prepare('INSERT INTO reels(code,url,title,category,saved) VALUES(?,?,?,?,?)')
    const update=this.db.prepare('UPDATE reels SET title=? WHERE id=?')
    const lookup=this.db.prepare('SELECT handle,tags FROM reel_meta WHERE code=?')
    const save=this.db.prepare('INSERT OR REPLACE INTO reel_meta VALUES(?,?,?)')
    return this.write(()=>{
      let added=0, improved=0
      for(const {url,title,saved,meta} of items) {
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
          add.run(item.code,url,title,classify(title,rules),saved || this.clock().getTime())
          added++
        } else if (!old.manual && !old.title && title) {
          update.run(title,old.id)
          improved++
        } else if(changed) improved++
        if(changed) save.run(item.code,handle,tags)
      }
      return {added,improved,repeated:items.length-added-improved}
    })
  }
  edit({id,title,category,note,done}) {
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
      Object.hasOwn(rules,category) || (row.manual && category===row.category)))
    this.db.prepare('UPDATE reels SET note=?,title=?,category=?,manual=? WHERE id=?')
      .run(note.trim(), title.trim(),category || classify(title,rules),category?1:0,id)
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
      this.set('rules',rules)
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
    return {day,tasks,reels,week,goal:this.get('goal',3),rules:this.get('rules',defaults)}
  }
}
