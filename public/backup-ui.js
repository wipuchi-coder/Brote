import {seal,verify,combine,digest,maxBackup} from './backup.js'

function add(parent,tag,text='',cls=''){
  const el=document.createElement(tag)
  el.className=cls
  el.textContent=text
  parent.append(el)
  return el
}
function download(file,prefix){
  const url=URL.createObjectURL(new Blob([JSON.stringify(file)],{type:'application/json'}))
  const link=document.createElement('a')
  link.href=url
  const date=new Date(file.createdAt)
  const localDay=[date.getFullYear(),date.getMonth()+1,date.getDate()].map(n=>String(n).padStart(2,'0')).join('-')
  link.download=prefix+localDay+'.json'
  link.click()
  setTimeout(()=>URL.revokeObjectURL(url),30000)
}
function picker(parent,title){
  const label=add(parent,'label',title)
  const input=add(label,'input')
  input.type='file'
  input.accept='.json,application/json'
  return input
}
async function read(input){
  const f=input.files[0]
  if(!f||f.size>maxBackup||!f.name.toLowerCase().endsWith('.json')) throw Error('Selecciona un archivo JSON de hasta 32 MB.')
  let file
  try{file=JSON.parse(await f.text())}catch{throw Error('No se pudo leer el JSON.')}
  await verify(file)
  return file
}

export function openBackup(request,refresh){
  const dialog=add(document.body,'dialog','','backup')
  dialog.setAttribute('aria-label','Copia de seguridad')
  const close=add(dialog,'button','Cerrar','outline')
  close.onclick=()=>dialog.close()
  dialog.onclose=()=>dialog.remove()
  const body=add(dialog,'div')
  const message=add(dialog,'p','','import-error')
  message.setAttribute('role','alert')
  function run(fn){
    return async()=>{
      message.textContent=''
      dialog.inert=true
      dialog.oncancel=e=>e.preventDefault()
      try{await fn()}
      catch(e){
        message.textContent=e instanceof TypeError?'Formato de copia inválido.':e.message
        message.scrollIntoView({block:'nearest'})
      }
      finally{dialog.inert=false;dialog.oncancel=null}
    }
  }
  add(body,'h2','Copia de seguridad')
  add(body,'p','El JSON incluye enlaces, notas y progreso sin cifrar. Guárdalo en un lugar privado. Solo se incluyen cambios guardados.')
  add(body,'button','Descargar copia de seguridad','primary').onclick=run(async()=>{
    download(await seal(await request('backup')),'Brote-backup-')
  })
  add(body,'h3','Restaurar desde JSON')
  const source=picker(body,'Copia de Brote · hasta 32 MB')
  const preview=add(body,'div')
  source.onchange=run(async()=>{
    preview.replaceChildren()
    const file=await read(source)
    const local=await request('backup')
    const revision=await digest(local)
    const {reels,categories}=file.data
    const {added,duplicates,conflicts}=combine(local,file.data)
    add(preview,'h3','Vista previa')
    add(preview,'small',new Date(file.createdAt).toLocaleString('es')+' · SHA-256 verificado')
    add(preview,'p','Vídeos '+reels.length+' · Completados '+reels.filter(r=>r.done).length+' · Categorías '+categories.length+' (incluye Por clasificar)')
    add(preview,'p','Nuevos '+added+' · Duplicados '+duplicates+' · Conflictos '+conflicts)
    const mode=add(preview,'select')
    mode.setAttribute('aria-label','Modo de restauración')
    mode.add(new Option('Combinar','merge'))
    mode.add(new Option('Reemplazar biblioteca','replace'))
    const details=add(preview,'div')
    const apply=add(preview,'button','','primary backup-apply')
    let prior
    mode.onchange=()=>{
      prior=undefined
      details.replaceChildren()
      message.textContent=''
      const replace=mode.value==='replace'
      apply.disabled=replace
      apply.textContent=replace?'Reemplazar biblioteca':'Combinar bibliotecas'
      if(!replace){
        add(details,'p','Se conservan los vídeos, la meta, las prioridades y las evaluaciones locales. En duplicados solo se incorpora el avance si el vídeo local sigue pendiente. Los nombres de categoría equivalentes usan tus reglas actuales.')
        return
      }
      add(details,'p','Se sustituirán los '+local.reels.length+' vídeos actuales y sus ajustes. Descarga la copia previa y vuelve a elegirla para verificarla.','import-error')
      const save=add(details,'button','Descargar respaldo previo','outline')
      save.onclick=run(async()=>{
        const backup=await seal(local)
        download(backup,'Brote-previo-')
        details.querySelector('label')?.remove()
        prior=undefined
        apply.disabled=true
        const proof=picker(details,'Verificar respaldo previo')
        proof.onchange=run(async()=>{
          apply.disabled=true
          prior=undefined
          const checked=await read(proof)
          if(checked.sha256!==backup.sha256) throw Error('Elige el respaldo previo que acabas de descargar.')
          prior={createdAt:checked.createdAt,sha256:checked.sha256}
          apply.disabled=false
        })
      })
    }
    mode.onchange()
    apply.onclick=run(async()=>{
      if(!confirm(mode.value==='replace'?'¿Reemplazar toda la biblioteca actual por esta copia?':'¿Combinar con tu biblioteca actual?')) return
      const result=await request('restore',{file,revision,prior,mode:mode.value,confirmed:true})
      body.replaceChildren()
      add(body,'h2','Restauración completada')
      add(body,'p','Vídeos en la biblioteca: '+result.total)
      await refresh()
    })
  })
  dialog.showModal()
}
