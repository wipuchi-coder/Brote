import {sessionProgress,libraryView,priorityPanel,goalControl,decorateNav,uiIcon} from './library-ui.js'
import {openImport} from './import-ui.js'
import {pending,creatorIdentity} from './rules.js'
import {request} from './data-local.js'

const $=s=>document.querySelector(s)
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const icons={
  lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 5v2',
  target:'M21 12a9 9 0 1 1-9-9m5 9a5 5 0 1 1-5-5m0 5 9-9m-4 0v4h4',
  bell:'M4 17h16l-2-3V9a6 6 0 1 0-12 0v5zM10 21h4',
  creator:'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 7 0 0 1 16 0',
  plus:'M12 5v14M5 12h14',
  settings:'M3 6h4m4 0h10M3 18h10m4 0h4M3 12h10m4 0h4M11 6a2 2 0 1 1-4 0 2 2 0 0 1 4 0M17 12a2 2 0 1 1-4 0 2 2 0 0 1 4 0M17 18a2 2 0 1 1-4 0 2 2 0 0 1 4 0',
  chat:'M3 21l1.5-5a9 9 0 1 1 3.5 3.5L3 21ZM8 8c0 3 4 7 7 7l1-2-2-1-1 1-2-2 1-1-2-3Z',
  check:'M5 12l5 5L20 7',play:'M7 4v16l12-8z',
  pencil:'M5 15 17 3l4 4L9 19l-6 2zM14 6l4 4'
}
const icon=name=>`<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icons[name]}"/></svg>`
for(const [id,key] of Object.entries({settings:'settings',add:'plus',lock:'lock'})) $('#'+id).insertAdjacentHTML('afterbegin',icon(key))
let view,previousSide
let state, demo=false, library=false, filter='', toastTimer, pairingTimer, revision=0
const dialog=$('dialog')
function notice(text) {
  clearTimeout(toastTimer)
  $('#toast').textContent=text
  $('#toast').hidden=false
  toastTimer=setTimeout(()=>$('#toast').hidden=true,4500)
}
function error(e) {
  if(!$('#panel')) return // Una petición puede terminar mientras se bloquea la pestaña.
  const msg=e.message==='Failed to fetch'?'No hay conexión con Brote. Vuelve a abrir el programa.':e.message
  if(dialog.open) $('#error').textContent=msg
  else notice(msg)
}
async function api(path,data={}) {
  return request(path,{...data,demo})
}
function modal(title,body) {
  $('#heading').textContent=title
  $('#error').textContent=''
  $('#dialogBody').inert=false
  $('#dialogBody').innerHTML=body
  dialog.showModal()
}
$('#close').onclick=()=>dialog.close()
dialog.onclose=()=>{
  clearInterval(pairingTimer)
  const body=$('#dialogBody')
  const closing=dialog.getAnimations().map(animation=>animation.finished)
  if(closing.length){
    body.inert=true
    Promise.allSettled(closing).then(()=>{
      if(!dialog.open) body.replaceChildren()
      body.inert=false
    })
  }else body.replaceChildren()
  refresh()
}
function form(action) {
  $('dialog form').onsubmit=async e=>{
    e.preventDefault()
    const button=e.currentTarget.querySelector('button[type=submit]')
    button.disabled=true
    try { await action();dialog.close() } catch(e) {error(e)} finally {button.disabled=false}
  }
}
function page(showLibrary,topic='') {
  $('#content').classList.toggle('library-tab',showLibrary)
  library=showLibrary;filter=topic;view=null
  render()
}
decorateNav()
$('#today').onclick=()=>page(false)
$('#library').onclick=()=>page(true)
async function toggleDemo() {
  // Solo cambiar el destino de las escrituras después de recibir la biblioteca correcta.
  const target=!demo
  const version=++revision
  try {
    const next=await request('state',{demo:target})
    if(version!==revision || dialog.open) return
    demo=target;state=next;page(false)
  } catch(e){error(e)}
}
$('#exitDemo').onclick=toggleDemo
const shortDate=d=>new Date(d+'T12:00:00')
const color=name=>'c'+(Object.keys(state.rules).indexOf(name)%5)
const option=(value,label,selected)=>`<option value="${esc(value)}" ${selected===value?'selected':''}>${esc(label)}</option>`
const titleOf=r=>r.title || 'Video · '+new URL(r.url).hostname.replace(/^www\./,'')+' · '+(new URL(r.url).searchParams.get('v') || new URL(r.url).pathname.split('/').filter(Boolean).at(-1))
const prompts={
  'Programación':'Prueba el ejemplo y cambia una parte del código.',
  'Idiomas':'Usa una expresión nueva en dos frases propias.',
  'Finanzas':'Haz el cálculo con un ejemplo ficticio.',
  'Diseño y creatividad':'Recrea la técnica con un ejemplo propio.',
  'Cocina':'Anota los ingredientes y el paso más importante.',
  'Bienestar':'Resume la idea y cómo encajaría en tu rutina.',
  'Productividad':'Elige una acción que puedas probar hoy.',
  'Por clasificar':'Mira el video, ponle un título y elige su categoría.'
}
function reel(r,task) {
  return `<article class="card task ${r.done?'done':''}">
    ${!r.done||r.done===state.day?`<button class="check" title="${r.done?'Marcar como pendiente':'Marcar como completado'}" data-done="${r.id}" aria-label="${r.done?'Desmarcar':'Completar'} ${esc(titleOf(r))}" aria-pressed="${!!r.done}">${r.done?icon('check'):''}</button>`:''}
    <div class="body"><div class="meta"><select class="tag quick ${color(r.category)}" data-category="${r.id}" aria-label="Cambiar categoría de ${esc(titleOf(r))}" title="Cambiar categoría">
      ${[...new Set([...Object.keys(state.rules),...state.topics,pending,r.category])].map(n=>option(n,n,r.category)).join('')}<option value="">+ Nueva categoría…</option>
    </select>
      <small>${r.done?'Completado':task?'~5 min':'Pendiente'}</small></div>
      <h3 class="video-title" title="${esc(titleOf(r))}">${esc(titleOf(r))}</h3>
      ${task?'':'<details><summary>Metadatos</summary><p>'+esc([
        r.meta.handle?'Cuenta en el enlace · @'+r.meta.handle:'',
        r.meta.creator?'Posible creador · '+r.meta.creator:'',
        r.meta.tags.map(t=>'#'+t).join(' ')
      ].filter(Boolean).join('\n') || 'Sin datos adicionales')+'</p></details>'}
      ${r.note?`<p>${esc(r.note)}</p>`:task&&!r.done?`<p>${Object.hasOwn(prompts,r.category)?prompts[r.category]:'Explica la idea principal con tus palabras y escribe un ejemplo.'}</p>`:''}
      <div class="actions">${demo?'<small>Ejemplo ficticio</small>':`<a href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">${icon('play')}Ver video</a>`}
      <button data-edit="${r.id}">${icon('pencil')}${r.note?'Editar nota':'Notas y categoría'}</button></div>
    </div></article>`
}
function updateSprout(progress,total){
  const plant=$('.brand .sprout')
  if(!plant) return
  const stage=!progress?'seed':progress===total?'full':progress*2>=total?'tall':'open'
  const previous=plant.dataset.stage
  if(previous===stage) return
  plant.dataset.stage=stage
  if(previous && stage==='full' && matchMedia('(prefers-reduced-motion:no-preference)').matches)
    plant.animate([{scale:1},{scale:1.15},{scale:1}],{duration:560,easing:'ease-in-out'})
}

function render() {
  const {reels,week,day,tasks,goal}=state
  const done=reels.filter(r=>r.done).length
  const plan=tasks.map(id=>reels.find(r=>r.id===id))
  const progress=plan.filter(r=>r.done).length
  updateSprout(progress,plan.length)
  const counts=new Map()
  for(const r of reels) counts.set(r.category,(counts.get(r.category)||0)+1)
  $('#demoBar').hidden=!demo
  $('#mode').textContent=demo?'Ejemplos':state.temporaryLibrary?'Temporal · se borra al cerrar':'Biblioteca en este PC'
  $('#persist').hidden=demo || !state.canPersist || !state.temporaryLibrary
  $('#persist').onclick=async()=>{
    if(!confirm('¿Guardar videos, notas, reglas y progreso en la carpeta local de Brote sin cifrado propio? No se guardan las credenciales de WhatsApp ni se reemplaza una biblioteca existente.')) return
    try {
      await api('persist',{confirmed:true})
      await refresh()
      notice('Biblioteca guardada en este PC')
    } catch(e){error(e)}
  }
  $('#connect').hidden=demo
  const connection=state.status==='Sin conectar'?'Conectar WhatsApp':'WhatsApp · '+state.status
  $('#connect').title=connection
  $('#connect').setAttribute('aria-label',connection)
  $('#connect').innerHTML=icon('chat')+(state.status==='Sin conectar'?'':'<span>'+esc(connection)+'</span>')
  $('#date').textContent=shortDate(day).toLocaleDateString('es-CO',{weekday:'long',day:'numeric',month:'long'})
  $('#title').textContent=library?'Tu biblioteca':'Tu plan de hoy'
  $('#guide').textContent=library?'Busca, filtra y edita tus videos.':'Elige un video para practicar hoy.'
  $('#today').classList.toggle('active',!library)
  $('#library').classList.toggle('active',library)
  const weekCard=`<div class="card"><h2>Últimos 7 días</h2>
    <div class="week">${week.map(d=>`<div>${shortDate(d.date).toLocaleDateString('es-CO',{weekday:'short'}).slice(0,1).toUpperCase()}
      <span class="${d.date===day?'current':''} ${d.count?'studied':''}" title="${d.date} · ${d.count} completados">${d.count}</span></div>`).join('')}</div>
    <div class="row stat"><span>Tareas completadas</span><b>${week.reduce((n,d)=>n+d.count,0)}</b></div></div>`
  const topicColors=new Map(state.categories.filter(c=>counts.has(c.name) && c.name!==pending).map((c,i)=>[c.name,i%12]))
  const topics=`<div class="card topics"><h2>Temas guardados</h2>${[...counts].sort((a,b)=>b[1]-a[1]).map(([name,n])=>
    `<button class="topic" data-topic="${esc(name)}"><i class="${color(name)}" data-tone="${topicColors.get(name)??'pending'}"></i>${esc(name)}<small>${n}</small></button>`).join('')}</div>`
  const hint=`<div class="card hint"><h2>Tip de importación</h2><p>Al pegar un enlace manualmente incluye <b>#inglés</b> o <b>#python</b>. Desde WhatsApp y TXT solo se guardan enlaces. Asigna el tema en Biblioteca.</p></div>`
  let main=''
  if(library) main=''
  else if(plan.length) {
    main=`<div class="card progress"><div class="row"><h2>${progress===plan.length?'¡Plan completado!':'Sesión de estudio'}</h2><b>${sessionProgress(progress,goal)}</b></div>
    <div class="session-meter" role="progressbar" aria-label="Tareas completadas" aria-valuemin="0" aria-valuenow="${progress}" aria-valuemax="${plan.length}"><span></span></div>
    <small>${progress===plan.length?'Mañana tendrás una nueva selección si quedan pendientes.':(plan.length-progress)*5+' min aprox. por completar · Mira, practica y toma notas'}</small></div>
    ${plan.map(r=>reel(r,true)).join('')}`
  } else {
    main=`<div class="card empty">${uiIcon('video').outerHTML}<h2>${reels.length?'¡Estás al día!':'Guarda tu primer video'}</h2>
    <p>${reels.length?'Consulta tus notas en Biblioteca.':'Pega un enlace o importa un chat.'}</p>
    <div class="actions"><button class="primary" id="import">${icon('plus')}Importar enlaces</button>
    ${demo?'':'<button class="outline" id="demo">Probar con ejemplos</button>'}</div></div>`
  }
  const side=`<div class="card goal"><div class="row"><h2>${icon('target')} Meta diaria</h2><button class="link" id="change" aria-label="Ajustar meta diaria">Ajustar</button></div>
    <div class="stepper" role="group" aria-label="Meta diaria">
      <button data-step="-1" aria-label="Quitar una tarea" ${goal<=1?'disabled':''}>−</button>
      <output>${goal} ${goal===1?'tarea':'tareas'}</output>
      <button data-step="1" aria-label="Añadir una tarea" ${goal>=10?'disabled':''}>+</button>
    </div><small>~${goal*5} min diarios</small></div>${weekCard}${counts.size?topics:''}${hint}
    ${reels.length?`<small>${reels.length} en la biblioteca · ${done} ${done===1?'completado':'completados'}</small>`:''}`
  if(library && view){
    view.update(state)
    if(previousSide!==side) $('#content aside').innerHTML=side
    previousSide=side
    return
  }
  const previous=$('.session-meter')
  const start=previous?previous.getAttribute('aria-valuenow')/previous.getAttribute('aria-valuemax'):0
  $('#content').innerHTML='<section>'+main+'</section><aside>'+side+'</aside>'
  const meter=$('.session-meter span')
  if(meter){
    const end=progress/plan.length
    meter.style.transform='scaleX('+end+')'
    if(start!==end && matchMedia('(prefers-reduced-motion:no-preference)').matches)
      meter.animate([{transform:'scaleX('+start+')'},{transform:meter.style.transform}],{duration:210,easing:'ease-out'})
  }
  const section=$('#content section')
  if(library){
    previousSide=side
    view=libraryView(section,state,r=>{
      const template=document.createElement('template')
      template.innerHTML=reel(r,false)
      return template.content.firstElementChild
    },async(op,data)=>{await api(op,data);await refresh();notice('Cambios guardados')},{
      request:api,refresh:async()=>{await refresh();page(true)}
    },filter)
  }else{
    section.prepend(priorityPanel(state,async(op,data)=>{
      try {await api(op,data);await refresh();notice('Prioridades guardadas')}
      catch(e){error(e)}
    }))
  }
}
async function refresh() {
  const version=++revision
  try {
    const next=await api('state')
    if(version!==revision) return
    if(!library && JSON.stringify(next)===JSON.stringify(state)) return
    state=next

    render()
  } catch(e){ error(e) }
}
$('#content').onchange=async e=>{
  const select=e.target
  if(!select.dataset.category) return
  const r=state.reels.find(row=>row.id===Number(select.dataset.category))
  select.disabled=true
  try {
    if(!select.value){
      select.value=r.category
      const name=prompt('Nombre de la nueva categoría')
      if(!name) return
      await api('catalog',{name,reel:r.id,previous:r.category,manual:r.manual})
    } else await api('category',{id:r.id,category:select.value,previous:r.category,manual:r.manual})
    notice('Categoría manual guardada')
  } catch(err){select.value=r.category;error(err)}
  finally {select.disabled=false;await refresh()}
}
$('#content').onclick=async e=>{
  const btn=e.target.closest('button')
  if(!btn) return
  const {done,edit,topic}=btn.dataset
  if(btn.id==='demo') toggleDemo()
  if(btn.id==='import') add()
  if(btn.id==='change') chooseGoal()
  if(btn.dataset.step){
    const controls=btn.parentElement
    controls.inert=true
    try {
      await saveGoal(state.goal+Number(btn.dataset.step))
      await refresh()
      if(!controls.isConnected && document.activeElement===document.body)
        document.querySelector('[data-step="'+btn.dataset.step+'"]:enabled')?.focus({preventScroll:true})
    } catch(e){error(e)} finally {controls.inert=false}
  }

  if(topic) page(true,topic)
  if(edit) editReel(state.reels.find(r=>r.id===Number(edit)))
  if(done) {
    const r=state.reels.find(r=>r.id===Number(done))
    btn.disabled=true
    try {
      await api('edit',{id:r.id,done:!r.done})
      await refresh()
      if(!r.done){
        document.querySelectorAll('.check[aria-pressed=true]').forEach(check=>{
          if(check.dataset.done===String(r.id)) check.classList.add('just-done')
        })
        notice('¡Una idea más aprendida!')
      }
    } catch(e){btn.disabled=false;error(e)}
  }
}
function editReel(r) {
  const categories=new Set([...Object.keys(state.rules),...state.topics,pending,r.category])
  const creator=creatorIdentity(r.meta)
  const previous=state.creators.find(p=>p.key===creator?.key)?.category || ''
  const ref=creator && {key:creator.key,previous}
  modal('Notas y categoría',`<form><label>Título<input id="name" maxlength="240" value="${esc(r.title)}" placeholder="¿Qué enseña este video?"></label>
    <label>Categoría<select id="category">${option('','Automática · '+r.category,r.manual?r.category:'')}${[...categories].map(n=>option(n,n,r.manual?r.category:'')).join('')}<option data-new>+ Nueva categoría…</option></select></label>
    <small>Con Automática, al guardar el título se aplican primero tus reglas y después el diccionario temático local.</small>
    ${creator?`<fieldset class="pref"><legend>${esc(creator.label)}</legend>
      <p>${r.meta.handle?'Cuenta identificada en el enlace.':'Nombre inferido de la vista previa. Puede coincidir con otras cuentas. Solo se usará cuando falte la cuenta en la URL.'}</p>
      <p>${previous?'Preferencia actual · '+esc(previous):'Sin preferencia guardada'}</p>
      <label><input id="remember" type="checkbox"> Recordar esta categoría para enlaces nuevos</label>
      <button class="outline" type="button" id="future">Guardar solo para futuros enlaces</button>
      <p>Este botón conserva el título, las notas y la categoría del enlace actual. Descarta las ediciones del formulario.</p>
      </fieldset>`:'<p>Sin creador identificable. Solo puedes editar este enlace.</p>'}
    <label>Mi aprendizaje<textarea rows="5" id="note" maxlength="3000" placeholder="¿Qué aprendí y cómo lo aplicaré?">${esc(r.note)}</textarea></label>
    <button type="submit" class="primary">Guardar cambios</button></form>`)
  const picker=$('#category')
  let previousValue=picker.value
  picker.addEventListener('change',async()=>{
    if(!picker.selectedOptions[0]?.hasAttribute('data-new')){previousValue=picker.value;return}
    picker.value=previousValue
    const name=prompt('Nombre de la nueva categoría')?.trim()
    if(!name) return
    try {
      await api('catalog',{name})
      picker.add(new Option(name,name,true,true),picker.length-1)
      picker.value=previousValue=name
      picker.dispatchEvent(new Event('change'))
    } catch(e){error(e)}
  })
  if(creator){
    const sync=()=>{
      const value=$('#category').value
      const blocked=!value || value===pending
      $('#remember').disabled=$('#future').disabled=blocked
      if(blocked) $('#remember').checked=false
    }
    $('#category').onchange=sync
    sync()
    $('#future').onclick=async()=>{
      try{
        await api('preference',{...ref,id:r.id,category:$('#category').value})
        dialog.close()
        notice('Preferencia guardada sin modificar el enlace')
      }catch(e){error(e)}
    }
  }
  form(async()=>{await api('edit',{id:r.id,title:$('#name').value,category:$('#category').value,note:$('#note').value,remember:$('#remember')?.checked?ref:null});notice('Cambios guardados')})
}
function add(){
  openImport(state,data=>api('manual-import',data),async view=>{
    await refresh()
    page(view)
  })
}
$('#add').onclick=add
async function saveGoal(goal){
  await api('goal',{goal})
  notice('Meta actualizada')
}
function chooseGoal() {
  modal('Tu meta diaria',`<form><label for="goal">¿Cuántas tareas quieres hacer cada día?</label>
  <div class="stepper">
    <button type="button" class="outline" id="less" aria-label="Quitar una tarea">−</button>
    <input id="goal" type="number" min="1" max="10" readonly>
    <button type="button" class="outline" id="more" aria-label="Añadir una tarea">+</button>
  </div><output for="goal" id="estimate"></output>
  <p>Se ajustará el plan de hoy. Las tareas terminadas se conservan y los videos pendientes siguen en tu biblioteca.</p>
  <button type="submit" class="primary">Actualizar mi plan</button></form>`)
  goalControl(state.goal)
  form(()=>saveGoal(Number($('#goal').value)))
}
function settings() {
  modal('Ajustes de estudio',`<form class="preferences">
  <button class="outline" type="button" id="adjust">${icon('target')}Ajustar meta diaria</button>
  <p>Elige cuántas tareas hacer al día. Meta actual · ${state.goal}</p>
  ${demo?'':`<label>${icon('bell')}Recordatorio diario<input type="time" id="reminder" value="${esc(localStorage.getItem('reminder')||'')}"></label>
  <p>Deja el panel abierto para recibir el aviso en este navegador. Borra la hora para desactivarlo.</p>`}
  <details class="pref"><summary>${icon('creator')}Categorías por creador (<span>${state.creators.length}</span>)</summary>
    <p>Los videos nuevos de cada creador usan su categoría guardada antes de aplicar palabras clave. Puedes cambiarla en Notas y categoría.</p>
    ${state.creators.map((p,i)=>`<div class="row"><span>${esc(p.label)} → ${esc(p.category)}</span><button type="button" class="link" data-forget="${i}">Dejar de recordar</button></div>`).join('')}
  </details>
  <p>En Biblioteca puedes editar las categorías y sus palabras clave.</p>
  <button class="primary" type="submit">Guardar ajustes</button></form>`)
  $('#adjust').onclick=()=>{dialog.addEventListener('close',chooseGoal,{once:true});dialog.close()}
  for(const button of dialog.querySelectorAll('[data-forget]')){
    const pref=state.creators[Number(button.dataset.forget)]
    button.onclick=async()=>{
      if(!confirm('¿Dejar de recordar la categoría de '+pref.label+'?')) return
      try{
        await api('preference',{key:pref.key,previous:pref.category,category:null})
        button.closest('.row').remove()
        dialog.querySelector('.pref summary span').textContent=dialog.querySelectorAll('[data-forget]').length
      }catch(e){error(e)}
    }
  }
  form(async()=>{
    const reminder=$('#reminder')?.value
    if(reminder && (!('Notification' in window) || await Notification.requestPermission()!=='granted'))
      throw Error('Este navegador no permite avisos. Borra la hora o habilita las notificaciones de Brote.')
    if(!demo) localStorage.setItem('reminder',reminder || '')
    notice('Ajustes guardados')
  })
}
$('#settings').onclick=settings
$('#connect').onclick=()=>{
  modal('Conectar WhatsApp',`<p><b>Brote local</b> inicia sin conexión a WhatsApp. Puedes pegar enlaces o importar un TXT sin credenciales.</p>
    <p><b>Brote conectado</b> guarda los enlaces de video del chat contigo mismo. ${state.autoTopics?'Clasifica cada enlace con el título y la descripción de su vista previa verificada, sin guardar esos textos. Si no hay señales suficientes, queda por clasificar. Pulsa la categoría para cambiarla.':'Puedes asignar el tema en Biblioteca.'}</p>
    <p>Baileys es un cliente no oficial. Usarlo puede implicar restricciones de cuenta. El dispositivo vinculado puede recibir datos de otros chats. ${state.temporaryAuth?'Las claves de esta versión se mantienen en memoria hasta cerrar el programa. Desvincula el dispositivo en tu teléfono al terminar.':'Puede guardar claves e identificadores en este PC.'} Puede reconectarse mientras el programa siga abierto.</p>
    <p>Para vincularlo, abre WhatsApp en el teléfono, entra en <b>Dispositivos vinculados</b> y elige <b>Vincular un dispositivo</b>. Escanea el QR aquí y mantenlo en privado.</p>
    <section hidden id="anchorHelp" role="status">
      <h3>Un último paso para importar tus videos</h3>
      <p>En WhatsApp, abre el chat contigo mismo y envíate esta palabra desde el teléfono.</p>
      <strong>Brote</strong>
      <b>Esperando tu mensaje…</b>
      <p>En cuanto llegue, la búsqueda continuará sola. Puedes detenerla más abajo.</p>
    </section>
    <p id="importConsent" hidden>Al vincular, Brote buscará automáticamente los videos del historial disponible de tu chat personal y recibirá los nuevos. Puedes detener la búsqueda.</p>
    <img hidden id="qr" alt="Código de vinculación"><b id="connection"></b><button id="pair" class="primary" disabled>Consultando estado…</button>
    <section id="history" class="pref" hidden>
      <h3>Enlaces de tu chat personal</h3>
      <span id="received"></span><p id="progressHistory"></p>
      <p>Los videos nuevos llegan automáticamente mientras estés conectado. ${state.autoTopics?'La búsqueda inicial es automática.':'Para traer los anteriores, inicia la búsqueda.'} WhatsApp puede entregar solo parte del historial.</p>
      <button id="previous" class="outline" disabled>Importar todo el historial disponible</button>
      <small id="resultHistory" role="status"></small>
      <button id="manualImport" class="link">Importar desde un TXT</button>
    </section>
    <p>Bloquear, recargar o cerrar la pestaña solicita pausar WhatsApp. Para revocar el acceso, desvincula el dispositivo desde el teléfono.</p>`)
  $('#manualImport').onclick=()=>{dialog.addEventListener('close',add,{once:true});dialog.close()}
  $('#previous').onclick=()=>{
    if($('#previous').dataset.running==='true') return poll('cancelHistory')
    if(confirm('¿Buscar todos los enlaces disponibles de tu chat personal en lotes de hasta 50 mensajes? WhatsApp puede entregar contenido completo. Brote guarda los enlaces compatibles con sus categorías. Puedes detener la búsqueda en cualquier momento.')) poll('searchAll')
  }
  let busy=false
  async function poll(action) {
    if(busy || !$('#pair')) return
    busy=true
    $('#previous').disabled=true
    try {
      $('#error').textContent=''
      const info=await api('whatsapp',{action,confirmed:action==='searchAll'||action==='startImport'})
      if(!$('#pair')) return
      const waiting=!!info.waitingForAnchor
      const showHelp=waiting && $('#anchorHelp').hidden
      $('#anchorHelp').hidden=!waiting
      $('#importConsent').hidden=!state.autoTopics || info.active
      $('#history').hidden=info.status!=='Conectado'
      $('#received').textContent='Videos añadidos en esta conexión · '+(info.added||0)
      $('#progressHistory').textContent='Historial · '+info.historical+' — En directo · '+info.live+' — Última búsqueda · '+info.pages+' lotes y '+info.reviewed+' mensajes propios revisados'
      $('#previous').dataset.running=String(info.searching)
      $('#previous').textContent=info.searching?'Detener búsqueda':'Importar todo el historial disponible'
      $('#resultHistory').hidden=waiting
      $('#resultHistory').textContent=info.historyStatus || 'Listo para buscar. También puedes importar el TXT de tu chat personal.'
      $('#connection').textContent=info.status
      $('#qr').hidden=!info.image
      if(info.image) $('#qr').src=info.image
      else $('#qr').removeAttribute('src')
      if(showHelp) $('#anchorHelp').scrollIntoView({block:'center'})
      if(info.image && !$('#qr').dataset.seen) {
        $('#qr').dataset.seen='yes'
        $('#qr').scrollIntoView({block:'center'})
      }
      $('#pair').textContent=info.active?'Pausar conexión':state.autoTopics?'Vincular e importar mis videos':'Activar recepción de enlaces'
      $('#pair').disabled=false
      $('#pair').onclick=()=>poll(info.active?'stop':state.autoTopics?'startImport':'start')
    } catch(e) {error(e)} finally {busy=false; if($('#previous')) $('#previous').disabled=false}
  }
  poll()
  pairingTimer=setInterval(()=>poll(),2500)
}
async function tick() {
  const reminder=localStorage.getItem('reminder')
  const canNotify=reminder && !demo && 'Notification' in window && Notification.permission==='granted'
  if(dialog.open || (document.hidden && !canNotify)) return
  await refresh()
  if(!canNotify || !state || demo || new Date().toTimeString().slice(0,5)<reminder ||
    localStorage.getItem('notified')===state.day) return
  const left=state.tasks.filter(id=>state.reels.some(r=>r.id===id && !r.done)).length
  if(!left) return
  try {
    const alert=new Notification('Brote · Tu plan de hoy',{body:'Tienes '+left+' '+(left===1?'video pendiente':'videos pendientes')+'. ¿Empezamos?',tag:'brote-diario'})
    alert.onclick=()=>{window.focus();page(false);alert.close()}
    localStorage.setItem('notified',state.day)
  } catch {notice('No se pudo mostrar el recordatorio en este navegador.')}
}
refresh()
setInterval(tick,15000)
document.addEventListener('visibilitychange',()=>{if(!document.hidden && !dialog.open) refresh()})

