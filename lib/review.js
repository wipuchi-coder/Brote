import {createHash,randomUUID} from 'node:crypto'
import {scoreTopics} from './topics.js'
import {check} from './store.js'
import {pending} from '../public/rules.js'
import {archiveReview} from './evaluation.js'

export function preview(db) {
  const hasMeta=db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='reel_meta'").get()
  const rows=db.prepare('SELECT id,title,url,manual,category,'+
    (hasMeta?'tags FROM reels LEFT JOIN reel_meta USING(code)':'NULL AS tags FROM reels')+
    ' WHERE category=? ORDER BY id').all(pending)
  const active=db.prepare("SELECT 1 FROM sqlite_master WHERE name='categories'").get()
    ?new Set(db.prepare('SELECT name FROM categories').all().map(c=>c.name)):null
  const items=[],counts={}
  for(const row of rows){
    const result=scoreTopics({...row,meta:{tags:JSON.parse(row.tags || '[]')}})
    if(result.suggestion && active && !active.has(result.suggestion)) result.status='sin señal'
    counts[result.status]=(counts[result.status]||0)+1
    if(result.status==='sugerida') items.push({...result,id:row.id,title:row.title,url:row.url})
  }
  const previous=JSON.parse(db.prepare("SELECT value FROM settings WHERE key='lastReview'").get()?.value || 'null')
  const undo=previous ? {key:previous.key,count:previous.items.length} : null
  const version=createHash('sha256').update(JSON.stringify([items,undo])).digest('hex')
  return {items,counts,total:rows.length,version,undo}
}

export function changeReview(library,data){
  check(data.confirmed===true,'Confirma la operación.')
  return library.write(()=>{
    const current=preview(library.db)
    check(data.version===current.version,'La lista cambió. Cierra el centro y vuelve a revisar.')
    if(data.action==='undo'){
      const batch=library.get('lastReview',null)
      check(batch && batch.key===data.key,'El lote ya no está disponible.')
      const restore=library.db.prepare('UPDATE reels SET category=?,manual=0 WHERE id=? AND category=? AND manual=1')
      for(const {id,suggestion} of batch.items){
        check(restore.run(pending,id,suggestion).changes===1,'Una categoría cambió después de aplicar el lote. No se deshizo ningún cambio.')
      }
      archiveReview(library)
      library.set('lastReview',null)
      return {changed:batch.items.length}
    }
    const ids=data.ids
    check(data.action==='apply' && Array.isArray(ids) && ids.length>0 && ids.length<=current.items.length)
    const selected=new Set(ids)
    const items=current.items.filter(r=>selected.has(r.id)).map(({id,suggestion})=>({id,suggestion}))
    check(items.length===ids.length,'Selección no válida.')
    const update=library.db.prepare('UPDATE reels SET category=?,manual=1 WHERE id=? AND category=? AND manual=0')
    for(const {id,suggestion} of items) check(update.run(suggestion,id,pending).changes===1)
    archiveReview(library)
    library.set('lastReview',{key:randomUUID(),items})
    return {changed:items.length}
  })
}
