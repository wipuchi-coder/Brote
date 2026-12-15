const form=document.querySelector('#unlock')
const feedback=document.querySelector('#accessError')
const panel=document.querySelector('#panel')
let token,deadline=0,lastActivity=0,closing=false

function send(path,data,session) {
  const headers={'Content-Type':'application/json'}
  if(session) headers.Authorization='Bearer '+session
  return fetch('/'+path,{method:'POST',headers,body:JSON.stringify(data),credentials:'omit',
    redirect:'error',keepalive:path==='logout'})
}
function lock(notify=true) {
  if(closing || !token) return
  closing=true
  const previous=token
  token=undefined
  document.body.replaceChildren('Panel bloqueado. Vuelve a abrir Brote.')
  if(notify) send('logout',{},previous).catch(()=>{})
  location.replace('/')
}
function expired() {
  if(token && Date.now()>=deadline) lock()
  return !token
}
export async function request(path,data) {
  if(expired()) throw Error('Panel bloqueado')
  const response=await send(path,data,token)
  if(response.status===401) lock(false)
  if(expired()) throw Error('Panel bloqueado')
  const result=await response.json()
  if(!response.ok) throw Error(result.error)
  return result
}
function activity(event) {
  if(!event.isTrusted || expired() || Date.now()-lastActivity<10000) return
  const time=lastActivity=Date.now()
  request('activity',{}).then(({remaining})=>{
    if(time===lastActivity) deadline=time+remaining
  }).catch(()=>lock())
}
form.onsubmit=async event=>{
  event.preventDefault()
  const input=document.querySelector('#code')
  const button=form.querySelector('button')
  if(button.disabled) return
  button.disabled=true
  feedback.textContent=''
  const code=input.value
  input.value=''
  try {
    const time=Date.now()
    const response=await send('login',{code})
    const result=await response.json()
    if(!response.ok) {
      feedback.textContent=result.error
      input.focus()
      return
    }
    token=result.token
    deadline=time+result.remaining
    lastActivity=time
    document.querySelector('#lock').onclick=()=>lock()
    for(const name of ['pointerdown','keydown','wheel','touchstart'])
      document.addEventListener(name,activity,{passive:true})
    window.addEventListener('pagehide',()=>{
      if(!token) return
      const previous=token
      token=undefined
      document.body.replaceChildren()
      send('logout',{},previous).catch(()=>{})
    })
    window.addEventListener('pageshow',event=>{if(event.persisted) location.reload()})
    document.addEventListener('visibilitychange',expired)
    setInterval(expired,1000)
    setInterval(()=>{if(!expired()) request('session',{}).catch(()=>lock())},10000)
    await import('./app.js')
    form.hidden=true
    panel.hidden=false
  } catch {
    if(token) lock()
    else feedback.textContent='No se pudo conectar. Comprueba la consola de Brote.'
  } finally {button.disabled=false}
}
