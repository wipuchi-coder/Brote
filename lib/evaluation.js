import {check} from './store.js'
import {pending} from '../public/rules.js'

// Mantener el lote evaluable aunque una operación posterior sustituya lastReview.
export function archiveReview(lib) {
  const batch=lib.get('lastReview',null)
  if(batch) lib.set('evaluation.batch.'+batch.key,batch)
}

function batches(lib){
  const current=lib.get('lastReview',null)
  const past=lib.db.prepare("SELECT value FROM settings WHERE key GLOB 'evaluation.batch.*' ORDER BY rowid DESC")
    .all().map(r=>JSON.parse(r.value))
  return current?[current,...past]:past
}

function stats(items){
  const correct=items.filter(i=>i.vote==='yes').length
  const wrong=items.filter(i=>i.vote==='no').length
  const unsure=items.filter(i=>i.vote==='unsure').length
  const judged=correct+wrong
  return {total:items.length,correct,wrong,unsure,judged,left:items.length-judged-unsure,
    precision:judged?correct/judged:null}
}

export function evaluation(lib,key){
  const list=batches(lib)
  const batch=key===undefined?list[0]:list.find(b=>b.key===key)
  check(batch || (key===undefined && !list.length),'Lote no disponible. Abre de nuevo la evaluación.')
  const {total,classified}=lib.db.prepare('SELECT count(*) total,count(CASE WHEN category<>? THEN 1 END) classified FROM reels').get(pending)
  const coverage={total,classified,ratio:total?classified/total:null}
  if(!batch) return {coverage,batches:[]}
  const votes=lib.get('evaluation.votes.'+batch.key,{})
  const find=lib.db.prepare('SELECT title,url FROM reels WHERE id=?')
  const items=batch.items.map(({id,suggestion})=>({id,suggestion,...find.get(id),vote:votes[id]??null}))
  const topics=[...new Set(items.map(i=>i.suggestion))].map(name=>({
    name,...stats(items.filter(i=>i.suggestion===name))
  }))
  return {coverage,key:batch.key,batches:list.map(b=>({key:b.key,count:b.items.length})),
    items,topics,summary:stats(items)}
}

export function vote(lib,{key,id,value,previous}){
  check(typeof key==='string' && Number.isSafeInteger(id) && ['yes','no','unsure',null].includes(value))
  return lib.write(()=>{
    const batch=batches(lib).find(b=>b.key===key)
    check(batch?.items.some(i=>i.id===id),'El enlace no pertenece a este lote.')
    const field='evaluation.votes.'+key
    const votes=lib.get(field,{})
    check((votes[id]??null)===previous,'Esta valoración cambió. Vuelve a abrir la evaluación.')
    if(value===null) delete votes[id]
    else votes[id]=value
    lib.set(field,votes)
    return evaluation(lib,key)
  })
}
