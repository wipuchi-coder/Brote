import {selection} from './importer.js'
import {change} from './categories.js'
import {fold} from './rules.js'
import {maxBytes} from './import-formats.js'

function el(parent,tag,text='',cls=''){
  const node=document.createElement(tag)
  node.textContent=text
  node.className=cls
  parent.append(node)
  return node
}
function button(parent,label,fn,cls='outline'){
  const b=el(parent,'button',label,cls)
  b.onclick=fn
  return b
}
function select(parent,label,options){
  const s=el(parent,'select')
  s.setAttribute('aria-label',label)
  for(const [key,title] of options) s.add(new Option(title,key))
  return s
}
const sources={
  paste:['Pegar enlaces','','Pega un vídeo por línea con un título opcional.'],
  txt:['Archivo TXT','.txt','Exporta el chat sin multimedia y descomprime el TXT. Solo se guardan enlaces.'],
  bookmarks:['Marcadores','.html,.htm','En el gestor de marcadores del navegador elige Exportar marcadores a HTML.'],
  instagram:['Instagram','.json,.html,.htm','Descomprime tu exportación y selecciona solo publicaciones guardadas (saved_posts o saved_media). Nunca elijas mensajes.']
}
const labels={new:'Nuevo',duplicate_file:'Repetido en el lote',duplicate_library:'Ya existe',invalid:'Enlace inválido o sin vídeo',unsupported:'Plataforma incompatible'}

