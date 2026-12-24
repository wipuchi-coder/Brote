import {openBackup} from './backup-ui.js'
import {query,compact,sizes} from './library-query.js'
import {manager} from './categories.js'

const paths={
  flag:'M5 21V4q4-3 8 0t7 0v10q-3 3-7 0t-8 0',
  today:'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM7 3v4m10-4v4M3 10h18m-12 5 2 2 4-4',
  library:'M3 4h5v16H3zM11 4v16m3-15 4-1 4 15-4 1z',
  review:'M3 3h9l9 9-9 9-9-9ZM8 8h.01',
  video:'M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM10 9l5 3-5 3z',
  backup:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5'
}
export function uiIcon(name){
  const ns='http://www.w3.org/2000/svg'
  const icon=document.createElementNS(ns,'svg')
  icon.setAttribute('class','ui-icon')
  icon.setAttribute('viewBox','0 0 24 24')
  icon.setAttribute('aria-hidden','true')
  const path=document.createElementNS(ns,'path')
  path.setAttribute('d',paths[name])
  icon.append(path)
  return icon
}
export function decorateNav(){
  for(const id of ['today','library','review']) document.getElementById(id)?.prepend(uiIcon(id))
}

function node(parent,tag,text='',cls=''){
  const n=document.createElement(tag)
  n.className=cls
  n.textContent=text
  parent.append(n)
  return n
}
function button(parent,text,action,cls='outline'){
  const b=node(parent,'button',text,cls)
  b.onclick=action
  return b
}
function choice(parent,label,options){
  const s=node(parent,'select')
  s.setAttribute('aria-label',label)
  for(const [value,text] of options) s.add(new Option(text,value))
  return s
}
function checkbox(parent,label){
  const input=node(parent,'input')
  input.type='checkbox'
  input.setAttribute('aria-label',label)
  return input
}

export function priorityPanel(state,save){
  const box=document.createElement('details')
  box.className='card priorities'
  const ids=new Set(state.priorities||[])
  const names=state.categories.filter(c=>ids.has(c.id)).map(c=>c.name)
  const summary=node(box,'summary','Priorizar hoy · '+(names.join(', ')||'Todas las categorías'))
  summary.prepend(uiIcon('flag'))
  node(box,'p','Primero estos temas y luego los demás hasta completar tu meta. Se conserva el progreso.')
  const checks=state.categories.map(c=>{
    const label=node(box,'label')
    const input=checkbox(label,c.name)
    input.checked=ids.has(c.id)
    input.value=c.id
    label.append(c.name)
    return input
  })
  button(box,'Todas las categorías',()=>checks.forEach(c=>c.checked=false))
  button(box,'Aplicar',()=>save('priorities',{ids:checks.filter(c=>c.checked).map(c=>c.value)}),'primary')
  return box
}

