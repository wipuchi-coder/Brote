import {portable,restoration,webDay,isoDay} from './backup.js'
import {batchTarget,priorities,planFor,adjustCompletion,mergedSwaps} from './library-query.js'
import {prepare} from './importer.js'
import {change,reserved,rulesFor} from './categories.js'
import {client} from './data-client.js'
import {classify,fold,defaults,parseExport,pending} from './rules.js'

export const key='brote:web-demo:v1'

const examples=['Python para ordenar listas','Vocabulario en inglés','Diseño con Figma','Pomodoro para estudiar','Recetas de pasta','Ejercicio en casa']
const date=d=>[d.getFullYear(),d.getMonth()+1,d.getDate()].join('-')
function valid(r,list){
  return r && typeof r.url==='string' && parseExport(r.url)[0]?.url===r.url &&
    typeof r.title==='string' && typeof r.note==='string' && list.some(c=>c.name===r.category && c.id===r.categoryId) &&
    typeof r.example==='boolean' && typeof r.done==='string' && /^(?:\d{4}-\d{1,2}-\d{1,2})?$/.test(r.done)
}
export function noteDrafts(){
  const pending=new Map()
  return {
    get:r=>pending.get(r.url)?.note??r.note,
    input(r,note){
      const base=pending.get(r.url)?.base??r.note
      if(note===r.note) pending.delete(r.url)
      else pending.set(r.url,{base,note})
    },
    patch(r,category){
      const draft=pending.get(r.url)
      return {url:r.url,...(category===r.category?{}:{category}),
        ...(draft?{note:draft.note,expectedNote:draft.base}:{})}
    },
    saved({url,note}){
      const draft=pending.get(url)
      if(!draft || note===undefined) return
      if(draft.note===note) pending.delete(url)
      else draft.base=note
    },
    clear:()=>pending.clear()
  }
}

