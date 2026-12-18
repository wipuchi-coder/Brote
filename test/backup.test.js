import test from 'node:test'
import assert from 'node:assert/strict'
import {portable,seal,verify,validate,combine,digest,isoDay,webDay} from '../public/backup.js'
import {reserved} from '../public/categories.js'

const url='https://www.instagram.com/reel/Prueba01/'
function sample(){
  return portable({goal:3,priorities:['art'],categories:[reserved,{id:'art',name:'Arte',keywords:'dibujo'}],
    reels:[{url,title:'Clase',note:'Nota',categoryId:'art',done:'2026-2-3',manual:1}],
    tasks:[{day:'2026-02-03',url}],creators:[{key:'ig:aula',label:'@aula',categoryId:'art'}]})
}
test('JSON viaja con la misma huella',async()=>{
  const data=sample()
  const file=await seal(data)
  assert.equal(file.format,'brote-backup-v1')
  assert.match(file.sha256,/^[a-f0-9]{64}$/)
  assert.deepEqual(await verify(JSON.parse(JSON.stringify(file))),data)
})
test('fecha local de ida y vuelta sin UTC',()=>assert.equal(webDay(isoDay('2026-1-9')),'2026-1-9'))
test('solo campos de biblioteca permitidos',()=>{
  const data=sample()
  data.session='dato omitido'
  data.reels[0].token='dato omitido'
  data.categories[0].secret='dato omitido'
  data.creators[0].cookie='dato omitido'
  assert.ok(!JSON.stringify(portable(data)).includes('dato omitido'))
})
for(const [label,mutate] of [
  ['versión',f=>f.format='v2'],['fecha',f=>f.createdAt='ayer'],['huella',f=>f.sha256='0'],
  ['nota alterada',f=>f.data.reels[0].note='Cambio'],['campo extra',f=>f.settings={}]]){
  test('rechaza sobre con '+label,async()=>{
    const file=await seal(sample())
    mutate(file)
    await assert.rejects(verify(file))
  })
}
for(const [label,mutate] of [
  ['meta cero',d=>d.goal=0],['meta decimal',d=>d.goal=3.5],['meta alta',d=>d.goal=11],
  ['prioridad obsoleta',d=>d.priorities=['x']],['prioridad repetida',d=>d.priorities.push('art')],
  ['categoría reservada ausente',d=>d.categories.shift()],['nombre reservado alterado',d=>d.categories[0].name='Otra'],
  ['categoría repetida',d=>d.categories.push(d.categories[1])],
  ['nombre equivalente',d=>d.categories.push({id:'b',name:'Árte',keywords:''})],
  ['palabras extensas',d=>d.categories[1].keywords='x'.repeat(601)],
  ['URL insegura',d=>d.reels[0].url='javascript:void(0)'],['URL sin normalizar',d=>d.reels[0].url+='?utm=x'],
  ['vídeo duplicado',d=>d.reels.push(d.reels[0])],['categoría huérfana',d=>d.reels[0].categoryId='z'],
  ['día inexistente',d=>d.reels[0].done='2025-02-29'],['título largo',d=>d.reels[0].title='x'.repeat(241)],
  ['nota larga',d=>d.reels[0].note='x'.repeat(3001)],['marca inválida',d=>d.reels[0].manual='true'],
  ['ejemplo inválido',d=>d.reels[0].example=1],['fecha de alta inválida',d=>d.reels[0].saved=-1],
  ['etiqueta inválida',d=>d.reels[0].tags=['<a>']],['cuenta inválida',d=>d.reels[0].handle='@'],
  ['tarea huérfana',d=>d.tasks[0].url='otra'],['tarea duplicada',d=>d.tasks.push(d.tasks[0])],
  ['creador huérfano',d=>d.creators[0].categoryId='otra'],['preferencia reservada',d=>d.creators[0].categoryId='pending'],
  ['voto sin vídeo',d=>d.reviews.push({key:crypto.randomUUID(),current:true,items:[{url:'otra',suggestion:'Arte',vote:'yes'}]})],
  ['datos de conexión',d=>d.auth={}],['campo extra en vídeo',d=>d.reels[0].cookie='x']
]){
  test('rechaza '+label+' incluso con SHA-256 recalculado',async()=>{
    const file=await seal(sample())
    mutate(file.data)
    const {sha256,...body}=file
    file.sha256=await digest(body)
    await assert.rejects(verify(file))
  })
}
test('combina por nombre y conserva palabras del destino',()=>{
  const a=sample(),b=sample()
  b.categories[1].keywords='otra'
  b.reels[0].note='Otra'
  const merged=combine(a,b)
  assert.equal(merged.conflicts,2)
  assert.deepEqual(merged.data,a)
})
test('ID en conflicto se reasigna junto a las referencias',()=>{
  const a=sample(),b=sample()
  b.categories[1].name='Taller'
  b.tasks=[]
  b.reels[0].url='https://vimeo.com/123456'
  const {data}=combine(a,b)
  validate(data)
  assert.notEqual(data.categories[2].id,'art')
  assert.equal(data.reels[1].categoryId,data.categories[2].id)
})