export function openImport(state,commit,finish){
  const dialog=el(document.body,'dialog','','importer')
  const head=el(dialog,'div','','import-tools')
  const title=el(head,'h2','Importar vídeos')
  const cancel=button(head,'Cancelar',()=>dialog.close())
  const error=el(dialog,'p','','import-error')
  error.setAttribute('role','alert')
  const body=el(dialog,'div')
  let worker,busy=false
  dialog.oncancel=e=>{if(busy)e.preventDefault()}
  dialog.onclose=()=>{worker?.terminate();dialog.remove()}
  dialog.showModal()
  const source=select(body,'Origen',Object.entries(sources).map(([k,v])=>[k,v[0]]))
  const guide=el(body,'details')
  el(guide,'summary','Cómo preparar los enlaces')
  const help=el(guide,'p')
  const text=el(body,'textarea')
  text.setAttribute('aria-label','Enlaces y títulos')
  text.rows=5
  text.placeholder='Enlaces y títulos'
  const file=el(body,'input')
  file.type='file'
  file.setAttribute('aria-label','Archivo para importar')
  const drop=el(body,'p','Arrastra aquí un archivo de hasta 32 MB. El análisis se realiza en tu dispositivo.','drop')
  const go=button(body,'Vista previa',analyze,'primary')
  function reset(){
    worker?.terminate()
    go.disabled=false
    go.textContent='Vista previa'
    error.textContent=''
    const [,accept,tip]=sources[source.value]
    help.textContent=tip
    guide.open=true
    text.hidden=!!accept
    file.hidden=!accept
    file.accept=accept
    file.value=''
    drop.textContent='Arrastra aquí un archivo de hasta 32 MB. El análisis se realiza en tu dispositivo.'
  }
  source.onchange=reset
  reset()
  dialog.ondragover=e=>e.preventDefault()
  dialog.ondrop=e=>{
    e.preventDefault()
    if(!file.isConnected || e.dataTransfer.files.length!==1) return
    const name=e.dataTransfer.files[0].name
    source.value=/\.txt$/i.test(name)?'txt':/\.json$|saved.*\.html?$/i.test(name)||source.value==='instagram'?'instagram':'bookmarks'
    reset()
    file.files=e.dataTransfer.files
    drop.textContent=name
  }
  function analyze(){
    const input=file.hidden?null:file.files[0]
    if(!file.hidden && (!input || !file.accept.split(',').some(ext=>input.name.toLowerCase().endsWith(ext)) || input.size>maxBytes)){
      error.textContent='Selecciona un archivo compatible de hasta 32 MB.'
      return
    }
    go.disabled=true
    go.textContent='Analizando…'
    error.textContent=''
    worker=new Worker(new URL('./import-worker.js',import.meta.url),{type:'module'})
    worker.onerror=()=>{reset();error.textContent='No se pudo analizar el archivo.'}
    worker.onmessage=({data})=>{
      worker.terminate()
      go.disabled=false
      go.textContent='Vista previa'
      if(data.error) error.textContent=data.error
      else review(data.rows)
    }
    worker.postMessage({source:source.value,file:input,text:input?'':text.value,urls:state.reels.map(r=>r.url),categories:state.categories})
  }
  function review(rows){
    title.textContent='Revisa tu importación'
    body.replaceChildren()
    const fresh=rows.filter(r=>r.status==='new')
    const duplicates=rows.filter(r=>r.status.startsWith('duplicate')).length
    const omitted=rows.length-fresh.length-duplicates
    el(body,'p','Detectados '+rows.length+' · Nuevos '+fresh.length+' · Duplicados '+duplicates+' · Omitidos '+omitted)
    const tools=el(body,'div','','import-tools')
    const status=select(tools,'Estado',[['','Todos'],['new','Nuevos'],['duplicate','Duplicados'],['skip','Omitidos']])
    const platform=select(tools,'Plataforma',[['','Plataformas'],...[...new Set(rows.map(r=>r.platform))].map(k=>[k,k])])
    const folders=new Map(),catalog=[...state.categories]
    let limit=40
    function picker(parent,label,value,set,auto='Automática'){
      const s=select(parent,label,[['',auto],...catalog.map(c=>[c.id,c.name]),['+','+ Nueva categoría…']])
      if(value?.create && !catalog.some(c=>c.name===value.create))
        s.add(new Option('Crear · '+value.create,'folder'),1)
      s.value=value?.categoryId||catalog.find(c=>c.name===value?.create)?.id||(value?.create?'folder':'')
      s.onchange=()=>{
        try{
          if(s.value==='folder') return
          let c=catalog.find(x=>x.id===s.value)
          if(s.value==='+'){
            const name=prompt('Nombre de la categoría')
            if(!name){draw();return}
            c=change(catalog,{name})
            catalog.push({...c,draft:true})
            c=catalog.at(-1)
          }
          set(!c?(parent===batch?undefined:{}):c.draft?{create:c.name}:{categoryId:c.id})
          error.textContent=''
        }catch(e){error.textContent=e.message}
        draw()
      }
    }
    const folderNames=[...new Set(fresh.map(r=>r.folder).filter(Boolean))]
    const mapping=el(body,'div')
    if(folderNames.length){
      const label=el(mapping,'label')
      const check=el(label,'input')
      check.type='checkbox'
      label.append(' Usar carpetas como categorías')
      const info=el(mapping,'small')
      check.onchange=()=>{
        folders.clear()
        const byName=new Map(catalog.map(c=>[fold(c.name),c]))
        if(check.checked) for(const name of folderNames){
          const match=byName.get(fold(name))
          if(match) folders.set(name,match.draft?{create:match.name}:{categoryId:match.id})
          else if(name.length<=40 && fold(name)){
            byName.set(fold(name),{name,draft:true})
            folders.set(name,{create:name})
          }
        }
        info.textContent=check.checked?'Se usará el nombre de la carpeta. Las que superen 40 caracteres se omiten.':''
        draw()
      }
    }
    const batch=el(body,'div','','import-tools')
    const list=el(body,'div')
    const footer=el(body,'div','','import-footer')
    const confirm=button(footer,'Importar',save,'primary')
    function draw(){
      const filtered=rows.filter(r=>(!platform.value||r.platform===platform.value) &&
        (status.value==='skip'?['invalid','unsupported'].includes(r.status):r.status.startsWith(status.value)))
      const eligible=filtered.filter(r=>r.status==='new')
      batch.replaceChildren()
      const all=eligible.length && eligible.every(r=>r.selected)
      button(batch,all?'Deseleccionar filtrados':'Seleccionar nuevos filtrados',()=>{
        for(const r of eligible) r.selected=!all
        draw()
      }).disabled=!eligible.length
      picker(batch,'Categoría del lote',null,v=>{
        for(const r of fresh) if(r.selected) r.batch=v
      },'Asignar a seleccionados')
      el(batch,'small','El lote se aplica a todos los seleccionados. Las decisiones individuales tienen prioridad.')
      list.replaceChildren()
      for(const r of filtered.slice(0,limit)){
        const line=el(list,'div','','import-line')
        const checkbox=el(line,'input')
        checkbox.type='checkbox'
        checkbox.checked=r.selected
        checkbox.disabled=r.status!=='new'
        checkbox.setAttribute('aria-label',r.title||r.url)
        checkbox.onchange=()=>{r.selected=checkbox.checked;draw()}
        const col=el(line,'div')
        el(col,'strong',r.title||r.url)
        el(col,'small',[r.platform,r.folder,labels[r.status]].filter(Boolean).join(' · '))
        if(r.status==='new') picker(line,'Categoría del vídeo',r.choice??r.batch??folders.get(r.folder),v=>{r.choice=v},'Auto · '+r.suggestion)
      }
      if(filtered.length>limit) button(list,'Ver más',()=>{limit+=40;draw()})
      const n=fresh.filter(r=>r.selected).length
      confirm.textContent='Importar '+n+(n===1?' vídeo':' vídeos')
      confirm.disabled=!n
    }
    status.onchange=platform.onchange=()=>{limit=40;draw()}
    draw()
    async function save(){
      busy=cancel.disabled=body.inert=true
      error.textContent=''
      try{
        const items=selection(rows,folders)
        const result=await commit({items})
        title.textContent='Importación completada'
        body.replaceChildren()
        el(body,'p','Añadidos '+result.added+' · Duplicados '+(duplicates+result.repeated)+' · Omitidos '+omitted+' · Por clasificar '+result.pending)
        cancel.hidden=true
        dialog.oncancel=e=>e.preventDefault()
        for(const view of [true,false]) button(body,view?'Ver biblioteca':'Estudiar hoy',()=>{dialog.close();finish(view)},view?'primary':'outline')
      }catch(e){error.textContent=e.message;dialog.scrollTop=0}
      finally{busy=cancel.disabled=body.inert=false}
    }
  }
}
