import {client} from './data-client.js'
import {request as authenticated} from './access.js'
export const request=client((path,data)=>{
  if(path==='manual-import' && new TextEncoder().encode(JSON.stringify(data)).length>12*1024*1024)
    throw new Error('Selecciona menos vídeos para no superar 12 MB.')
  return authenticated(path,data)
})
