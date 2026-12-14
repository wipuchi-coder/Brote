import {spawnSync} from 'node:child_process'
import {join} from 'node:path'

export function dpapi(input,protect) {
  if(process.platform!=='win32') throw Error('DPAPI requiere Windows')
  // Solo bytes por tuberías privadas. Ningún dato de sesión en comandos o archivos temporales planos.
  const script="$ErrorActionPreference='Stop'; Add-Type -AssemblyName System.Security; "+
    '$m=New-Object IO.MemoryStream; [Console]::OpenStandardInput().CopyTo($m); '+
    '$out=[Security.Cryptography.ProtectedData]::'+(protect?'Protect':'Unprotect')+
    '($m.ToArray(),[Text.Encoding]::UTF8.GetBytes("Brote.lab.v1"),'+
    '[Security.Cryptography.DataProtectionScope]::CurrentUser); '+
    '[Console]::OpenStandardOutput().Write($out,0,$out.Length)'
  const exe=join(process.env.SystemRoot,'System32','WindowsPowerShell','v1.0','powershell.exe')
  const result=spawnSync(exe,['-NoProfile','-NonInteractive','-Command',script],
    {input,windowsHide:true,timeout:15000,maxBuffer:8*1024*1024})
  if(result.error || result.status!==0 || !result.stdout?.length)
    throw Error('DPAPI no pudo procesar la sesión de prueba')
  return result.stdout
}
