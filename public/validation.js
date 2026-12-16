import {request} from './access.js'

const $=s=>document.querySelector(s)
const root=$('#center')
const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const labels={pendiente:'Pendientes',aceptada:'Aceptadas',corregida:'Corregidas',rechazada:'Rechazadas'}
const option=(value,name,selected)=>`<option value="${escape(value)}" ${selected===value?'selected':''}>${escape(name)}</option>`
let filter='pendiente',topic='',level='',index=0,poll,timer,busy=false

async function load(path='validation',body={}) {
  if(busy) return
  busy=true
  clearTimeout(poll)
  if(!$('#captureStatus')) root.inert=true
  $('#problem').replaceChildren()
  try {
    const data=await request(path,body)
    if(!root.isConnected) return
    if(data.items?.length) {
      if(path==='decision') {
        const toast=$('#toast')
        toast.textContent=body.decision==='pendiente'?'De vuelta a pendientes':'Decisión guardada · '+body.decision
        toast.hidden=false
        clearTimeout(timer)
        timer=setTimeout(()=>toast.hidden=true,2200)
      }
      review(data)
    } else prepare(data)
  } catch(e) {
    if(!root.isConnected) return
    $('#problem').textContent=e.message==='Failed to fetch'?'Se perdió la conexión con Brote.':e.message
    const retry=document.createElement('button')
    retry.className='link'
    retry.textContent='Actualizar centro'
    retry.onclick=()=>load()
    $('#problem').append(retry)
  } finally {busy=false;root.inert=false}
}

function prepare(data) {
  const reminder='<p>Comprueba en el teléfono que el dispositivo temporal se haya desvinculado al terminar.</p>'
  const cancel='<button id="cancel" class="outline">Cancelar</button>'
  if(data.capture) {
    if(!$('#captureStatus')) root.innerHTML=`<section class="card intro"><h2 id="captureStatus" role="status"></h2>
      <img hidden id="qr" alt="Código QR privado para vinculación temporal">
      <p>No compartas el QR. Bloquear o recargar cancela la búsqueda.</p>${reminder}${cancel}</section>`
    $('#captureStatus').textContent=data.status
    const qr=$('#qr')
    qr.hidden=!data.image
    if(!data.image) qr.removeAttribute('src')
    else if(qr.src!==data.image) qr.src=data.image
    poll=setTimeout(()=>load(),1200)
  } else if(data.draft) {
    const {levels,count,total,key}=data
    root.innerHTML=`<section class="card intro">
      <h2>${count} sugerencias para validar</h2>
      <p>Se localizaron ${total-levels.ausente} de ${total} enlaces. Señal alta en ${levels.alta||0} propuestas y media en ${levels.media||0}.</p>
      ${count!==60||levels.ausente?`<p class="warning">El resultado difiere de la simulación anterior o falta historial. Se esperaban 60 sugerencias. Puedes cancelar y volver a intentar la búsqueda antes de guardar.</p>`:''}
      <p>Se guardará un único lote local sin cifrado propio. Las referencias, categorías, señales del diccionario y decisiones quedan fuera de la biblioteca. Una vez guardado, podrás continuar sin vincular WhatsApp.</p>
      ${reminder}<button id="save" class="primary">Guardar y revisar ${count} sugerencias</button>${cancel}</section>`
    $('#save').onclick=()=>load('save',{key,confirmed:true})
  } else {
    root.innerHTML=`<section class="card intro"><h2>Preparar las sugerencias</h2>
      ${data.notice?`<p class="warning">${escape(data.notice)}</p>`:''}
      <p>La simulación anterior contó 60 sugerencias, pero no guardó los detalles. Vuelve a buscar las tarjetas de tus ${data.total} enlaces en el chat contigo mismo. WhatsApp puede entregar un historial parcial.</p>
      <p>Baileys es un cliente no oficial y puede implicar restricciones de cuenta. El dispositivo puede recibir mensajes completos antes de filtrarlos. Las credenciales permanecen en memoria. No se guardan mensajes ni vistas previas.</p>
      ${reminder}<button class="primary" id="capture">Vincular WhatsApp temporalmente</button></section>`
    $('#capture').onclick=()=>{
      if(confirm('¿Iniciar la vinculación temporal y buscar las tarjetas del chat contigo mismo? Podrás revisar el recuento antes de guardar.')) load('capture',{confirmed:true})
    }
  }
  if($('#cancel')) $('#cancel').onclick=()=>load('cancel')
}

