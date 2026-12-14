import test from 'node:test'
import assert from 'node:assert/strict'
import {extract,pending} from '../public/rules.js'
import {Library} from '../lib/store.js'

const url='https://www.instagram.com/reel/AbC_1/'
test('normalización idempotente sin rastreo ni confusión de identificadores',()=>{
  const [r]=extract('HTTP://M.Instagram.com//Cuenta.demo/Reels//%41bC_1///?utm_source=test&igsh=a&si=b#x')
  assert.equal(r.url,url)
  assert.equal(r.meta.handle,'cuenta.demo')
  assert.equal(extract(r.url)[0].url,url)
  assert.equal(extract('instagram.com/reel/Ab%2Fc').length,0)
  const db=new Library()
  assert.equal(db.import([r,...extract(url+' instagram.com/share/reel/AbC_1/ instagram.com/reel/abc_1')]).added,3)
})
test('las etiquetas posteriores al límite sobreviven sin modificar la clasificación',()=>{
  const db=new Library()
  const [r]=extract(url,'Ejemplo en Instagram: '+'x'.repeat(250)+' #Inglés #INGLÉS #web_dev')
  assert.equal(r.title.length,240)
  db.import([r])
  assert.equal(db.import(extract(url+' #python')).improved,1)
  const [record]=db.state().reels
  assert.equal(record.category,pending)
  assert.equal(record.meta.creator,'Ejemplo')
  assert.deepEqual(record.meta.tags,['inglés','web_dev','python'])
})
test('completar un título vacío no reclasifica y los metadatos inválidos revierten el lote',()=>{
  const db=new Library()
  db.import(extract(url))
  db.import(extract(url+' #python'))
  assert.equal(db.state().reels[0].category,pending)
  assert.throws(()=>db.import([...extract('instagram.com/p/XYZ'),{url,title:'',meta:{tags:['<bad>']}}]))
  assert.equal(db.state().reels.length,1)
})