export function libraryView(parent,initial,card,save,backup,topic=''){
  const root=node(parent,'div','','lib-view')
  const bar=node(root,'div','','lib-bar card')
  const filters=node(bar,'div','','lib-controls')
  const search=node(filters,'input')
  search.type='search'
  search.placeholder='Título, URL o nota'
  search.setAttribute('aria-label','Buscar videos')
  const category=choice(filters,'Categoría de filtro',[])
  const status=choice(filters,'Estado',[['','Todos'],['todo','Pendientes'],['done','Completados']])
  button(filters,'Limpiar',()=>{search.value=category.value=status.value='';reset()})
  const nav=node(bar,'div','','lib-controls')
  const size=choice(nav,'Videos por página',sizes.map(n=>[n,n+' por página']))
  size.value='24'
  const mode=choice(nav,'Vista',[['auto','Vista automática'],['compact','Compacta'],['cards','Tarjetas']])
  try{mode.value=localStorage.getItem('brote:view')||'auto'}catch{}
  const previous=button(nav,'Anterior',()=>go(-1))
  const label=node(nav,'strong')
  const next=button(nav,'Siguiente',()=>go(1),'outline lib-next')
  const summary=node(bar,'small')
  summary.setAttribute('role','status')
  const actions=node(bar,'div','','lib-controls')
  const allLabel=node(actions,'label')
  const all=checkbox(allLabel,'Seleccionar página')
  allLabel.append('Seleccionar página')
  const count=node(actions,'strong')
  const target=choice(actions,'Asignar categoría en lote',[])
  const apply=button(actions,'Asignar',async()=>{
    if(!target.value||!selected.size) return
    const data={urls:[...selected]}
    if(target.value==='+'){
      data.name=prompt('Nombre de la nueva categoría')?.trim()
      if(!data.name) return
    }else data.categoryId=target.value
    feedback.textContent=''
    root.inert=true
    try{
      await save('batch',data)
      selected.clear()
      target.value=''
      sync()
    }catch(e){feedback.textContent=e.message}
    finally{root.inert=false}
  },'primary')
  const clear=button(actions,'Deseleccionar',()=>{selected.clear();sync()})
  const feedback=node(bar,'small','','import-error')
  feedback.setAttribute('role','alert')
  const catalog=node(root,'div')
  button(root,'Copia de seguridad',()=>openBackup(backup.request,backup.refresh)).prepend(uiIcon('backup'))
  const empty=node(root,'div','','card library-empty')
  const guide=node(empty,'p')
  empty.prepend(uiIcon('video'))
  const list=node(root,'div','','lib-list')
  let state=initial,page=1,visible=[],timer,signature,cache=new Map()
  const selected=new Set()
  function sync(){
    let n=0
    for(const [url,row] of cache){
      row.box.checked=selected.has(url)
      if(row.box.checked) n++
    }
    all.checked=n>0&&n===visible.length
    all.disabled=!visible.length
    all.indeterminate=n>0&&n<visible.length
    count.textContent=selected.size+' seleccionados'
    target.hidden=apply.hidden=clear.hidden=!selected.size
    apply.disabled=!target.value
  }
  target.onchange=sync
  all.onchange=()=>{
    for(const r of visible) all.checked?selected.add(r.url):selected.delete(r.url)
    sync()
  }
  function makeRow(r,small,key){
    const line=document.createElement('div')
    line.className='lib-row'+(small?' compact':'')
    const box=checkbox(line,'Seleccionar para acciones en lote: '+(r.title||r.url))
    box.title='Seleccionar para acciones en lote'
    box.onchange=()=>{box.checked?selected.add(r.url):selected.delete(r.url);sync()}
    if(small){
      const details=node(line,'details')
      const heading=node(details,'summary')
      node(heading,'span',r.title||r.url,'video-title').title=r.title||r.url
      node(heading,'small',r.category+' · '+(r.done?'Completado':'Pendiente'))
      details.ontoggle=()=>{
        if(details.open && details.childElementCount===1) details.append(card(r,state.categories,state.today))
      }
    }else line.append(card(r,state.categories,state.today))
    return {line,box,key}
  }
  function draw(){
    const result=query(state.reels,{page,size:Number(size.value),category:category.value,status:status.value,text:search.value})
    page=result.page
    visible=result.rows
    empty.hidden=!!visible.length
    guide.textContent=state.reels.length?'Prueba con otros filtros.':'Importa videos para verlos aquí.'
    label.textContent='Página '+page+' de '+result.pages
    previous.disabled=page===1
    next.disabled=page===result.pages
    summary.textContent=result.total?'Mostrando '+(result.start+1)+'–'+(result.start+visible.length)+' de '+result.total:'Sin resultados'
    const small=compact(state.reels.length,mode.value)
    const updated=new Map()
    for(const r of visible){
      const key=JSON.stringify([small,r,state.today??state.day])
      const old=cache.get(r.url)
      updated.set(r.url,old?.key===key?old:makeRow(r,small,key))
    }
    for(const [url,old] of cache) if(updated.get(url)!==old) old.line.remove()
    let cursor=list.firstChild
    for(const {line} of updated.values()){
      if(line!==cursor) list.insertBefore(line,cursor)
      cursor=line.nextSibling
    }
    cache=updated
    sync()
  }
  function go(delta){
    page+=delta
    draw()
    if(root.getBoundingClientRect().top<0) root.scrollIntoView({behavior:'instant'})
  }
  function reset(){page=1;go(0)}
  search.oninput=()=>{clearTimeout(timer);timer=setTimeout(reset,200)}
  category.onchange=status.onchange=size.onchange=reset
  mode.onchange=()=>{
    try{localStorage.setItem('brote:view',mode.value)}catch{}
    draw()
  }
  function update(nextState){
    state=nextState
    if(selected.size){
      const live=new Set(state.reels.map(r=>r.url))
      for(const url of selected) if(!live.has(url)) selected.delete(url)
    }
    const current=JSON.stringify(state.categories)
    if(signature!==current){
      const topicId=signature===undefined?state.categories.find(c=>c.name===topic)?.id:category.value
      signature=current
      category.replaceChildren(new Option('Todas las categorías',''))
      target.replaceChildren(new Option('Elegir categoría',''))
      for(const c of state.categories){
        category.add(new Option(c.name,c.id))
        target.add(new Option(c.name,c.id))
      }
      target.add(new Option('+ Nueva categoría…','+'))
      if(state.categories.some(c=>c.id===topicId)) category.value=topicId
      const open=catalog.firstChild?.open
      const panel=manager(state.categories,()=>state.reels,async data=>{
        feedback.textContent=''
        try{await save('catalog',data)}catch(e){feedback.textContent=e.message}
      })
      panel.open=!!open
      catalog.replaceChildren(panel)
      // Mantener notas en edición al añadir otra categoría.
      for(const {line} of cache.values()){
        const picker=line.querySelector('select')
        if(!picker) continue
        const selectedName=picker.value
        const create=picker.lastElementChild
        picker.replaceChildren(...state.categories.map(c=>new Option(c.name,c.name)),create)
        if(state.categories.some(c=>c.name===selectedName)) picker.value=selectedName
      }
    }
    draw()
  }
  update(initial)
  return {root,update}
}

export function sessionProgress(completed,goal){
  if(completed<goal) return completed+' de '+goal
  return 'Meta alcanzada · '+completed+(completed===1?' actividad completada':' completadas')
}

export function goalControl(value,onChange){
  const input=document.querySelector('#goal')
  const less=document.querySelector('#less'),more=document.querySelector('#more')
  function update(n){
    input.value=n
    less.disabled=n<=1
    more.disabled=n>=10
    document.querySelector('#estimate').textContent=n+(n===1?' tarea':' tareas')+' · ~'+n*5+' min diarios'
  }
  function step(delta){
    const n=Number(input.value)+delta
    if(n<1||n>10) return
    update(n)
    return onChange?.(n)
  }
  less.onclick=()=>step(-1)
  more.onclick=()=>step(1)
  update(value)
  return update
}
