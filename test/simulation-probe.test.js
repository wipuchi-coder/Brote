import test from 'node:test'
import assert from 'node:assert/strict'
import {simulationProbe} from '../lib/simulation-probe.js'
import {linksOnly} from '../public/rules.js'

const urls=Array.from({length:113},(_,i)=>'https://www.instagram.com/reel/Prueba'+i+'/')
function add(probe,i,title,description='',matchedText=urls[i]){
  const text='Mensaje privado #finanzas '+urls[i]
  probe.observe({extendedTextMessage:{text,title,description,matchedText}},linksOnly(text))
}
test('113 URL, niveles separados y salida solo agregada',()=>{
  const probe=simulationProbe(urls)
  add(probe,0,'Autor en Instagram','Python Docker')
  add(probe,1,'#Python')
  add(probe,2,'Python cocina')
  add(probe,3,'aprender')
  add(probe,4,'Autor en Instagram')
  add(probe,5,'Python', '',urls[6])
  add(probe,6,'Python')
  add(probe,6,'cocina')
  add(probe,6,'Python')
  add(probe,0,'Python Docker')
  const totals=probe.totals()
  assert.deepEqual(totals.levels,{ausente:106,sinTexto:1,alta:1,media:1,ambigua:1,débil:1,'sin señal':1,conflicto:1})
  assert.deepEqual(totals.topics,{'Programación':{alta:1,media:1}})
  assert.equal(Object.values(totals.levels).reduce((x,y)=>x+y),113)
  assert.doesNotMatch(JSON.stringify(totals),/Mensaje|Autor|Python|Docker|https|Prueba|finanzas/)
})
test('un mensaje sin tarjeta o con varias URL no puntúa y el autor no decide el tema',()=>{
  const probe=simulationProbe(urls)
  const text=urls.slice(0,2).join(' ')
  probe.observe({extendedTextMessage:{text,title:'Python',matchedText:urls[0]}},linksOnly(text))
  probe.observe({conversation:urls[0]},linksOnly(urls[0]))
  add(probe,1,'Python en Instagram','#receta')
  assert.deepEqual(probe.totals().topics,{Cocina:{alta:0,media:1}})
  assert.equal(probe.totals().platforms.Reels.seen,2)
})
