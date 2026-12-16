param([Parameter(Mandatory=$true)][string]$Folder)
$ErrorActionPreference='Stop'
$base=(Resolve-Path -LiteralPath $Folder).Path
$names=@('Instalar-Brote.exe','Brote-0.3.8.zip','inventario.json')
$lines=@(Get-Content -LiteralPath "$base/SHA256SUMS.txt")
if($lines.Count -ne $names.Count){throw 'Lista de hashes incompleta'}
foreach($name in $names){
 $hash=(Get-FileHash -LiteralPath "$base/$name").Hash
 if($lines -notcontains "$hash  $name"){throw "Hash incorrecto: $name"}
}
$company='Holger Andrés Meneses Jaramillo'
foreach($binary in 'Brote/Brote.exe','Instalar-Brote.exe'){
 $meta=(Get-Item -LiteralPath "$base/$binary").VersionInfo
 $title=if($binary -eq 'Brote/Brote.exe'){'Brote'}else{'Instalador de Brote'}
 if($meta.ProductName -cne 'Brote' -or $meta.CompanyName -cne $company -or
    $meta.ProductVersion -cne '0.3.8' -or $meta.FileDescription -cne $title -or
    $meta.LegalCopyright -cne "Copyright (c) 2026 $company"){throw "Metadatos incorrectos: $binary"}
}
Add-Type -AssemblyName System.Windows.Forms
$setup=[Reflection.Assembly]::LoadFile("$base/Instalar-Brote.exe").GetType('Setup')
$destination=Join-Path $base ('t'+[guid]::NewGuid().ToString('N').Substring(0,6))
$setup::Install($destination)
$setup::Verify($destination)
$manifest=Get-Content -Raw -Encoding utf8 "$base/inventario.json" | ConvertFrom-Json
$files=@(Get-ChildItem -File -Recurse "$destination/Brote")
if($files.Count -ne @($manifest.files.psobject.Properties).Count){throw 'Inventario incompleto'}
foreach($file in $files){
 $relative=$file.FullName.Substring("$destination/Brote/".Length).Replace('\','/')
 if((Get-FileHash -LiteralPath $file.FullName).Hash -ne $manifest.files.$relative){throw "Diferencia: $relative"}
}
try { $setup::Install($destination); throw 'Se aceptó una instalación duplicada' }
catch [IO.IOException] {}
foreach($notice in 'LICENSE','NOTICE','THIRD_PARTY_NOTICES.md'){
 if((Get-FileHash "$PSScriptRoot/../$notice").Hash -ne (Get-FileHash "$destination/Brote/$notice").Hash){throw "Aviso ausente o distinto: $notice"}
}
foreach($path in 'Brote.exe','app/node.exe','app/start.mjs','app/public/app.js','app/public/style.css'){
 if((Get-FileHash "$base/Brote/$path").Hash -ne (Get-FileHash "$destination/Brote/$path").Hash){throw 'Paquete incompleto'}
}
[Windows.Forms.Application]::EnableVisualStyles()
$assembly=[Reflection.Assembly]::LoadFile("$destination/Brote/Brote.exe")
$form=[Activator]::CreateInstance($assembly.GetType('Launcher'),$true)
$form.StartPosition='Manual'
$form.Left=-5000
$form.ShowInTaskbar=$false
# Mostrar el formulario abriria el navegador y podria acceder a una biblioteca real.
$form.Dispose()
[Windows.Forms.Application]::DoEvents()
if(!$form.IsDisposed){throw 'El lanzador no se cerró'}
Push-Location "$destination/Brote/app"
try {
 & .\node.exe --input-type=module -e "import './server.js';import './lib/temporary-auth.js'"
 if($LASTEXITCODE){throw 'Error al cargar módulos'}
 & .\node.exe "$PSScriptRoot/check-panel.mjs"
 if($LASTEXITCODE){throw 'Fallo el arranque del panel temporal'}
} finally { Pop-Location }
$setup::Verify($destination)
$testDir=New-Item -ItemType Directory "$base/r$([guid]::NewGuid().ToString('N').Substring(0,6))"
$fw=Join-Path $env:WINDIR 'Microsoft.NET/Framework64/v4.0.30319'
& "$fw/csc.exe" /nologo /codepage:65001 /reference:System.Windows.Forms.dll /reference:System.IO.Compression.dll /reference:System.IO.Compression.FileSystem.dll "/resource:$base/Brote-0.3.8.zip,package" "/out:$testDir/test.exe" /main:SetupIntegrityTest "$PSScriptRoot\Setup.cs" "$PSScriptRoot\..\test\SetupIntegrityTest.cs"
if($LASTEXITCODE){throw 'Error compilando la prueba'}
& "$testDir/test.exe"
if($LASTEXITCODE){throw 'Fallo de integridad'}
"OK: $($files.Count) archivos verificados, instalador, rechazo de reemplazo, constructor del lanzador y modulos locales"
