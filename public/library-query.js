import {fold} from './rules.js'
import {change} from './categories.js'

export const sizes=[12,24,48]
export function compact(total,mode){
  return mode==='compact'||(mode!=='cards' && total>100)
}
export function query(reels,{text='',category='',status='',page=1,size=24}={}){
  const term=fold(text)
  const rows=!term&&!category&&!status?reels:reels.filter(r=>
    (!category || r.categoryId===category) &&
    (!status || Boolean(r.done)===(status==='done')) &&
    (!term || fold([r.title,r.url,r.note,r.category].join(' ')).includes(term)))
  if(!sizes.includes(size)) size=24
  const pages=Math.max(1,Math.ceil(rows.length/size))
  page=Math.max(1,Math.min(page,pages))
  const start=(page-1)*size
  return {page,pages,total:rows.length,start,rows:rows.slice(start,start+size)}
}

export function batchTarget(categories,{urls,categoryId,name}){
  if(!Array.isArray(urls)||!urls.length||urls.some(u=>typeof u!=='string')||new Set(urls).size!==urls.length)
    throw new RangeError('Selección inválida.')
  if(name!==undefined && categoryId===undefined) return change(categories,{name})
  const target=categories.find(c=>c.id===categoryId)
  if(!target || name!==undefined) throw new RangeError('Actualiza las categorías.')
  return target
}

export function priorities(categories,ids){
  const active=new Set(categories.map(c=>c.id))
  if(!Array.isArray(ids)||ids.some(id=>!active.has(id))) throw new RangeError('Actualiza las categorías.')
  return [...new Set(ids)]
}
// Al combinar, la copia puede traer avance para el pendiente desplazado.
// doneFor devuelve la fecha ISO, '' para pendientes y undefined si ya no existe.
export function mergedSwaps(day,previous,doneFor){
  if(previous?.day!==day) return null
  const entries=[]
  for(const [key,displaced] of previous.entries){
    if(doneFor(key)!==day) continue
    const pending=displaced && doneFor(displaced.item)===''
    entries.push([key,pending?displaced:null])
  }
  return entries.length?{day,entries}:null
}

// Solo el destino guarda los intercambios de hoy. No forman parte del respaldo.
export function adjustCompletion(day,assigned,completed,key,goal,previous){
  const swaps=new Map(previous?.day===day?previous.entries:[])
  const ordered=assigned.slice()
  if(completed.has(key) && !assigned.includes(key)){
    const index=assigned.length>=goal?assigned.findLastIndex(id=>!completed.has(id)):-1
    swaps.set(key,index<0?null:{item:assigned[index],index})
    if(index>=0) ordered.splice(index,1)
  }else if(!completed.has(key) && swaps.has(key)){
    const displaced=swaps.get(key)
    swaps.delete(key)
    const index=ordered.indexOf(key)
    if(index>=0) ordered.splice(index,1)
    if(displaced && ordered.length<goal) ordered.splice(displaced.index,0,displaced.item)
  }
  const active=new Set([...ordered,...completed])
  let slots=Math.max(0,goal-completed.size)
  const tasks=[...active].filter(item=>completed.has(item)||slots-- > 0)
  return {tasks,swaps:{day,entries:[...swaps]}}
}

// La URL canónica es única y estable aunque una restauración reasigne los ID.
export function selectDailyPlan(current,candidates,goal,ids=[]){
  const slots=goal-current.length
  if(slots<=0) return current.slice()
  const preferred=new Set(ids)
  const turns=new Map()
  function nextTurn({categoryId}){
    const turn=(turns.get(categoryId)||0)+1
    turns.set(categoryId,turn)
    return turn
  }
  current.forEach(nextTurn)
  const compare=(a,b)=>a<b?-1:a>b?1:0
  const byHistory=(a,b)=>compare(a.prior,b.prior)||
    compare(a.reel.saved??0,b.reel.saved??0)||compare(a.reel.url,b.reel.url)
  const ranked=candidates.slice().sort(byHistory).map(({reel})=>({
    reel,turn:nextTurn(reel),priority:preferred.has(reel.categoryId)
  }))
  ranked.sort((a,b)=>b.priority-a.priority||a.turn-b.turn)
  return current.concat(ranked.slice(0,slots).map(x=>x.reel))
}

export function planFor(reels,today,goal,ids=[],tasks=[]){
  const day=today.split('-').map(x=>x.padStart(2,'0')).join('-')
  const byUrl=new Map(reels.map(r=>[r.url,r]))
  const current=new Set(),history=new Map()
  for(const task of tasks){
    const r=byUrl.get(task.url)
    if(!r) continue
    if(task.day===day && (!r.done||r.done===today)) current.add(r)
    if(task.day>(history.get(r)||'')) history.set(r,task.day)
  }
  // Las bibliotecas web anteriores solo registraban la fecha de finalización.
  for(const r of reels) if(r.done===today) current.add(r)
  const candidates=[]
  for(const reel of reels){
    const prior=history.get(reel)||''
    if(!reel.done && prior<day) candidates.push({reel,prior})
  }
  return selectDailyPlan([...current],candidates,goal,ids)
}
