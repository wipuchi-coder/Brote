import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync, mkdtempSync, mkdirSync, writeFileSync, copyFileSync, rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {spawnSync} from 'node:child_process'

const root=fileURLToPath(new URL('../',import.meta.url))
const script=join(root,'scripts','iniciar-brote.ps1')
const bat=readFileSync(join(root,'iniciar-brote.bat'),'utf8')
const ps=readFileSync(script,'utf8')
const powershell=process.platform==='win32'
  ? join(process.env.SystemRoot,'System32','WindowsPowerShell','v1.0','powershell.exe') : ''

test('el lanzador usa rutas relativas y no contiene rutas personales',()=>{
  assert.match(bat,/%~dp0scripts\\iniciar-brote\.ps1/i)
  assert.match(bat,/pause/i)
  assert.match(ps,/\$PSScriptRoot/)
  assert.match(ps,/server\.js --abrir/)
  assert.match(ps,/ci --ignore-scripts --no-audit --no-fund/)
  assert.doesNotMatch(bat+ps,/[a-z]:[\\/](?:Users|Documents and Settings)[\\/]/i)
})

test('sintaxis de PowerShell válida en Windows',{skip:!powershell},()=>{
  const command='$e=$null; $t=$null; [System.Management.Automation.Language.Parser]::ParseFile($env:BROTE_TEST_SCRIPT,[ref]$t,[ref]$e) > $null; if ($e.Count) { $e | Out-String | Write-Error; exit 1 }'
  const result=spawnSync(powershell,['-NoProfile','-Command',command],{
    env:{...process.env,BROTE_TEST_SCRIPT:script},encoding:'utf8',timeout:15000
  })
  assert.equal(result.status,0,result.stderr)
})

test('inicio, instalación y errores con comandos simulados',{skip:!powershell},()=>{
  const dir=mkdtempSync(join(tmpdir(),'brote quick '))
  try {
    const scripts=join(dir,'scripts'), bin=join(dir,'bin'), log=join(dir,'calls.log')
    mkdirSync(scripts); mkdirSync(bin)
    copyFileSync(script,join(scripts,'iniciar-brote.ps1'))
    const run=()=>spawnSync(powershell,['-NoProfile','-ExecutionPolicy','Bypass','-File',join(scripts,'iniciar-brote.ps1')],{
      cwd:tmpdir(),env:{...process.env,PATH:bin,BROTE_TEST_LOG:log},encoding:'utf8',timeout:15000
    })
    const missing=run()
    assert.equal(missing.status,1,missing.stderr)
    assert.match(missing.stdout,/nodejs\.org/i)
    writeFileSync(join(bin,'node.cmd'),'@echo off\r\nif "%1"=="--version" (echo v24.0.0 & exit /b 0)\r\necho node %*>>"%BROTE_TEST_LOG%"\r\nexit /b 0\r\n')
    writeFileSync(join(bin,'npm.cmd'),'@echo off\r\nif "%1"=="--version" (echo 11.0.0 & exit /b 0)\r\necho npm %*>>"%BROTE_TEST_LOG%"\r\nif defined BROTE_FAIL_INSTALL exit /b 1\r\nmkdir node_modules\r\nexit /b 0\r\n')
    const first=run()
    assert.equal(first.status,0,first.stderr+first.stdout)
    let calls=readFileSync(log,'utf8')
    assert.match(calls,/npm ci --ignore-scripts/)
    assert.match(calls,/node server\.js --abrir/)
    writeFileSync(log,'')
    assert.equal(run().status,0)
    calls=readFileSync(log,'utf8')
    assert.doesNotMatch(calls,/npm ci/)
    rmSync(join(dir,'node_modules'),{recursive:true})
    const failed=spawnSync(powershell,['-NoProfile','-ExecutionPolicy','Bypass','-File',join(scripts,'iniciar-brote.ps1')],{
      cwd:tmpdir(),env:{...process.env,PATH:bin,BROTE_TEST_LOG:log,BROTE_FAIL_INSTALL:'1'},encoding:'utf8',timeout:15000
    })
    assert.equal(failed.status,1,failed.stderr)
  } finally { rmSync(dir,{recursive:true,force:true}) }
})
