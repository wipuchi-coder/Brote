import {extract} from './rules.js'

export const maxBytes=32*1024*1024
const entities={amp:'&',quot:'"',apos:"'",lt:'<',gt:'>',nbsp:' '}
const decode=s=>s.replace(/&(#x[\da-f]+|#\d+|\w+);/gi,(all,k)=>{
  if(k[0]!=='#') return Object.hasOwn(entities,k)?entities[k]:all
  const n=Number(k.slice(1).replace(/^x/i,'0x'))
  return n<=0x10ffff?String.fromCodePoint(n):all
})

// Solo se leen etiquetas de marcadores y enlaces. Nunca se monta el HTML.
function html(text,add,bookmarks){
  const stack=[]
  let folder='',current,skip=''
  for(const [token] of text.matchAll(/<!--[\s\S]*?-->|<[^<>]*>|[^<]+/g)){
    if(token.startsWith('<!--')) continue
    if(token[0]!=='<'){
      if(current) current.title+=(token.slice(0,240-current.title.length))
      continue
    }
    const tag=token.match(/^<\s*(\/?[a-z0-9]+)/i)?.[1].toLowerCase()
    if(skip){if(tag==='/'+skip) skip='';continue}
    if(['script','style','template'].includes(tag)){skip=tag;continue}
    if(tag==='dl'){stack.push(folder);folder=''}
    if(tag==='/dl') stack.pop()
    if(tag==='h3'||tag==='a'){
      const m=token.match(/\shref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i)
      current={tag,title:'',url:m&&decode(m[1]??m[2]??m[3])}
    }
    if(current && tag==='/'+current.tag){
      const title=decode(current.title).trim()
      if(tag==='/h3') folder=title
      else if(current.url) add(current.url,title,bookmarks?stack.at(-1):'')
      current=null
    }
  }
}

export function readSource(source,text,filename=''){
  if(typeof text!=='string'||new TextEncoder().encode(text).length>maxBytes) throw Error('Máximo 32 MB.')
  if(source!=='txt' && /^(message|inbox|mensajes?)(?:[_. -]|$)/i.test(filename)) throw Error('No se admiten mensajes privados.')
  const rows=[]
  const add=(raw,title='',folder='')=>{
    if(rows.length>=30000) throw Error('Divide el archivo en lotes de hasta 30.000 enlaces.')
    const url=raw.trim()
    let parsed
    try {parsed=new URL(/^https?:\/\//i.test(url)?url:'https://'+url)} catch {}
    const host=parsed?.hostname.replace(/^(www|m|music|vm|vt)\./,'')
    const platform=host==='youtu.be'?'youtube':host?.split('.')[0]
    const valid=parsed && !parsed.username && !parsed.password && !parsed.port &&
      !/[\s<>\\]/.test(url) && url.length<=4096 && !/^(?!https?:)[a-z]+:/i.test(url)
    const supported=/^(instagram\.com|youtube\.com|youtu\.be|tiktok\.com|facebook\.com|vimeo\.com)$/.test(host)
    const item=valid && supported && extract(url)[0]
    if(!item || (source==='instagram' && platform!=='instagram')){
      rows.push({status:!valid||supported?'invalid':'unsupported',platform:'otros',title:'Enlace '+(rows.length+1)})
      return
    }
    rows.push({code:item.code,url:item.url,platform,title:title.trim().slice(0,240),folder,source,...(source==='paste' && item.meta.handle?{handle:item.meta.handle}:{})})
  }
  if(source==='paste'||source==='txt'){
    const pattern=/(?:https?:\/\/|(?:(?:www|m|music|vm|vt)\.)?(?:instagram\.com|youtube\.com|youtu\.be|tiktok\.com|vimeo\.com|facebook\.com)\/)[^\s<>"']+/gi
    for(const [line] of text.matchAll(/[^\r\n]+/g)){
      const title=source==='paste'?line.replace(pattern,' ').replace(/\s+/g,' ').trim():''
      for(const m of line.matchAll(pattern)){
        if(m.index && !/[\s(<\[¿¡"'«]/.test(line[m.index-1])) continue
        add(m[0].replace(/[.,;!?)\]»]+$/,''),title)
      }
    }
  } else if(source==='instagram' && /\.json$/i.test(filename)){
    let data
    try{data=JSON.parse(text)}catch{throw Error('JSON dañado o incompleto.')}
    const list=data?.saved_saved_media??data?.saved_media??data?.saved_collections??data
    if(!Array.isArray(list)) throw Error('Elige el JSON de publicaciones guardadas de Instagram.')
    for(const entry of list){
      const media=entry?.string_map_data?.['Saved on']??entry?.string_map_data?.['Guardado el']
      if(typeof media?.href==='string') add(media.href)
      else if(Array.isArray(entry?.string_list_data))
        for(const field of entry.string_list_data) if(typeof field?.href==='string') add(field.href)
    }
  } else if(['bookmarks','instagram'].includes(source) && /\.html?$/i.test(filename)){
    if(source==='instagram' && !/^(saved|guardad[oa]s?|publicaciones_guardadas)(?:[_. -]|$)/i.test(filename) &&
      !/<(?:title|h1)\b[^>]*>\s*(?:saved posts|publicaciones guardadas)\s*</i.test(text))
      throw Error('Elige un archivo HTML de publicaciones guardadas de Instagram.')
    html(text,add,source==='bookmarks')
  } else throw Error('Formato no compatible con el origen seleccionado.')
  if(!rows.length) throw Error('No hay enlaces reconocibles en este archivo o texto.')
  return rows
}
