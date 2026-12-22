$ErrorActionPreference='Stop'
Set-Location (Split-Path $PSScriptRoot -Parent)
$version='v24.24.0'
$env:NODE_OPTIONS=$null
$env:NODE_PATH=$null
$env:NODE_TLS_REJECT_UNAUTHORIZED=$null
$audit=Join-Path $PSScriptRoot 'audit-package.mjs'
function Get-BroteArtifact($uri,$target,$expected) {
 if(!(Test-Path -LiteralPath $target)){
  Invoke-WebRequest -UseBasicParsing -Uri $uri -OutFile $target
 }
 if((Get-FileHash -LiteralPath $target).Hash -ne $expected){throw "SHA-256 incorrecto: $target"}
}
$cache=New-Item -Force -ItemType Directory ".verificacion/node-$version"
$node=Join-Path $cache 'node.exe'
Get-BroteArtifact "https://nodejs.org/dist/$version/win-x64/node.exe" $node '48D1892809AC34D21AED7B21B3FBF6D6A4273B34A6637215E02F2D8FCEFCB38E'
Get-BroteArtifact "https://raw.githubusercontent.com/nodejs/node/$version/LICENSE" "$cache/LICENSE-node" '0D3371E921EA91519C5FB046F169EB2FB3AC3A9CEE53D06A7E87604425DC491B'
$sig=Get-AuthenticodeSignature $node
if($sig.Status -ne 'Valid' -or $sig.SignerCertificate.Subject -notmatch '^CN=OpenJS Foundation,'){throw 'Firma de Node no valida'}
$env:Path="$cache;"+$env:Path
$root=New-Item -ItemType Directory -Path (Join-Path $pwd ('.verificacion/b038-'+[guid]::NewGuid().ToString('N').Substring(0,10)))
$dir=New-Item -ItemType Directory "$root/Brote"
$app=New-Item -ItemType Directory "$dir/app"
New-Item -ItemType Directory "$app/lib" | Out-Null
Copy-Item $node "$app/node.exe"
Copy-Item "$cache/LICENSE-node" $app
Copy-Item package.json,package-lock.json,server.js,desktop/start.mjs $app
New-Item -ItemType Directory "$app/public" | Out-Null
foreach($asset in 'access.js','data-local.js','categories.js','chevron.svg','import-formats.js','import-ui.js','import-worker.js','importer.js','library-query.js','library-ui.js','backup.js','backup-ui.js','data-client.js','app.js','brote.svg','index.html','rules.js','style.css','theme.js'){
 Copy-Item "public/$asset" "$app/public/"
}
$index=Join-Path $app 'public/index.html'
$html=[IO.File]::ReadAllText($index).Replace('<body>','<body data-desktop>')
[IO.File]::WriteAllText($index,$html)
foreach($name in 'preview-probe','simulation-probe','evaluation','panel-access','review','store','topics','whatsapp','temporary-auth'){
 Copy-Item "lib/$name.js" "$app/lib/"
}
Copy-Item desktop/LEEME.md,LICENSE,NOTICE,THIRD_PARTY_NOTICES.md $dir
Push-Location $app
try {
 & $node $audit pre
 if($LASTEXITCODE){throw 'Bloqueo de dependencias no valido'}
 npm.cmd ci --ignore-scripts --no-bin-links --no-audit --no-fund --omit=dev --registry=https://registry.npmjs.org/
 if($LASTEXITCODE){throw 'Dependencias incompletas'}
 npm.cmd ls --all --omit=dev | Out-Null
 if($LASTEXITCODE){throw 'Arbol de dependencias incorrecto'}
 npm.cmd audit --omit=dev --audit-level=low --registry=https://registry.npmjs.org/
 if($LASTEXITCODE){throw 'Revisar vulnerabilidades o conectividad'}
 npm.cmd audit signatures --registry=https://registry.npmjs.org/
 if($LASTEXITCODE){throw 'No se pudieron verificar firmas npm'}
} finally { Pop-Location }
& powershell.exe -NoProfile -File demo/build.ps1 | Out-Null
if($LASTEXITCODE){throw 'Icono no disponible'}
$fw=Join-Path $env:WINDIR 'Microsoft.NET/Framework64/v4.0.30319'
& "$fw/csc.exe" /nologo /codepage:65001 /target:winexe /optimize+ /reference:System.Drawing.dll /reference:System.Windows.Forms.dll /win32icon:.verificacion\demo\Brote.ico "/out:$dir/Brote.exe" desktop\Launcher.cs
if($LASTEXITCODE){throw 'Error al compilar el lanzador'}
Push-Location $app
try {
 & $node $audit post
 if($LASTEXITCODE){throw 'Inventario no valido'}
} finally { Pop-Location }
Add-Type -AssemblyName System.IO.Compression.FileSystem
[IO.Compression.ZipFile]::CreateFromDirectory($dir.FullName,"$root/Brote-0.3.8.zip",[IO.Compression.CompressionLevel]::Optimal,$true)
& "$fw/csc.exe" /nologo /codepage:65001 /target:winexe /optimize+ /reference:System.Windows.Forms.dll /reference:System.IO.Compression.dll /reference:System.IO.Compression.FileSystem.dll /win32icon:.verificacion\demo\Brote.ico "/resource:$root/Brote-0.3.8.zip,package" "/out:$root/Instalar-Brote.exe" desktop\Setup.cs
if($LASTEXITCODE){throw 'Error al compilar el instalador'}
foreach($name in 'Instalar-Brote.exe','Brote-0.3.8.zip','inventario.json'){
 $hash=(Get-FileHash "$root/$name").Hash
 "$hash  $name" | Add-Content -Encoding ascii "$root/SHA256SUMS.txt"
}
Write-Output $root.FullName
