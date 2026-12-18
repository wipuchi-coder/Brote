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
export function planFor(reels,today,goal,ids=[]){
  const preferred=new Set(ids)
  const done=[],first=[],rest=[]
  for(const r of reels){
    if(r.done===today) done.push(r)
    else if(!r.done) (preferred.has(r.categoryId)?first:rest).push(r)
  }
  return done.concat(first,rest).slice(0,Math.max(goal,done.length))
}
