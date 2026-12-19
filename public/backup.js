import {extract,fold,pending} from './rules.js'

export const format='brote-backup-v1'
export const maxBackup=32*1024*1024
const encoder=new TextEncoder()
function requireValid(ok,message='Copia de biblioteca inválida.'){
  if(!ok) throw new RangeError(message)
}
function exact(obj,keys){
  requireValid(obj && typeof obj==='object' && !Array.isArray(obj) &&
    Object.keys(obj).length===keys.length && keys.every(k=>Object.hasOwn(obj,k)))
}
const text=(s,max)=>typeof s==='string' && s.length<=max
const day=s=>typeof s==='string' && /^\d{4}-\d\d-\d\d$/.test(s) &&
  Number.isFinite(Date.parse(s)) && new Date(s).toISOString().slice(0,10)===s
export function isoDay(s){
  return s?s.split('-').map(x=>x.padStart(2,'0')).join('-'):''
}
export function webDay(s){
  return s?s.split('-').map((x,i)=>i?Number(x):x).join('-'):''
}

// Nunca serializar un estado completo, ajustes arbitrarios o datos de conexión.
export function portable(state){
  return {
    reviews:(state.reviews||[]).map(({key,current,items})=>({key,current,
      items:items.map(({url,suggestion,vote})=>({url,suggestion,vote}))})),
    goal:state.goal,priorities:[...(state.priorities||[])],
    categories:state.categories.map(({id,name,keywords})=>({id,name,keywords})),
    reels:state.reels.map(r=>({
      url:r.url,title:r.title,note:r.note,categoryId:r.categoryId,done:isoDay(r.done),
      manual:Boolean(r.manual??true),saved:r.saved??null,example:Boolean(r.example),
      handle:r.handle||'',tags:[...(r.tags||[])]
    })),
    tasks:(state.tasks||[]).map(({day,url})=>({day,url})),
    creators:(state.creators||[]).map(({key,label,categoryId})=>({key,label,categoryId}))
  }
}

export function validate(data){
  exact(data,['goal','priorities','categories','reels','tasks','creators','reviews'])
  requireValid(Number.isInteger(data.goal)&&data.goal>=1&&data.goal<=10)
  for(const values of [data.categories,data.reels,data.tasks,data.creators,data.reviews,data.priorities]) requireValid(Array.isArray(values))
  const ids=new Set(),names=new Set(),codes=new Set(),urls=new Set(),tasks=new Set(),keys=new Set()
  for(const c of data.categories){
    exact(c,['id','name','keywords'])
    requireValid(text(c.id,128)&&c.id.trim() && c.id!=='+' && !ids.has(c.id))
    requireValid(text(c.name,40)&&c.name===c.name.trim()&&fold(c.name)&&!names.has(fold(c.name))&&text(c.keywords,600))
    requireValid(c.id==='pending'?c.name===pending:fold(c.name)!==fold(pending))
    ids.add(c.id)
    names.add(fold(c.name))
  }
  requireValid(ids.has('pending')&&data.priorities.every(id=>ids.has(id))&&new Set(data.priorities).size===data.priorities.length)
  for(const r of data.reels){
    exact(r,['url','title','note','categoryId','done','manual','saved','example','handle','tags'])
    requireValid(text(r.url,4096)&&text(r.title,240)&&text(r.note,3000)&&ids.has(r.categoryId))
    const item=extract(r.url)[0]
    requireValid(item && item.url===r.url && !codes.has(item.code),'Enlace inválido o duplicado dentro de la copia.')
    requireValid(typeof r.manual==='boolean' && typeof r.example==='boolean' && (r.done===''||day(r.done)))
    requireValid(r.saved===null || (Number.isSafeInteger(r.saved)&&r.saved>=0))
    requireValid(text(r.handle,30)&&/^[\w.]*$/.test(r.handle)&&Array.isArray(r.tags)&&r.tags.length<=30&&r.tags.every(t=>text(t,128)&&/^[\p{L}\p{M}\d_]{1,64}$/u.test(t)))
    codes.add(item.code)
    urls.add(r.url)
  }
  for(const t of data.tasks){
    exact(t,['day','url'])
    const key=t.day+' '+t.url
    requireValid(day(t.day)&&urls.has(t.url)&&!tasks.has(key))
    tasks.add(key)
  }
  for(const c of data.creators){
    exact(c,['key','label','categoryId'])
    requireValid(text(c.key,256)&&/^(ig|name):.+/.test(c.key)&&!keys.has(c.key)&&text(c.label,128)&&ids.has(c.categoryId)&&c.categoryId!=='pending')
    keys.add(c.key)
  }
  const batches=new Set()
  let current=false
  for(const b of data.reviews){
    exact(b,['key','current','items'])
    requireValid(text(b.key,36)&&/^[a-f0-9-]{36}$/i.test(b.key)&&!batches.has(b.key)&&typeof b.current==='boolean'&&!(b.current&&current)&&Array.isArray(b.items))
    batches.add(b.key)
    current ||= b.current
    for(const i of b.items){
      exact(i,['url','suggestion','vote'])
      requireValid(urls.has(i.url)&&text(i.suggestion,80)&&[null,'yes','no','unsure'].includes(i.vote))
    }
  }
  return data
}

