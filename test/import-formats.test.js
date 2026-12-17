import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {readSource} from '../public/import-formats.js'

const fixture=name=>readFileSync(new URL('./fixtures/import/'+name,import.meta.url),'utf8')
const link='https://www.instagram.com/reel/Ficticio01/'
const html=s=>readSource('bookmarks',s,'test.htm')
const ig=data=>readSource('instagram',JSON.stringify(data),'saved.json')
test('TXT descarta mensajes',()=>assert.equal(readSource('txt','Persona: secreto '+link)[0].title,''))
test('TXT admite varias URL',()=>assert.equal(readSource('txt',link+' '+link).length,2))
test('pegado mantiene el título',()=>assert.equal(readSource('paste','Piano '+link)[0].title,'Piano'))
test('pegado acota el contexto',()=>assert.equal(readSource('paste','a'.repeat(300)+' '+link)[0].title.length,240))
test('marcadores conservan carpeta',()=>assert.equal(html(fixture('bookmarks.html'))[0].folder,'Música'))
test('marcadores decodifican entidades',()=>assert.equal(html(fixture('bookmarks.html'))[0].title,'Piano & voz'))
test('marcadores ignoran scripts',()=>assert.throws(()=>html('<script><a href="'+link+'">texto</a></script>')))
test('marcadores aceptan comillas simples',()=>assert.equal(html("<a href='"+link+"'>x</a>")[0].url,link))
test('marcadores anidados',()=>assert.equal(html('<h3>A</h3><dl><h3>B</h3><dl><a href="'+link+'">x</a>')[0].folder,'B'))
test('Instagram JSON guardados',()=>assert.equal(ig(JSON.parse(fixture('saved_posts.json')))[0].url,link))
test('Instagram lista de datos',()=>assert.equal(ig([{string_list_data:[{href:link}]}])[0].url,link))
test('Instagram HTML',()=>assert.equal(readSource('instagram','<a href="'+link+'">x</a>','saved.html')[0].url,link))
test('Instagram descarta mensajes JSON',()=>assert.throws(()=>ig({messages:[{content:link}]})))
test('Instagram rechaza mensajes HTML',()=>assert.throws(()=>readSource('instagram','<a href="'+link+'">x</a>','message_1.html')))
test('JSON incompleto',()=>assert.throws(()=>readSource('instagram','{','saved.json')))
test('esquema no web',()=>assert.equal(html('<a href="javascript:alert(1)">x</a>')[0].status,'invalid'))
test('no extrae un destino de una URL ajena',()=>assert.equal(readSource('txt','https://example.org/?next='+link)[0].status,'unsupported'))
test('resiste archivos sin enlaces',()=>assert.throws(()=>readSource('txt','sin enlaces')))


test('pegado conserva cuenta solo si aparece en la ruta',()=>{
  const raw='https://instagram.com/aula/reel/Clase01/'
  assert.equal(readSource('paste',raw)[0].handle,'aula')
  assert.equal(readSource('txt',raw)[0].handle,undefined)
  assert.equal(readSource('paste',link)[0].handle,undefined)
})
