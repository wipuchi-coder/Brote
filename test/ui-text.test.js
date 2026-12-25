import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'

const root=new URL('../public/',import.meta.url)
test('interfaz en UTF-8 sin BOM, caracteres dañados ni variantes de video',()=>{
  for(const file of readdirSync(root).filter(name=>/\.(html|js)$/.test(name))){
    const bytes=readFileSync(new URL(file,root))
    const text=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes)
    assert.doesNotMatch(text,/^\uFEFF|\uFFFD|Ã|Â·|â†|[Vv]ídeo/,file)
  }
  const html=readFileSync(new URL('index.html',root),'utf8')
  assert.match(html,/>Añadir videos<\/button>/)
  assert.match(html,/>×<\/button>/)
  assert.ok(html.replace(/<[^>]+>/g,'').includes('Dar mi opinión en GitHub ↗ · Los comentarios son públicos.'))
})