export function webClient(storage,clock=()=>new Date(),locks){
  // Solo se reutiliza la validación si la cadena completa sigue idéntica.
  // Cada operación obtiene un objeto independiente, incluso al fallar una escritura.
  let validated
  // También state puede escribir tareas. Serializar toda lectura-modificación-escritura.
  return client((op,data)=>locks?locks.request(key,()=>run(op,data)):run(op,data))
  async function run(op,data){
    if(op==='reset'){validated=undefined;return storage.removeItem(key)}
    const raw=storage.getItem(key)
    let state
    try {
      state=raw===null?{reels:[],goal:3}:JSON.parse(raw)
      if(state.categories===undefined){
        state.categories=[reserved]
        for(const r of state.reels){
          if(typeof r.category!=='string' || !r.category.trim()) throw Error()
          let c=state.categories.find(c=>c.name===r.category)
          if(!c){
            c={id:'legacy:'+r.category,name:r.category,keywords:Object.hasOwn(defaults,r.category)?defaults[r.category]:''}
            state.categories.push(c)
          }
          r.categoryId=c.id
        }
      }
      if(!state.categories.some(c=>c.id===reserved.id && c.name===pending) ||
        !state.categories.every(c=>typeof c.name==='string' && typeof c.id==='string' && typeof c.keywords==='string') ||
        (raw!==validated && !state.reels.every(r=>valid(r,state.categories))) || !Number.isInteger(state.goal) || state.goal<1 || state.goal>10) throw Error()
    } catch { throw Error('Datos dañados. Puedes restablecer la demo para empezar de nuevo.') }
    validated=raw
    const {reels,categories}=state
    const now=clock()
    const today=date(now)
    const day=isoDay(today)
    if(op==='state'){
      const scheduled=planFor(reels,today,state.goal,state.priorities,state.tasks)
      // Conservar todo el avance, incluso si hay más completados que tarjetas.
      const plan=scheduled.slice(0,state.goal)
      const assigned=new Set((state.tasks||[]).filter(t=>t.day===day).map(t=>t.url))
      const added=scheduled.filter(r=>!assigned.has(r.url)).map(({url})=>({day,url}))
      if(added.length){
        const tasks=(state.tasks||[]).concat(added)
        // La cuota agotada no debe impedir consultar ni exportar la biblioteca.
        try{
          const serialized=JSON.stringify({...state,tasks})
          storage.setItem(key,serialized)
          validated=serialized
          state.tasks=tasks
        }catch{ return {...state,today,plan} }
      }
      return {...state,today,plan}
    }
    let summary
    if(op==='backup') return portable(state)
    if(op==='restore'){
      const local=portable(state)
      const next=await restoration(local,data)
      const previous=new Set(next.reels.filter(r=>r.done && r.done!==day).map(r=>r.url))
      const done=new Set(next.reels.filter(r=>r.done===day).map(r=>r.url))
      let slots=Math.max(0,next.goal-done.size)
      // Al combinar, solo los pendientes locales tienen plaza reservada.
      next.tasks=next.tasks.filter((task,index)=>{
        if(task.day!==day || done.has(task.url)) return true
        if(previous.has(task.url)) return false
        if(data.mode==='merge' && index>=local.tasks.length) return false
        if(!slots) return false
        slots--
        return true
      })
      const recorded=new Set(next.tasks.map(t=>t.day+' '+t.url))
      for(const r of next.reels){
        if(r.done && !recorded.has(r.done+' '+r.url)) next.tasks.push({day:r.done,url:r.url})
      }
      const names=new Map(next.categories.map(c=>[c.id,c.name]))
      const restored={...next,reels:next.reels.map(r=>({...r,category:names.get(r.categoryId),done:webDay(r.done)}))}
      if(data.mode==='merge' && state.swaps){
        const progress=new Map(next.reels.map(r=>[r.url,r.done]))
        const swaps=mergedSwaps(day,state.swaps,url=>progress.get(url))
        if(swaps) restored.swaps=swaps
      }
      if(storage.getItem(key)!==raw) throw Error('La biblioteca cambió. Revisa la copia.')
      const serialized=JSON.stringify(restored)
      try{storage.setItem(key,serialized)}
      catch{throw Error('No se guardó la copia. Revisa el espacio disponible.')}
      validated=serialized
      return {total:restored.reels.length}
    }
    if(op==='priorities'){
      state.priorities=priorities(categories,data.ids)
    } else if(op==='batch'){
      const target=batchTarget(categories,data)
      const selected=new Set(data.urls)
      if(data.name!==undefined) categories.push(target)
      for(const r of reels) if(selected.delete(r.url)){
        r.manual=true
        r.category=target.name
        r.categoryId=target.id
      }
      if(selected.size) throw Error('Actualiza la selección.')
    } else if(op==='manual-import'){
      const known=new Set(reels.map(r=>parseExport(r.url)[0].code))
      const {created,videos,result}=prepare(data.items,categories,code=>known.has(code))
      categories.push(...created)
      for(const {url,title,category,categoryId} of videos)
        reels.push({url,title,category,categoryId,saved:now.getTime(),example:false,note:'',done:''})
      summary=result
    } else if(op==='examples'||op==='import'){
      if(op==='examples') for(const [name,keywords] of Object.entries(defaults)){
        if(!categories.some(c=>fold(c.name)===fold(name))) categories.push(change(categories,{name,keywords}))
      }
      const rules=rulesFor(categories)
      const items=op==='examples'?examples.flatMap((t,i)=>parseExport(t+' https://www.instagram.com/reel/Ejemplo'+i+'/')):data.items
      const seen=new Set(reels.map(r=>r.url))
      for(const {url,title} of items){
        if(seen.has(url)) continue
        seen.add(url)
        const category=classify(title,rules)
        reels.push({url,title,category,categoryId:categories.find(c=>c.name===category).id,example:op==='examples',note:'',done:''})
      }
    } else if(op==='catalog'){
      const next=change(categories,data)
      if(data.id===undefined) categories.push(next)
      else {
        if(data.remove && state.creators) state.creators=state.creators.filter(c=>c.categoryId!==data.id)
        if(data.remove && state.priorities) state.priorities=state.priorities.filter(id=>id!==data.id)
        categories.splice(categories.findIndex(c=>c.id===data.id),1,...(data.remove?[]:[next]))
        for(const r of reels) if(r.categoryId===data.id) Object.assign(r,{category:next.name,categoryId:next.id})
      }
      if(data.reel!==undefined){
        const r=reels.find(r=>r.url===data.reel)
        if(!r || data.id!==undefined) throw Error('Actualiza la biblioteca')
        r.manual=true
        Object.assign(r,{category:next.name,categoryId:next.id})
      }
    } else if(op==='goal') {
      if(!Number.isInteger(data.goal)||data.goal<1||data.goal>10) throw Error('Meta inválida')
      state.goal=data.goal
    } else if(op==='edit'){
      const r=reels.find(item=>item.url===data.url)
      if(!r) throw Error('Actualiza la biblioteca')
      if(data.note!==undefined){
        if(data.expectedNote!==undefined && data.expectedNote!==r.note && data.note!==r.note)
          throw Object.assign(Error('La nota cambió en otra pestaña. Revisa la versión guardada.'),
            {name:'NoteConflict',current:r.note})
        r.note=data.note
      }
      if(data.category!==undefined && r.category!==data.category) r.manual=true
      if(data.category!==undefined) Object.assign(r,{category:data.category,categoryId:categories.find(c=>c.name===data.category)?.id})
      if(data.done!==undefined){
        if(typeof data.done!=='boolean'||(r.done && r.done!==today)) throw Error('Actualiza el plan del día')
        r.done=data.done?today:''
        const history=state.tasks||[]
        const assigned=history.filter(t=>t.day===day).map(t=>t.url)
        const completed=new Set(reels.filter(item=>item.done===today).map(item=>item.url))
        const next=adjustCompletion(day,assigned,completed,r.url,state.goal,state.swaps)
        state.tasks=history.filter(t=>t.day!==day).concat(next.tasks.map(url=>({day,url})))
        state.swaps=next.swaps
      }
    } else throw Error('Operación no disponible')
    if(op==='priorities'||op==='goal') delete state.swaps
    if(state.tasks && (op==='priorities'||op==='goal')){
      const done=new Set(reels.filter(r=>r.done===today).map(r=>r.url))
      let slots=op==='priorities'?0:state.goal-done.size
      state.tasks=state.tasks.filter(t=>t.day!==day||done.has(t.url)||slots-- > 0)
    }
    if(!reels.every(r=>valid(r,categories))) throw Error('Datos inválidos')
    try {
      const serialized=JSON.stringify(state)
      storage.setItem(key,serialized)
      validated=serialized
    }
    catch { throw Error('No se guardaron los cambios. Revisa el espacio y los permisos del navegador.') }
    return summary
  }
}
