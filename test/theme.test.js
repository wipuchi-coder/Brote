import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'

const script=readFileSync(new URL('../public/theme.js',import.meta.url),'utf8')
function start(saved,dark,blocked=false){
  const dataset={}
  const button={
    setAttribute(){},querySelector(){return this},
    addEventListener(name,callback){this[name]=callback}
  }
  runInNewContext(script,{
    document:{
      documentElement:{dataset}, getElementById:()=>button,
      addEventListener(name,callback){callback()}
    },
    matchMedia:()=>({matches:dark}),
    localStorage:{
      getItem(){if(blocked) throw Error('blocked');return saved},
      setItem(key,value){if(blocked) throw Error('blocked');assert.equal(key,'brote:theme');saved=value}
    }
  })
  return {dataset,button,saved:()=>saved}
}
test('tema del sistema, cambio manual y persistencia independiente',()=>{
  const page=start(null,true)
  assert.equal(page.dataset.theme,'dark')
  page.button.click()
  assert.equal(page.dataset.theme,'light')
  assert.equal(start(page.saved(),true).dataset.theme,'light')
  assert.equal(start('dark',false).dataset.theme,'dark')
  assert.equal(start('invalid',false).dataset.theme,'light')
})
test('el tema sigue funcionando sin almacenamiento',()=>{
  const page=start(null,false,true)
  page.button.click()
  assert.equal(page.dataset.theme,'dark')
  assert.equal(page.button.title,'Cambiar a tema claro')
})
