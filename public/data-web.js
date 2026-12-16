import {client} from './data-client.js'
import {classify,defaults,parseExport,pending} from './rules.js'

export const key='brote:web-demo:v1'
const categories=[...Object.keys(defaults),pending]
const examples=['Python para ordenar listas','Vocabulario en inglés','Diseño con Figma','Pomodoro para estudiar','Recetas de pasta','Ejercicio en casa']
const date=d=>[d.getFullYear(),d.getMonth()+1,d.getDate()].join('-')
function valid(r){
  return r && typeof r.url==='string' && parseExport(r.url)[0]?.url===r.url &&
    typeof r.title==='string' && typeof r.note==='string' && categories.includes(r.category) &&
    typeof r.example==='boolean' && typeof r.done==='string' && /^(?:\d{4}-\d{1,2}-\d{1,2})?$/.test(r.done)
}
export function webClient(storage,clock=()=>new Date()){
  return client((op,data)=>{
    if(op==='reset') return storage.removeItem(key)
    const raw=storage.getItem(key)
    let state
    try {
      state=raw===null?{reels:[],goal:3}:JSON.parse(raw)
      if(!state.reels.every(valid) || !Number.isInteger(state.goal) || state.goal<1 || state.goal>10) throw Error()
    } catch { throw Error('Datos dañados. Puedes restablecer la demo para empezar de nuevo.') }
    const {reels}=state
    const today=date(clock())
    if(op==='state') return {...state,today}
    if(op==='examples'||op==='import'){
      const items=op==='examples'?examples.flatMap((t,i)=>parseExport(t+' https://www.instagram.com/reel/Ejemplo'+i+'/')):data.items
      const seen=new Set(reels.map(r=>r.url))
      for(const {url,title} of items){
        if(seen.has(url)) continue
        seen.add(url)
        reels.push({url,title,category:classify(title,defaults),example:op==='examples',note:'',done:''})
      }
    } else if(op==='goal') {
      if(!Number.isInteger(data.goal)||data.goal<1||data.goal>10) throw Error('Meta inválida')
      state.goal=data.goal
    } else if(op==='edit'){
      const r=reels.find(item=>item.url===data.url)
      if(!r) throw Error('Actualiza la biblioteca')
      if(data.note!==undefined) r.note=data.note
      if(data.category!==undefined) r.category=data.category
      if(data.done!==undefined) r.done=data.done?today:''
    } else throw Error('Operación no disponible')
    if(!reels.every(valid)) throw Error('Datos inválidos')
    try { storage.setItem(key,JSON.stringify(state)) }
    catch { throw Error('No se guardaron los cambios. Revisa el espacio y los permisos del navegador.') }
  })
}
