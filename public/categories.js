import {pending,fold} from './rules.js'

export const reserved={id:'pending',name:pending,keywords:''}
export const rulesFor=list=>Object.fromEntries(list.filter(c=>c.id!==reserved.id).map(c=>[c.name,c.keywords]))
export function change(list,{id,name,keywords='',remove=false}){
  const current=list.find(c=>c.id===id)
  if(id===reserved.id || (id!==undefined && !current) || (remove && !current))
    throw new RangeError('Actualiza las categorías.')
  if(remove) return reserved
  name=typeof name==='string'?name.trim():''
  if(!fold(name) || name.length>40 || typeof keywords!=='string' || keywords.length>600 ||
    list.some(c=>c!==current && fold(c.name)===fold(name)))
    throw new RangeError('Revisa el nombre, las palabras clave o si la categoría ya existe.')
  return {id:current?.id??crypto.randomUUID(),name,keywords:keywords.trim()}
}

export function manager(list,getReels,save){
  const box=document.createElement('details')
  box.className='card catalog'
  const label=document.createElement('summary')
  label.textContent='Gestionar categorías'
  box.append(label)
  for(const c of [{},...list.filter(c=>c.id!==reserved.id)]){
    const form=document.createElement('form')
    const field=(title,value,max)=>{
      const input=document.createElement('input')
      input.placeholder=title
      input.setAttribute('aria-label',title)
      input.maxLength=max
      input.value=value||''
      const label=document.createElement('label')
      label.textContent=title
      label.append(input)
      form.append(label)
      return input
    }
    const name=field('Nombre de categoría',c.name,40)
    name.required=true
    const words=field('Palabras clave opcionales, separadas por comas',c.keywords,600)
    const button=document.createElement('button')
    button.textContent=c.id?'Guardar':'Crear categoría'
    button.className='primary'
    form.append(button)
    form.onsubmit=e=>{
      e.preventDefault()
      save({id:c.id,name:name.value,keywords:words.value})
    }
    if(c.id){
      const del=document.createElement('button')
      del.className='danger'
      del.type='button'
      del.textContent='Eliminar'
      del.onclick=()=>{
        if(confirm('¿Eliminar '+c.name+'? '+getReels().filter(r=>r.categoryId===c.id).length+' vídeos pasarán a Por clasificar.')) save({id:c.id,remove:true})
      }
      form.append(del)
    }
    box.append(form)
  }
  return box
}
