import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {mkdirSync,writeFileSync,mkdtempSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'

const script=fileURLToPath(new URL('../desktop/audit-package.mjs',import.meta.url))
test('distribución rechaza origen ajeno, integridad ausente y datos privados sintéticos',()=>{
  mkdirSync('.verificacion',{recursive:true})
  const cwd=join(mkdtempSync(resolve('.verificacion','dist-')),'Brote','app')
  mkdirSync(cwd,{recursive:true})
  const run=phase=>spawnSync(process.execPath,[script,phase],{cwd}).status
  const lock=packages=>writeFileSync(join(cwd,'package-lock.json'),JSON.stringify({packages}))
  const pkg={resolved:'https://example.invalid/pkg/-/pkg.tgz',integrity:'sha512-'+'A'.repeat(86)+'=='}
  lock({'node_modules/pkg':pkg})
  assert.equal(run('pre'),1)
  pkg.resolved='https://registry.npmjs.org/pkg/-/pkg.tgz'
  lock({'node_modules/pkg':pkg})
  assert.equal(run('pre'),0)
  delete pkg.integrity
  lock({'node_modules/pkg':pkg})
  assert.equal(run('pre'),1)
  lock({})
  assert.equal(run('post'),0)
  writeFileSync(join(cwd,'prueba.sqlite'),'ficticio')
  assert.equal(run('post'),1)
})
