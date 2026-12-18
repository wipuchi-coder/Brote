import test from 'node:test'
import assert from 'node:assert/strict'
import {compact,query} from '../public/library-query.js'

const data=Array.from({length:597},(_,i)=>({title:'Lección '+i,url:'https://vimeo.com/'+(10000+i),
  note:i===1?'Música':'',categoryId:i%2?'arte':'pending',done:i%3?'':'2026-01-01'}))
for(const [size,pages,last] of [[12,50,9],[24,25,21],[48,13,21]]){
  test('página inicial de '+size,()=>assert.deepEqual(query(data,{size}).rows,data.slice(0,size)))
  test('página final de '+size,()=>{
    const r=query(data,{size,page:999})
    assert.equal(r.pages,pages)
    assert.equal(r.rows.length,last)
    assert.equal(r.page,pages)
  })
  test('sin saltos ni duplicados al recorrer '+size,()=>{
    const rows=Array.from({length:pages},(_,i)=>query(data,{size,page:i+1}).rows).flat()
    assert.deepEqual(rows,data)
  })
}
for(const [label,params,total] of [
  ['título',{text:'leccion'},597],['URL',{text:'vimeo.com/10000'},1],['nota',{text:'musica'},1],
  ['pendientes',{status:'todo'},398],['completados',{status:'done'},199],
  ['sin categoría',{category:'pending'},299],['combinado',{text:'música',category:'arte',status:'todo'},1],
  ['sin coincidencias',{text:'xxxx'},0]
]) test('filtra '+label,()=>assert.equal(query(data,params).total,total))
test('tamaño por defecto',()=>assert.equal(query(data).rows.length,24))
test('sin página cero',()=>assert.equal(query([],{page:0}).page,1))
test('ajusta página al reducir resultados',()=>assert.equal(query(data,{page:20,text:'música'}).page,1))
test('umbral compacto',()=>assert.deepEqual([100,101].map(n=>compact(n,'auto')),[false,true]))
test('preferencia manual',()=>assert.deepEqual([compact(1,'compact'),compact(597,'cards')],[true,false]))
