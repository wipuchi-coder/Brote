import {randomBytes} from 'node:crypto'
import {saveNext,recoverLatest} from '../lib/generations-lab.js'
import {Library} from '../lib/store.js'

const [mode,value]=process.argv.slice(2)
if(mode==='read') {
  const {lib,skipped}=recoverLatest('.')
  console.log(JSON.stringify({goal:lib.get('goal'),skipped}))
  lib.db.close()
} else if(mode==='write') {
  const lib=new Library()
  lib.set('goal',Number(value))
  lib.set('noise',randomBytes(128*1024).toString('base64'))
  const id=saveNext('.',lib)
  console.log(JSON.stringify({id}))
  lib.db.close()
} else throw Error('Modo desconocido')
