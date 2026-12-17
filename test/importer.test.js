import test from 'node:test'
import assert from 'node:assert/strict'
import {preview,selection,prepare} from '../public/importer.js'
import {readSource} from '../public/import-formats.js'
import {reserved} from '../public/categories.js'
const list=[reserved,{id:'p',name:'Música',keywords:'piano'}]
const url='https://youtu.be/ABCDEFGHIJK'
const rows=()=>preview(readSource('paste','piano '+url),[],list)
for(const variant of ['watch?v=ABCDEFGHIJK','shorts/ABCDEFGHIJK','embed/ABCDEFGHIJK','watch?v=ABCDEFGHIJK&utm_source=demo']){
  test('identidad de YouTube '+variant,()=>assert.equal(preview(readSource('txt',url+' https://youtube.com/'+variant),[],list)[1].status,'duplicate_file'))
}
test('detecta duplicado de biblioteca',()=>assert.equal(preview(readSource('txt',url),[url],list)[0].status,'duplicate_library'))
test('sugiere por palabras',()=>assert.equal(rows()[0].suggestion,'Música'))
test('prioridad individual',()=>assert.equal(selection([{...rows()[0],choice:{categoryId:'p'},batch:{create:'B'}}],new Map())[0].categoryId,'p'))
test('prioridad del lote',()=>assert.equal(selection([{...rows()[0],batch:{create:'B'},folder:'F'}],new Map([['F',{create:'C'}]]))[0].create,'B'))
test('asocia carpeta',()=>assert.equal(selection([{...rows()[0],folder:'F'}],new Map([['F',{create:'C'}]]))[0].create,'C'))
test('omite desmarcados',()=>assert.deepEqual(selection([{...rows()[0],selected:false}],new Map()),[]))
test('no muta el catálogo al preparar',()=>{
  const copy=[...list]
  prepare([{...rows()[0],create:'Curso'}],copy,()=>false)
  assert.deepEqual(copy,list)
})
test('rechaza categoría obsoleta',()=>assert.throws(()=>prepare([{...rows()[0],categoryId:'x'}],list,()=>false)))
test('revalida duplicados tras la vista previa',()=>assert.equal(prepare(rows(),list,()=>true).result.repeated,1))
