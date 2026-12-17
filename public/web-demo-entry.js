import {manager} from './categories.js'
import {webClient} from './data-web.js'
import {parseExport,linksOnly} from './rules.js'

const $=s=>document.querySelector(s)
const alertBox=$('[role=alert]')
let library=false
const request=(...args)=>webClient(window.localStorage)(...args)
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
function card(r,categories){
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
    await action(()=>request('catalog',{name,reel:r.url,note:note.value}))()
  }
  const note=element('textarea','')
  note.placeholder='¿Qué aprendiste?'
  note.setAttribute('aria-label','Mi aprendizaje')
  note.value=r.note
  note.maxLength=3000
  const save=element('button','Guardar nota y categoría')
  save.className='outline'
  const done=element('button',r.done?'✓ Completado · Desmarcar':'Completar actividad')
  done.className='primary'
  const edit=extra=>request('edit',{url:r.url,note:note.value,category:category.value,...extra})
  save.onclick=action(()=>edit({}))
  done.onclick=action(()=>edit({done:!r.done}))
  box.append(element('h3',r.title||r.url),category,note,save,done)
  if(r.example) box.append(element('small','Ejemplo ficticio'))
  else {
    const link=element('a','Ver vídeo ↗')
    link.href=r.url
    link.target='_blank'
    link.rel='noopener noreferrer'
    box.append(link)
  }
  return box
}
async function render(){
  const {reels,goal,today,categories}=await request('state')
  const completed=reels.filter(r=>r.done===today)
  const plan=[...completed,...reels.filter(r=>!r.done)].slice(0,Math.max(goal,completed.length))
  const rows=library?reels:plan
  $('h1').textContent=library?'Tu biblioteca':'Tu plan de hoy'
  $('#today').classList.toggle('active',!library)
  $('#library').classList.toggle('active',library)
  $('#stats').textContent=completed.length+' de '+goal+' hoy · '+reels.filter(r=>r.done).length+' de '+reels.length+' en total'
  $('#goal').value=goal
  const cards=$('#cards')
  cards.replaceChildren()
  if(library) cards.append(manager(categories,data=>action(()=>request('catalog',data))()))
  let offset=0
  function more(){
    for(const row of rows.slice(offset,offset+40)) cards.append(card(row,categories))
    offset+=40
    if(offset<rows.length){
      const next=element('button','Mostrar más')
      next.onclick=()=>{next.remove();more()}
      cards.append(next)
    }
  }
  more()
  if(!rows.length) {
    const empty=element('div','')
    empty.className='card empty'
    empty.append(element('h2',reels.length?'¡Estás al día!':'Convierte tus vídeos en un plan de estudio'),
      element('p','Prueba con seis ejemplos o importa tus enlaces para empezar.'))
    $('#cards').append(empty)
  }
}
for(let i=1;i<=10;i++) $('#goal').add(new Option(i,i))
$('#goal').onchange=action(()=>request('goal',{goal:Number($('#goal').value)}))
$('#library').onclick=action(()=>{library=true})
$('#today').onclick=action(()=>{library=false})
$('#examples').onclick=action(async()=>{await request('examples');library=false})
$('#reset').onclick=async()=>{
  if(confirm('¿Borrar la biblioteca, notas y progreso de esta demo?')) await action(()=>request('reset'))()
}
$('#add').onclick=action(async()=>{
  const file=$('#file').files[0]
  if(file && (file.size>32*1024*1024 || !/\.txt$/i.test(file.name))) throw Error('Elige un TXT de hasta 32 MB.')
  const items=[...parseExport($('#links').value),...linksOnly(file?await file.text():'')]
  if(!items.length) throw Error('No se encontraron enlaces compatibles.')
  await request('import',{items})
  $('#links').value=$('#file').value=''
  library=true
})
action(()=>{})()
