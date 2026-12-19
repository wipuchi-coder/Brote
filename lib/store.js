import {portable,restoration} from '../public/backup.js'
import {batchTarget,priorities,selectDailyPlan,adjustCompletion,mergedSwaps} from '../public/library-query.js'
import {prepare} from '../public/importer.js'
import {change,reserved,rulesFor} from '../public/categories.js'
import {linkSync,unlinkSync} from 'node:fs'
import {randomUUID} from 'node:crypto'
import {DatabaseSync} from 'node:sqlite'
import {classify, defaults, pending, fold, extract, metadata,creatorIdentity} from '../public/rules.js'
import {scoreTopics} from './topics.js'

function editedTopic(title,rules) {
  const base=classify(title,rules)
  if(base!==pending || !title.trim()) return base
  const suggestion=scoreTopics({title}).suggestion
  return Object.hasOwn(rules,suggestion)?suggestion:pending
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
    const legacy=this.db.prepare("SELECT 1 FROM sqlite_master WHERE name='reels'").get()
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
    if(!this.db.prepare("PRAGMA table_info(reels)").all().some(c=>c.name==='category_id')){
      this.write(()=>{
        this.db.exec(`CREATE TABLE categories(id TEXT PRIMARY KEY,name TEXT UNIQUE NOT NULL,keywords TEXT NOT NULL);
          ALTER TABLE reels ADD COLUMN category_id TEXT REFERENCES categories(id);
          CREATE TRIGGER category_insert AFTER INSERT ON reels BEGIN
            UPDATE reels SET category_id=(SELECT id FROM categories WHERE name=NEW.category) WHERE id=NEW.id;
          END;
          CREATE TRIGGER category_update AFTER UPDATE OF category ON reels BEGIN
            UPDATE reels SET category_id=(SELECT id FROM categories WHERE name=NEW.category) WHERE id=NEW.id;
          END;`)
        const rules=this.get('rules',legacy?defaults:{})
        const names=new Set([pending,...Object.keys(rules),...this.get('creators',[]).map(c=>c.category),
          ...this.db.prepare('SELECT DISTINCT category FROM reels').all().map(r=>r.category??pending)])
        const insert=this.db.prepare('INSERT INTO categories VALUES(?,?,?)')
        for(const name of names) insert.run(name===pending?reserved.id:randomUUID(),name,Object.hasOwn(rules,name)?rules[name]:'')
        this.db.prepare('UPDATE reels SET category=coalesce(category,?)').run(pending)
      })
    }
  }
  categories(){
    return this.db.prepare('SELECT * FROM categories ORDER BY rowid').all()
  }
  rules(){
    return rulesFor(this.categories())
  }
  catalog(data){
    return this.write(()=>{
      const list=this.categories()
      const next=change(list,data)
      const old=list.find(c=>c.id===data.id)
      if(!old) this.db.prepare('INSERT INTO categories VALUES(?,?,?)').run(next.id,next.name,next.keywords)
      else {
        if(!data.remove) this.db.prepare('UPDATE categories SET name=?,keywords=? WHERE id=?').run(next.name,next.keywords,old.id)
        this.db.prepare('UPDATE reels SET category=? WHERE category_id=?').run(next.name,old.id)
        const creators=this.get('creators',[])
        if(creators.length) this.set('creators',creators.flatMap(c=>c.category!==old.name?[c]:data.remove?[]:[{...c,category:next.name}]))
        if(data.remove){
          this.db.prepare('DELETE FROM categories WHERE id=?').run(old.id)
          const ids=this.get('priorities',[])
          if(ids.includes(old.id)) this.set('priorities',ids.filter(id=>id!==old.id))
        }
      }
      if(data.reel!==undefined){
        check(!old && Number.isSafeInteger(data.reel))
        check(this.db.prepare('UPDATE reels SET category=?,manual=1 WHERE id=? AND category=? AND manual=?')
          .run(next.name,data.reel,data.previous,data.manual).changes===1,'Actualiza la biblioteca.')
      }
      return next
    })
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
  backup(){
    const categories=this.categories()
    const ids=new Map(categories.map(c=>[c.name,c.id]))
    const examples=new Set(this.get('backupExamples',[]))
    const reels=this.db.prepare('SELECT id,url,title,note,category_id AS categoryId,done,manual,saved,handle,tags FROM reels LEFT JOIN reel_meta USING(code) ORDER BY saved DESC,id DESC').all()
      .map(r=>({...r,tags:JSON.parse(r.tags||'[]'),example:examples.has(r.url)}))
    const urls=new Map(reels.map(r=>[r.id,r.url]))
    const tasks=this.db.prepare('SELECT day,url FROM tasks JOIN reels ON reels.id=tasks.reel ORDER BY tasks.rowid').all()
    const creators=this.get('creators',[]).map(c=>({...c,categoryId:ids.get(c.category)}))
    const reviews=[]
    const collect=(batch,current)=>{
      if(!batch) return
      const votes=this.get('evaluation.votes.'+batch.key,{})
      reviews.push({key:batch.key,current,items:batch.items.map(i=>({
        url:urls.get(i.id),suggestion:i.suggestion,vote:votes[i.id]??null
      }))})
    }
    collect(this.get('lastReview',null),true)
    for(const row of this.db.prepare("SELECT value FROM settings WHERE key GLOB 'evaluation.batch.*' ORDER BY rowid").all())
      collect(JSON.parse(row.value),false)
    return portable({categories,reels,tasks,creators,reviews,goal:this.get('goal',3),priorities:this.get('priorities',[])})
  }
  async restore(request,authorized=()=>true){
    const before=this.backup()
    const next=await restoration(before,request)
    const replace=request.mode==='replace'
    return this.write(()=>{
      check(authorized() && JSON.stringify(this.backup())===JSON.stringify(before),'La biblioteca cambió o el panel se bloqueó.')
      if(replace){
        this.db.exec("DELETE FROM tasks; DELETE FROM reel_meta; DELETE FROM reels; DELETE FROM categories; DELETE FROM settings WHERE key IN ('lastReview','rules') OR key GLOB 'evaluation.batch.*' OR key GLOB 'evaluation.votes.*'")
      }
      const names=new Map(next.categories.map(c=>[c.id,c.name]))
      const addCategory=this.db.prepare('INSERT INTO categories(id,name,keywords) VALUES(?,?,?)')
      for(const c of next.categories.slice(replace?0:before.categories.length)) addCategory.run(c.id,c.name,c.keywords)
      const add=this.db.prepare('INSERT INTO reels(code,url,title,note,category,manual,done,saved) VALUES(?,?,?,?,?,?,?,?)')
      const meta=this.db.prepare('INSERT INTO reel_meta(code,handle,tags) VALUES(?,?,?)')
      const ids=new Map()
      const rows=next.reels.slice(replace?0:before.reels.length)
      for(const r of rows.slice().reverse()){
        const {code}=extract(r.url)[0]
        const result=add.run(code,r.url,r.title,r.note,names.get(r.categoryId),Number(r.manual),r.done||null,r.saved)
        ids.set(r.url,result.lastInsertRowid)
        if(r.handle||r.tags.length) meta.run(code,r.handle,JSON.stringify(r.tags))
      }
      const task=this.db.prepare('INSERT OR IGNORE INTO tasks(day,reel) VALUES(?,?)')
      const today=dateKey(this.clock())
      if(!replace){
        const finish=this.db.prepare('UPDATE reels SET done=? WHERE code=? AND done IS NULL RETURNING id')
        const release=this.db.prepare('DELETE FROM tasks WHERE day=? AND reel=?')
        for(const [index,r] of before.reels.entries()){
          const done=next.reels[index].done
          if(!done||r.done) continue
          const {id}=finish.get(done,extract(r.url)[0].code)
          if(done!==today) release.run(today,id)
          task.run(done,id)
        }
      }
      const completed=new Set(rows.filter(r=>r.done===today).map(r=>r.url))
      for(const t of next.tasks.slice(replace?0:before.tasks.length)){
        // Al combinar, conservar la cola de hoy del destino.
        if(replace || t.day!==today || completed.has(t.url)) task.run(t.day,ids.get(t.url))
      }
      for(const r of rows) if(r.done) task.run(r.done,ids.get(r.url))
      this.set('goal',next.goal)
      this.set('priorities',next.priorities)
      this.set('backupExamples',next.reels.filter(r=>r.example).map(r=>r.url))
      this.set('creators',next.creators.map(c=>({key:c.key,label:c.label,category:names.get(c.categoryId)})))
      if(replace) for(const b of next.reviews){
        const items=b.items.map(i=>({id:ids.get(i.url),suggestion:i.suggestion}))
        this.set(b.current?'lastReview':'evaluation.batch.'+b.key,{key:b.key,items})
        this.set('evaluation.votes.'+b.key,Object.fromEntries(b.items.filter(i=>i.vote).map(i=>[ids.get(i.url),i.vote])))
      }
      const local=replace?null:this.get('swaps',null)
      if(local){
        const progress=this.db.prepare("SELECT coalesce(done,'') AS done FROM reels WHERE id=?")
        this.set('swaps',mergedSwaps(today,local,id=>progress.get(id)?.done))
      }else if(replace) this.set('swaps',null)
      this.trimPlan(today,next.goal)
      check(!this.db.prepare('PRAGMA foreign_key_check').get(),'Relaciones inválidas.')
      return {total:next.reels.length}
    })
  }
  manualImport(items){
    return this.write(()=>{
      const find=this.db.prepare('SELECT 1 FROM reels WHERE code=?')
      const {created,videos,result}=prepare(items,this.categories(),code=>find.get(code))
      const category=this.db.prepare('INSERT INTO categories(id,name,keywords) VALUES(?,?,?)')
      for(const c of created) category.run(c.id,c.name,c.keywords)
      const add=this.db.prepare('INSERT INTO reels(code,url,title,category,saved,manual) VALUES(?,?,?,?,?,?)')
      const saved=this.clock().getTime()
      const meta=this.db.prepare('INSERT INTO reel_meta(code,handle,tags) VALUES(?,?,?)')
      for(const v of videos){
        add.run(v.code,v.url,v.title,v.category,saved,v.manual)
        if(v.handle) meta.run(v.code,v.handle,'[]')
      }
      return result
    })
  }
  import(items) {
    const rules=this.rules()
    const creators=new Map(this.get('creators',[]).map(r=>[r.key,r.category]))
    const find=this.db.prepare('SELECT id,title,manual FROM reels WHERE code=?')
    const add=this.db.prepare('INSERT INTO reels(code,url,title,category,saved,manual) VALUES(?,?,?,?,?,?)')
    const update=this.db.prepare('UPDATE reels SET title=? WHERE id=?')
    const lookup=this.db.prepare('SELECT handle,tags FROM reel_meta WHERE code=?')
    const save=this.db.prepare('INSERT OR REPLACE INTO reel_meta VALUES(?,?,?)')
    return this.write(()=>{
      let added=0, improved=0
      for(const {url,title,saved,meta,autoTopic:hint} of items) {
        const autoTopic=Object.hasOwn(rules,hint)?hint:undefined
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
        (Object.hasOwn(this.rules(),category)),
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
      check(!row.done || row.done===day,'Actualiza el plan del día')
      this.write(()=>{
        this.db.prepare('UPDATE reels SET done=? WHERE id=?').run(done?day:null,id)
        const assigned=this.db.prepare('SELECT reel FROM tasks WHERE day=? ORDER BY rowid').all(day).map(t=>t.reel)
        const completed=new Set(this.db.prepare('SELECT id FROM reels WHERE done=?').all(day).map(r=>r.id))
        const next=adjustCompletion(day,assigned,completed,id,this.get('goal',3),this.get('swaps',null))
        if(assigned.length!==next.tasks.length || assigned.some((item,i)=>item!==next.tasks[i])){
          // SQLite conserva el orden de Hoy por rowid. Reponerlo en la misma transacción.
          this.db.prepare('DELETE FROM tasks WHERE day=?').run(day)
          const add=this.db.prepare('INSERT INTO tasks(day,reel) VALUES(?,?)')
          for(const item of next.tasks) add.run(day,item)
        }
        this.set('swaps',next.swaps)
      })
      return
    }
    check(typeof note==='string' && note.length<=3000 && typeof title==='string' && title.length<=240)
    const rules=this.rules()
    check(typeof category==='string' && (category==='' || category===pending ||
      Object.hasOwn(rules,category) || (row.manual && category===row.category)))
    this.write(()=>{
      if(remember) this.preference({id,category,key:remember.key,previous:remember.previous})
      this.db.prepare('UPDATE reels SET note=?,title=?,category=?,manual=? WHERE id=?')
        .run(note.trim(), title.trim(),category || (!row.manual && row.title===title.trim()?row.category:editedTopic(title,rules)),category?1:0,id)
    })
  }
  changeCategory({id,category,previous,manual}) {
    check(Number.isSafeInteger(id) && typeof category==='string' && typeof previous==='string' && [0,1].includes(manual))
    check(category===pending || Object.hasOwn(this.rules(),category))
    const result=this.db.prepare('UPDATE reels SET category=?,manual=1 WHERE id=? AND category=? AND manual=?')
      .run(category,id,previous,manual)
    check(result.changes===1,'La categoría cambió. Actualiza la biblioteca.')
  }
  batch(data){
    this.write(()=>{
      const target=batchTarget(this.categories(),data)
      if(data.name!==undefined) this.db.prepare('INSERT INTO categories VALUES(?,?,?)').run(target.id,target.name,target.keywords)
      const update=this.db.prepare('UPDATE reels SET category=?,manual=1 WHERE code=? AND url=?')
      for(const url of data.urls){
        const item=extract(url)[0]
        check(item && update.run(target.name,item.code,url).changes===1,'Actualiza la selección.')
      }
    })
  }
  prioritize(ids){
    this.write(()=>{
      this.set('swaps',null)
      this.set('priorities',priorities(this.categories(),ids))
      this.db.prepare('DELETE FROM tasks WHERE day=? AND reel IN (SELECT id FROM reels WHERE done IS NULL)').run(dateKey(this.clock()))
      this.schedule()
    })
  }
  trimPlan(day,goal){
    // Reajustar solo pendientes de hoy. Los vídeos siguen en la biblioteca.
    this.db.prepare('DELETE FROM tasks WHERE day=? AND reel IN ('+
      'SELECT t.reel FROM tasks t JOIN reels r ON r.id=t.reel WHERE t.day=? AND r.done IS NULL '+
      'ORDER BY t.rowid LIMIT -1 OFFSET max(0,?-(SELECT count(*) FROM reels WHERE done=?)))')
      .run(day,day,goal,day)
  }
  setGoal(goal) {
    check(Number.isInteger(goal) && goal>=1 && goal<=10)
    this.write(()=>{
      const day=dateKey(this.clock())
      this.set('swaps',null)
      this.set('goal',goal)
      this.trimPlan(day,goal)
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
      const previous=this.rules()
      for(const [name,keys] of Object.entries(rules))
        this.db.prepare('INSERT INTO categories VALUES(?,?,?) ON CONFLICT(name) DO UPDATE SET keywords=excluded.keywords').run(randomUUID(),name,keys)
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
    if(!this.db.isTransaction){
      const count=this.db.prepare('SELECT count(*) n FROM tasks WHERE day=?').get(day).n
      if(count>=goal) return
      return this.write(()=>this.schedule())
    }
    const current=this.db.prepare(`
      SELECT r.id,r.category_id AS categoryId FROM tasks t JOIN reels r ON r.id=t.reel
      WHERE t.day=? ORDER BY t.rowid`).all(day)
    if(current.length>=goal) return
    const candidates=this.db.prepare(`
      SELECT r.id,r.url,r.saved,r.category_id AS categoryId,max(t.day) prior
      FROM reels r LEFT JOIN tasks t ON t.reel=r.id
      WHERE r.done IS NULL GROUP BY r.id HAVING max(t.day) IS NULL OR max(t.day) < ?`).all(day).map(({prior,...reel})=>({reel,prior:prior??''}))
    const plan=selectDailyPlan(current,candidates,goal,this.get('priorities',[]))
    const insert=this.db.prepare('INSERT OR IGNORE INTO tasks(day,reel) VALUES(?,?)')
    for(const r of plan.slice(current.length)) insert.run(day,r.id)
  }
  state() {
    this.schedule()
    const day=dateKey(this.clock())
    const tasks=this.db.prepare('SELECT reel FROM tasks WHERE day=? ORDER BY rowid').all(day).map(t=>t.reel)
    const reels=this.db.prepare('SELECT id,title,url,category,category_id AS categoryId,manual,note,done,handle,tags FROM reels LEFT JOIN reel_meta USING(code) ORDER BY saved DESC,id DESC').all()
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
    return {day,tasks,reels,week,priorities:this.get('priorities',[]),goal:this.get('goal',3),rules:this.rules(),
      creators:this.get('creators',[]),categories:this.categories(),topics:[]}
  }
}
