import {join} from 'node:path'
import {readFileSync,writeFileSync,statSync,renameSync,mkdirSync} from 'node:fs'
import {dpapi} from './dpapi-lab.js'
import {protectLibrary,recoverLibrary} from './library-lab.js'

// Cada generación reserva su propio directorio. Solo el recibo final la confirma.
function paths(root,id) {
  if(!/^[a-f0-9]{32}$/.test(id)) throw Error('Generación inválida')
  const dir=join(root,'copies',id)
  return {dir,file:join(dir,'library.dpapi'),receipt:join(root,'vault',id+'.dpapi')}
}
const options={flag:'wx',flush:true}
export function publish(lib,root,id,checkpoint=()=>{}) {
  const {dir,file,receipt}=paths(root,id)
  const {encrypted,fingerprint}=protectLibrary(lib)
  mkdirSync(dir)
  const mid=Math.floor(encrypted.length/2)
  writeFileSync(file,encrypted.subarray(0,mid),options)
  checkpoint('partial')
  writeFileSync(file,encrypted.subarray(mid),{flag:'a',flush:true})
  const sealed=dpapi(Buffer.from('Brote.receipt.v1/'+id+'/'+fingerprint),true)
  writeFileSync(receipt+'.part',sealed,options)
  checkpoint('beforeCommit')
  renameSync(receipt+'.part',receipt)
  return encrypted.length
}

export function restore(root,id) {
  const {file,receipt}=paths(root,id)
  if(statSync(receipt).size>4096 || statSync(file).size>4*1024*1024+65536)
    throw Error('Tamaño no admitido')
  const value=dpapi(readFileSync(receipt),false).toString()
  const prefix='Brote.receipt.v1/'+id+'/'
  if(!value.startsWith(prefix)) throw Error('Recibo ajeno')
  return recoverLibrary(readFileSync(file),value.slice(prefix.length))
}
