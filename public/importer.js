import {extract,classify,pending,fold} from './rules.js'
import {change,rulesFor} from './categories.js'

export function preview(rows,urls,categories){
  const known=new Set(urls.map(url=>extract(url)[0]?.code))
  const seen=new Set(),rules=rulesFor(categories)
  return rows.map(r=>{
    if(r.status) return {...r,selected:false}
    const status=seen.has(r.code)?'duplicate_file':known.has(r.code)?'duplicate_library':'new'
    seen.add(r.code)
    return {...r,status,selected:status==='new',suggestion:classify(r.title,rules)}
  })
}

export function selection(rows,folders){
  return rows.filter(r=>r.selected && r.status==='new').map(r=>({
    url:r.url,title:r.title,...(r.handle?{handle:r.handle}:{}),...(r.choice??r.batch??folders.get(r.folder)??{})
  }))
}

// Se vuelve a validar contra el catálogo y la biblioteca actuales al confirmar.
export function prepare(items,categories,exists){
  if(!Array.isArray(items)||!items.length||items.length>30000) throw new RangeError('Lote inválido.')
  const list=[...categories],created=[],videos=[],seen=new Set()
  const rules=rulesFor(list)
  const byName=new Map(list.map(c=>[fold(c.name),c]))
  for(const row of items){
    if(typeof row?.url!=='string'||row.url.length>4096||typeof row.title!=='string'||row.title.length>240)
      throw new RangeError('Vídeo inválido.')
    const item=extract(row.url)[0]
    if(!item||item.url!==row.url) throw new RangeError('Enlace inválido.')
    if(seen.has(item.code)||exists(item.code)) continue
    seen.add(item.code)
    let c
    if(row.create!==undefined){
      if(typeof row.create!=='string') throw new RangeError('Nombre inválido.')
      const key=fold(row.create)
      c=byName.get(key)
      if(!c){
        c=change([],{name:row.create})
        byName.set(key,c)
        created.push(c)
      } else if(c.name!==row.create || c.name===pending) throw new RangeError('Revisa las categorías duplicadas.')
    } else if(row.categoryId!==undefined) c=list.find(x=>x.id===row.categoryId)
    else c=list.find(x=>x.name===classify(row.title,rules))
    if(!c) throw new RangeError('Categoría modificada. Revisa la vista previa.')
    if(row.handle!==undefined && (typeof row.handle!=='string'||!/^[\w.]{1,30}$/.test(row.handle))) throw new RangeError('Cuenta inválida.')
    videos.push({handle:row.handle,code:item.code,url:item.url,title:row.title,category:c.name,categoryId:c.id,
      manual:Number(row.categoryId!==undefined||row.create!==undefined)})
  }
  return {created,videos,result:{added:videos.length,repeated:items.length-videos.length,
    pending:videos.filter(v=>v.category===pending).length}}
}
