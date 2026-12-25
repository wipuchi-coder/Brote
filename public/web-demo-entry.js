import {sessionProgress,libraryView,priorityPanel,goalControl,decorateNav,uiIcon} from './library-ui.js'
let view
import {webClient,noteDrafts} from './data-web.js'
const drafts=noteDrafts()
import {openImport} from './import-ui.js'

const $=s=>document.querySelector(s)
const alertBox=$('[role=alert]')
let library=false
let client
async function request(op,data){
  client??=webClient(window.localStorage,undefined,window.navigator.locks)
  const result=await client(op,data)
  if(op==='reset'||(op==='restore' && data.mode==='replace')) drafts.clear()
  return result
}
function action(fn){
  return async()=>{
    alertBox.textContent=''
    try {await fn(); await render()}
    catch(e){alertBox.textContent=e.name==='SecurityError'?'Activa el almacenamiento del navegador para usar la demo.':e.message}
  }
}
function element(tag,text){
  const el=document.createElement(tag)
  el.textContent=text
  return el
}
function card(r,categories,today){
  const box=element('section','')
  box.className='card'
  const category=element('select','')
  category.setAttribute('aria-label','Categoría')
  for(const {name} of categories) category.add(new Option(name,name,false,name===r.category))
  category.add(new Option('+ Nueva categoría…',''))
  category.onchange=async()=>{
    if(category.value) return
    category.value=r.category
    const name=prompt('Nombre de la nueva categoría')
    if(!name) return
    await action(()=>request('catalog',{name,reel:r.url}))()
  }
  const note=element('textarea','')
  note.placeholder='¿Qué aprendiste?'
  note.setAttribute('aria-label','Mi aprendizaje')
  note.value=drafts.get(r)
  const pending=element('small','Cambios sin guardar')
  pending.setAttribute('role','status')
  pending.hidden=note.value===r.note
  note.oninput=()=>{
    drafts.input(r,note.value)
    pending.hidden=note.value===r.note
  }
  note.maxLength=3000
  const save=element('button','Guardar nota y categoría')
  save.className='outline'
  const done=element('button',r.done?'✓ Completado · Desmarcar':'Completar actividad')
  done.className='primary'
  if(r.done && r.done!==today){done.disabled=true;done.textContent='✓ Completado'}
  save.onclick=action(async()=>{
    const patch=drafts.patch(r,category.value)
    if(patch.note===undefined && patch.category===undefined) return
    try {await request('edit',patch)}
    catch(e){
      if(e.name!=='NoteConflict') throw e
      if(!confirm(e.message+'\n\nNota guardada:\n'+e.current+'\n\n¿Reemplazarla con tu borrador?')) return
      await request('edit',{...patch,expectedNote:e.current})
    }
    drafts.saved(patch)
    if(patch.note!==undefined) pending.hidden=note.value===patch.note
  })
  done.onclick=action(()=>request('edit',{url:r.url,done:!r.done}))
  const title=element('h3',r.title||r.url)
  title.className='video-title'
  title.title=r.title||r.url
  box.append(title,category,note,pending,save,done)
  if(r.example) box.append(element('small','Ejemplo ficticio'))
  else {
    const link=element('a','Ver video ↗')
    link.href=r.url
    link.target='_blank'
    link.rel='noopener noreferrer'
    box.append(link)
  }
  return box
}
async function render(){
  const state=await request('state')
  const {reels,goal,today,categories}=state
  $('#cards').classList.toggle('library-tab',library)
  const completed=reels.filter(r=>r.done===today)
  const {plan}=state
  const rows=library?reels:plan
  $('h1').textContent=library?'Tu biblioteca':'Tu plan de hoy'
  $('#guide').textContent=library?'Busca, filtra y edita tus videos.':'Elige un video para practicar hoy.'
  $('#today').classList.toggle('active',!library)
  $('#library').classList.toggle('active',library)
  $('#stats').textContent=sessionProgress(completed.length,goal)+(completed.length>=goal?'':' hoy · '+reels.filter(r=>r.done).length+' de '+reels.length+' en total')
  updateGoal(goal)
  const cards=$('#cards')
  const save=async(op,data)=>{await request(op,data);await render()}
  if(library && view){view.update(state);return}
  cards.replaceChildren()
  if(library){view=libraryView(cards,state,card,save,{request,refresh:async()=>{view=null;await render()}});return}
  view=null
  cards.append(priorityPanel(state,(op,data)=>action(()=>request(op,data))()))
  for(const row of rows) cards.append(card(row,categories,today))
  if(!rows.length) {
    const empty=element('div','')
    empty.className='card empty'
    empty.append(uiIcon('video'),element('h2',reels.length?'¡Estás al día!':'Tu primer video'),
      element('p',reels.length?'Consulta tus notas en Biblioteca.':'Prueba ejemplos o importa enlaces.'))
    $('#cards').append(empty)
  }
}
const updateGoal=goalControl(3,n=>action(()=>request('goal',{goal:n}))())
decorateNav()
$('#library').onclick=action(()=>{library=true})
$('#today').onclick=action(()=>{library=false})
$('#examples').onclick=action(async()=>{await request('examples');library=false})
$('#reset').onclick=async()=>{
  if(confirm('¿Borrar la biblioteca, notas y progreso de esta demo?')) await action(async()=>{await request('reset');view=null})()
}
$('#add').onclick=async()=>{
  try{
    openImport(await request('state'),data=>request('manual-import',data),view=>action(()=>{library=view})())
  }catch(e){alertBox.textContent=e.message}
}
action(()=>{})()