function review({items,topics,demo}) {
  $('#demoBar').hidden=!demo
  const count=decision=>items.filter(i=>i.decision===decision).length
  const done=items.length-count('pendiente')
  const names=[...new Set(items.map(i=>i.topic))].sort((a,b)=>a.localeCompare(b,'es'))
  const list=items.filter(i=>(!filter||i.decision===filter)&&(!topic||i.topic===topic)&&(!level||i.level===level))
  index=Math.min(index,Math.max(0,list.length-1))
  const item=list[index]
  root.innerHTML=`<div class="grid">
    <section>
      <div class="selectors">
        <label>Estado<select id="state">${option('','Todas',filter)}${Object.entries(labels).map(([key,name])=>option(key,name,filter)).join('')}</select></label>
        <label>Tema sugerido<select id="topic">${option('','Todos los temas',topic)}${names.map(n=>option(n,n,topic)).join('')}</select></label>
        <label>Señal<select id="level">${option('','Todas',level)}${option('alta','Alta',level)}${option('media','Media',level)}</select></label>
      </div>
      <article class="card" id="sheet"></article>
    </section>
    <aside class="card">
      <div><div class="eyebrow">Progreso del lote</div>
        <h2>${done} de ${items.length} revisadas</h2>
        <progress max="${items.length}" value="${done}" aria-label="Sugerencias revisadas"></progress>
      </div>
      <div>${Object.entries(labels).map(([key,name])=>`<div class="row statline"><span>${name}</span><b>${count(key)}</b></div>`).join('')}</div>
      <div class="stat">Aceptación entre las revisadas <b>${done?Math.round(100*count('aceptada')/done)+' %':'—'}</b></div>
      <small>La señal indica la fuerza de las coincidencias del diccionario. No expresa una probabilidad de acierto.</small>
    </aside>
  </div>`
  const redraw=()=>review({items,topics,demo})
  function reset(){index=0;redraw()}
  $('#state').onchange=e=>{filter=e.target.value;reset()}
  $('#topic').onchange=e=>{topic=e.target.value;reset()}
  $('#level').onchange=e=>{level=e.target.value;reset()}
  const sheet=$('#sheet')
  if(!item) {
    sheet.innerHTML=`<h2>${done===items.length?'Lote revisado':'Sin resultados con estos filtros'}</h2>
      <p>Puedes consultar y cambiar tus decisiones en cualquier momento.</p>
      <button class="outline" id="all">Ver todas las sugerencias</button>`
    $('#all').onclick=()=>{filter=topic=level='';reset()}
    return
  }
  const {url,title,category,manual,ref,revision,decision,correction}=item
  const id=new URL(url).searchParams.get('v')||new URL(url).pathname.split('/').filter(Boolean).at(-1)
  sheet.innerHTML=`
    <div class="row navigation">
      <button class="outline" id="prev" ${index===0?'disabled':''}>← Anterior</button>
      <b>${index+1} de ${list.length}</b>
      <button class="outline" id="next" ${index+1===list.length?'disabled':''}>Siguiente →</button>
    </div>
    <div><div class="meta"><span class="tag">${escape(item.platform)}</span>
      <span class="tag c2">Señal ${escape(item.level)}</span><span class="tag c3">${escape(decision)}</span></div>
      <h2>${escape(title||'Vídeo · '+id)}</h2>
      <p>En la biblioteca · ${escape(category)}${manual?' (manual)':''}</p>
      ${demo?'':`<a class="link" href="${escape(url)}" target="_blank" rel="noopener noreferrer">Abrir vídeo en el sitio original ↗</a>`}
    </div>
    <div class="proposal"><div class="eyebrow">Tema sugerido</div>
      <h2>${escape(item.topic)}</h2>
      <p>${item.terms.map(escape).join(' · ')}</p>
      <small>${item.points} puntos · ${item.margin===item.points?'único tema con coincidencias':'ventaja de '+item.margin+' sobre la siguiente opción'}</small>
    </div>
    ${correction?`<b>Tu corrección · ${escape(correction)}</b>`:''}
    <div class="actions">
      <button class="primary" id="accept" ${decision==='aceptada'?'disabled':''}>Aceptar</button>
      <button class="outline" id="correct" aria-expanded="false" aria-controls="choose">Corregir</button>
      <button class="outline" id="reject" ${decision==='rechazada'?'disabled':''}>Rechazar</button>
      ${decision==='pendiente'?'':'<button class="link" id="undo">Volver a pendiente</button>'}
    </div>
    <form id="choose" hidden>
      <label>¿Qué tema corresponde?<select required id="replacement">
        ${option('','Elige otra categoría','')}${topics.filter(n=>n!==item.topic).map(n=>option(n,n,'')).join('')}
      </select></label>
      <button type="submit" class="primary">Guardar corrección</button>
    </form>`
  $('#prev').onclick=()=>{index--;redraw()}
  $('#next').onclick=()=>{index++;redraw()}
  const decide=(decision,correction=null)=>load('decision',{ref,revision,decision,correction})
  $('#accept').onclick=()=>decide('aceptada')
  $('#reject').onclick=()=>decide('rechazada')
  if($('#undo')) $('#undo').onclick=()=>decide('pendiente')
  $('#correct').onclick=()=>{
    const form=$('#choose')
    form.hidden=!form.hidden
    $('#correct').setAttribute('aria-expanded',String(!form.hidden))
    if(!form.hidden) $('#replacement').focus()
  }
  $('#choose').onsubmit=e=>{e.preventDefault();decide('corregida',$('#replacement').value)}
}

load()