$('#review').onclick=async()=>{
  const origin=demo
  try {
    const data=await api('preview')
    if(dialog.open || demo!==origin) return
    modal('Centro de clasificación','<div id="reviewPanel"></div>')
    showReview(data)
  } catch(e){error(e)}
}
function showReview({items,counts,total,version,undo}){
  const panel=$('#reviewPanel')
  const selected=new Set()
  const options=[...new Set(items.map(r=>r.suggestion))].sort()
  panel.innerHTML=`
    <p>${demo?'Demostración · ':''}<b>${items.length} sugerencias</b> de ${total} por clasificar · ${counts.ambigua||0} ambiguas · ${counts['débil']||0} débiles · ${counts['sin señal']||0} sin señal${counts.manual?' · '+counts.manual+' manuales':''}</p>
    <p>Revisa las categorías sugeridas.</p>
    <div id="reviewPicker">
      <button type="button" id="evaluate" class="outline">Evaluar recomendaciones anteriores</button>
      <select id="reviewTopic" aria-label="Filtrar recomendaciones">${option('','Todos los temas','')}${options.map(n=>option(n,n,'')).join('')}</select>
      <div class="row"><label><input type="checkbox" id="allVisible"> Seleccionar visibles</label>
      <button class="link" id="clearReview">Limpiar selección</button></div>
      <div id="suggestions"></div>
      <button class="primary" id="applyReview"></button>
      ${undo?`<button class="link" id="undoReview">Deshacer último lote (${undo.count})</button>`:''}
    </div><div id="confirmation" hidden></div>`
  $('#evaluate').onclick=()=>openEvaluation(panel)
  const boxes=$('#suggestions'),all=$('#allVisible'),apply=$('#applyReview')
  let visible=[]
  function sync(){
    const n=visible.filter(r=>selected.has(r.id)).length
    all.disabled=!visible.length
    all.checked=n>0 && n===visible.length
    all.indeterminate=n>0 && n<visible.length
    apply.disabled=!selected.size
    apply.textContent='Revisar selección ('+selected.size+')'
  }
  function draw(){
    const topic=$('#reviewTopic').value
    visible=items.filter(r=>!topic || r.suggestion===topic)
    boxes.innerHTML=visible.map(r=>`<article>
      <label><input type="checkbox" data-id="${r.id}" ${selected.has(r.id)?'checked':''}> ${esc(titleOf(r))}</label>
      <div class="meta"><small>Por clasificar →</small><span class="tag">${esc(r.suggestion)}</span><b>${r.ranking[0].points} pts</b></div>
      <small>${r.ranking[0].evidence.map(e=>esc(e.term||e.source)+' +'+e.points).join(' · ')}</small>
      ${r.ranking.length>1?'<p>También coincide con '+r.ranking.slice(1).map(t=>esc(t.name)+' ('+t.points+')').join(', ')+'</p>':''}
      ${demo?'':`<a class="link" href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">Ver video</a>`}
      </article>`).join('') || '<p>No hay recomendaciones disponibles.</p>'
    sync()
  }
  boxes.onchange=e=>{
    const id=Number(e.target.dataset.id)
    if(e.target.checked) selected.add(id)
    else selected.delete(id)
    sync()
  }
  all.onchange=()=>{
    for(const r of visible) if(all.checked) selected.add(r.id); else selected.delete(r.id)
    draw()
  }
  $('#clearReview').onclick=()=>{selected.clear();draw()}
  $('#reviewTopic').onchange=draw
  function confirmBatch(revert){
    const area=$('#confirmation')
    const chosen=items.filter(r=>selected.has(r.id))
    const count=revert?undo.count:chosen.length
    $('#reviewPicker').hidden=true
    area.hidden=false
    area.innerHTML=`<h3>${revert?'Deshacer':'Aplicar'} · ${count} cambios</h3>
      <p>${revert?'Las categorías del último lote volverán a Por clasificar. Las notas y el progreso se conservarán.':'Las categorías quedarán fijadas como manuales. Se incluyen las selecciones de todos los filtros. Solo podrás deshacer el lote más reciente.'}</p>
      ${revert?'':'<ol>'+chosen.map(r=>'<li>'+esc(titleOf(r))+' → <b>'+esc(r.suggestion)+'</b></li>').join('')+'</ol>'}
      <button class="primary" id="confirmReview">${revert?'Confirmar deshacer':'Confirmar y aplicar'}</button>
      <button id="backReview">Cancelar</button>`
    $('#backReview').onclick=()=>{area.hidden=true;$('#reviewPicker').hidden=false;$('#error').textContent=''}
    $('#confirmReview').onclick=async()=>{
      $('#confirmReview').disabled=$('#backReview').disabled=true
      try {
        const result=await api('review',{confirmed:true,version,...(revert?{action:'undo',key:undo.key}:{action:'apply',ids:[...selected]})})
        if(!panel.isConnected) return
        dialog.close()
        notice((revert?'Cambios deshechos: ':'Categorías actualizadas: ')+result.changed)
      } catch(e){
        if(panel.isConnected){error(e);$('#backReview').disabled=false}
      }
    }
  }
  apply.onclick=()=>confirmBatch(false)
  if(undo) $('#undoReview').onclick=()=>confirmBatch(true)
  draw()
}

async function openEvaluation(panel){
  try {
    const initial=await api('evaluation')
    if(!panel.isConnected) return
    $('#heading').textContent='Evaluar recomendaciones'
    const original=[...panel.childNodes]
    panel.replaceChildren()
    const percent=n=>n===null?'Sin datos':n.toLocaleString('es-CO',{style:'percent',maximumFractionDigits:2})
    let index=0,data=initial
    function draw(){
      const {coverage:c,summary:s,batches,items,key,topics}=data
      const item=items?.[index]
      panel.innerHTML=`<button class="link" id="returnReview">← Volver a clasificar</button>
        <p>Cobertura de la biblioteca · <b>${c.classified} de ${c.total} (${percent(c.ratio)})</b></p>
        ${!item?'<p>Aún no hay lotes de recomendaciones aplicadas para evaluar.</p>':`
        <select id="batchSelect" aria-label="Lote de recomendaciones">${batches.map((b,i)=>option(b.key,'Lote '+(batches.length-i)+' · '+b.count+' recomendaciones',key)).join('')}</select>
        <div class="card progress">
          <div class="row"><b>Precisión ${s.precision===null?'pendiente':percent(s.precision)}</b><span>${s.judged} de ${s.total} evaluadas</span></div>
          <progress value="${s.judged}" max="${s.total}"></progress>
          <small>Aciertos ${s.correct} · Errores ${s.wrong} · Dudas ${s.unsure} · Sin revisar ${s.left}</small>
          <p>Precisión = aciertos / (aciertos + errores). Las dudas quedan fuera del cálculo.</p>
        </div>
        <details><summary>Resultados por categoría</summary>${topics.map(t=>`<p>${esc(t.name)} · ${t.correct} aciertos de ${t.judged} evaluadas · ${percent(t.precision)}</p>`).join('')}</details>
        <div class="row"><button id="prevItem" ${index===0?'disabled':''}>← Anterior</button><b>${index+1} / ${s.total}</b><button id="nextItem" ${index===items.length-1?'disabled':''}>Siguiente →</button></div>
        <h3>${esc(titleOf(item))}</h3>
        <p>Sugerencia original · <b>${esc(item.suggestion)}</b> ${demo?'':`<a href="${esc(item.url)}" class="link" target="_blank" rel="noopener noreferrer">Ver video</a>`}</p>
        <p>¿Fue acertada? Tu valoración se guarda sin cambiar la categoría.</p>
        <div class="actions" id="ratings">${[['yes','Acertada'],['no','Incorrecta'],['unsure','Tengo dudas']].map(([v,label])=>
          `<button class="${item.vote===v?'active':'outline'}" aria-pressed="${v===item.vote}" data-vote="${v}">${label}</button>`).join('')}
          ${item.vote?'<button data-vote="">Quitar valoración</button>':''}</div>
        <button class="link" id="unseen" ${s.left?'':'disabled'}>Ir a la próxima sin revisar</button>
        <small role="status" id="rated"></small>`}`
      $('#returnReview').onclick=()=>{
        $('#heading').textContent='Centro de clasificación'
        panel.replaceChildren(...original)
        $('#error').textContent=''
      }
      if(!item) return
      $('#prevItem').onclick=()=>{index--;draw()}
      $('#nextItem').onclick=()=>{index++;draw()}
      $('#unseen').onclick=()=>{
        for(let n=1;n<=items.length;n++){
          const i=(index+n)%items.length
          if(!items[i].vote){index=i;draw();break}
        }
      }
      async function load(action,payload){
        panel.inert=true
        $('#error').textContent=''
        try{
          const result=await api(action,payload)
          if(!panel.isConnected) return
          data=result
          if(action==='evaluation') index=0
          draw()
          if(action==='vote') $('#rated').textContent='Valoración guardada'
        }catch(e){if(panel.isConnected) error(e)}
        finally{panel.inert=false}
      }
      $('#batchSelect').onchange=e=>load('evaluation',{key:e.target.value})
      for(const btn of panel.querySelectorAll('[data-vote]')){
        btn.onclick=()=>load('vote',{key,id:item.id,value:btn.dataset.vote||null,previous:item.vote})
      }
    }
    draw()
  }catch(e){error(e)}
}
