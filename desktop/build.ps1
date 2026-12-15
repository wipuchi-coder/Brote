$ErrorActionPreference='Stop'
Set-Location (Split-Path $PSScriptRoot -Parent)
$node=(Get-Command node.exe).Source
$version=& $node -v
if($version -ne 'v24.19.0'){throw 'Usa Node v24.19.0 para este paquete'}
$root=New-Item -ItemType Directory -Path (Join-Path $pwd ('.verificacion/preview-'+[guid]::NewGuid().ToString('N')))
$dir=New-Item -ItemType Directory "$root/Brote"
$app=New-Item -ItemType Directory "$dir/app"
New-Item -ItemType Directory "$app/lib" | Out-Null
Copy-Item $node "$app/node.exe"
Copy-Item package.json,package-lock.json,server.js,desktop/start.mjs $app
Copy-Item public $app -Recurse
foreach($name in 'evaluation','panel-access','review','store','topics','whatsapp','temporary-auth'){
 Copy-Item "lib/$name.js" "$app/lib/"
}
Copy-Item desktop/LEEME.md $dir
Push-Location $app
try {
 npm.cmd ci --ignore-scripts --no-audit --no-fund --omit=dev --prefer-offline
 if($LASTEXITCODE){throw 'Dependencias incompletas'}
 Invoke-WebRequest -UseBasicParsing -Uri "https://raw.githubusercontent.com/nodejs/node/$version/LICENSE" -OutFile 'LICENSE-node'
} finally { Pop-Location }
& powershell.exe -NoProfile -File demo/build.ps1 | Out-Null
if($LASTEXITCODE){throw 'Icono no disponible'}
$fw=Join-Path $env:WINDIR 'Microsoft.NET/Framework64/v4.0.30319'
& "$fw/csc.exe" /nologo /codepage:65001 /target:winexe /optimize+ /reference:System.Drawing.dll /reference:System.Windows.Forms.dll /win32icon:.verificacion\demo\Brote.ico "/out:$dir/Brote.exe" desktop\Launcher.cs
if($LASTEXITCODE){throw 'Error al compilar el lanzador'}
Add-Type -AssemblyName System.IO.Compression.FileSystem
[IO.Compression.ZipFile]::CreateFromDirectory($dir.FullName,"$root/Brote-0.3.1.zip",[IO.Compression.CompressionLevel]::Optimal,$true)
& "$fw/csc.exe" /nologo /codepage:65001 /target:winexe /optimize+ /reference:System.Windows.Forms.dll /reference:System.IO.Compression.dll /reference:System.IO.Compression.FileSystem.dll /win32icon:.verificacion\demo\Brote.ico "/resource:$root/Brote-0.3.1.zip,package" "/out:$root/Instalar-Brote.exe" desktop\Setup.cs
if($LASTEXITCODE){throw 'Error al compilar el instalador'}
Write-Output $root.FullName