export async function digest(value){
  const bytes=encoder.encode(JSON.stringify(value))
  requireValid(bytes.length<=maxBackup,'La copia supera 32 MB.')
  const hash=await crypto.subtle.digest('SHA-256',bytes)
  return Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('')
}
export async function seal(data){
  const body={format,createdAt:new Date().toISOString(),data:validate(data)}
  const file={...body,sha256:await digest(body)}
  requireValid(encoder.encode(JSON.stringify(file)).length<=maxBackup,'La copia supera 32 MB.')
  return file
}
export async function verify(file){
  exact(file,['format','createdAt','data','sha256'])
  requireValid(file.format===format,'Versión de copia no compatible.')
  requireValid(text(file.createdAt,24)&&Number.isFinite(Date.parse(file.createdAt))&&new Date(file.createdAt).toISOString()===file.createdAt)
  const {sha256,...body}=file
  requireValid(sha256===await digest(body),'SHA-256 incorrecto. El archivo cambió o está dañado.')
  return validate(file.data)
}

// Un ID reutilizado para otro nombre se separa. Un nombre equivalente conserva el ID local.
export function combine(local,incoming){
  const categories=[...local.categories]
  const byName=new Map(categories.map(c=>[fold(c.name),c]))
  const ids=new Set(categories.map(c=>c.id)),mapping=new Map()
  let conflicts=0
  for(const c of incoming.categories){
    let target=byName.get(fold(c.name))
    if(!target){
      const collision=ids.has(c.id)
      if(collision) conflicts++
      target=collision?{...c,id:crypto.randomUUID()}:c
      categories.push(target)
      ids.add(target.id)
    }else if(target.keywords!==c.keywords) conflicts++
    mapping.set(c.id,target.id)
  }
  const known=new Map(local.reels.map(r=>[extract(r.url)[0].code,r]))
  const added=[],progress=new Map()
  for(const r of incoming.reels){
    const old=known.get(extract(r.url)[0].code)
    const categoryId=mapping.get(r.categoryId)
    if(!old) added.push({...r,categoryId})
    else {
      if(old.categoryId!==categoryId||old.title!==r.title||old.note!==r.note||old.done!==r.done) conflicts++
      if(!old.done && r.done) progress.set(old.url,r.done)
    }
  }
  const reels=local.reels.map(r=>progress.has(r.url)?{...r,done:progress.get(r.url)}:r)
  const urls=new Set(added.map(r=>r.url))
  const keys=new Set(local.creators.map(c=>c.key))
  const creators=incoming.creators.filter(c=>!keys.has(c.key)).map(c=>({...c,categoryId:mapping.get(c.categoryId)}))
  return {added:added.length,duplicates:incoming.reels.length-added.length,conflicts,
    data:{...local,categories,reels:reels.concat(added),creators:local.creators.concat(creators),
      tasks:local.tasks.concat(incoming.tasks.filter(t=>urls.has(t.url)))}}
}

export async function restoration(current,request){
  const {file,mode,revision,prior,confirmed}=request
  requireValid(confirmed===true && ['merge','replace'].includes(mode),'Confirma la restauración.')
  const incoming=await verify(file)
  requireValid(revision===await digest(current),'La biblioteca cambió. Vuelve a revisar la copia.')
  if(mode==='merge') return combine(current,incoming).data
  requireValid(prior && text(prior.createdAt,24) && prior.sha256===await digest({format,createdAt:prior.createdAt,data:current}),
    'Verifica primero el respaldo de la biblioteca actual.')
  return incoming
}
