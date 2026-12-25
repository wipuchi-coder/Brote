import {mkdirSync,copyFileSync,readdirSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
export function build(out=new URL('../dist-web/',import.meta.url)){
  const files=['web-demo.html','web-demo-entry.js','categories.js','chevron.svg','data-client.js','data-web.js','import-formats.js','import-ui.js','import-worker.js','importer.js','library-query.js','library-ui.js','backup.js','backup-ui.js','style.css','theme.js','rules.js','brote.svg']
  mkdirSync(out,{recursive:true})
  for(const file of files) copyFileSync(new URL('../public/'+file,import.meta.url),new URL(file==='web-demo.html'?'index.html':file,out))
  if(readdirSync(out).length!==files.length) throw Error('Archivos inesperados en la salida web')
}
if(import.meta.url===pathToFileURL(process.argv[1]).href) build()
