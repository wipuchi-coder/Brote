import test from 'node:test'
import assert from 'node:assert/strict'
import {dictionary,scoreTopics} from '../lib/topics.js'
const score=title=>scoreTopics({title})
test('14 temas, palabras completas, acentos y variantes de hashtags',()=>{
  assert.equal(Object.keys(dictionary).length,14)
  assert.equal(score('social digital').status,'sin señal')
  for(const s of ['#InteligenciaArtificial','#inteligencia_artificial','automatizacion','Claude'])
    assert.equal(score(s).suggestion,'IA y automatización')
})
test('no duplicar palabras, fragmentos de expresiones ni etiquetas',()=>{
  assert.equal(score('Claude Claude #claude').ranking[0].points,30)
  assert.equal(score('cursos gratis cursos gratis').ranking[0].points,40)
  assert.equal(score('IA en Instagram: sin datos').status,'sin señal')
})
test('empates, margen insuficiente y palabras generales requieren revisión',()=>{
  assert.equal(score('Python Claude').suggestion,null)
  assert.equal(score('#python Claude').status,'ambigua')
  assert.equal(score('app web').status,'débil')
  assert.equal(score('').status,'sin señal')
  assert.equal(score('Claude prompts Python').suggestion,'IA y automatización')
})
test('respetar categoría manual y puntuar solo señales proporcionadas',()=>{
  const r={title:'Python',category:'Cocina',manual:true,explicitTags:['#inglés'],creatorCategory:'Finanzas'}
  assert.equal(scoreTopics(r).suggestion,'Cocina')
  const result=scoreTopics({...r,manual:false})
  assert.deepEqual(result.ranking.map(x=>x.points),[100,80,20])
  assert.equal(scoreTopics({meta:{tags:['ciberseguridad']}}).suggestion,'Ciberseguridad')
})
