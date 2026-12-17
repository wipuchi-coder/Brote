import {readSource} from './import-formats.js'
import {preview} from './importer.js'

self.onmessage=async({data:{source,file,text,urls,categories}})=>{
  try{
    const rows=readSource(source,file?await file.text():text,file?.name)
    self.postMessage({rows:preview(rows,urls,categories)})
  } catch(e){self.postMessage({error:e.message})}
}
