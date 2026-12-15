param([Parameter(Mandatory=$true)][string]$Folder)
$ErrorActionPreference='Stop'
$base=(Resolve-Path -LiteralPath $Folder).Path
Add-Type -AssemblyName System.Windows.Forms
$setup=[Reflection.Assembly]::LoadFile("$base/Instalar-Brote.exe").GetType('Setup')
$destination=Join-Path $base ('prueba '+[guid]::NewGuid().ToString('N'))
$setup::Install($destination)
try { $setup::Install($destination); throw 'Se aceptó una instalación duplicada' }
catch [IO.IOException] {}
foreach($path in 'Brote.exe','app/node.exe','app/start.mjs','app/public/app.js','app/public/style.css'){
 if((Get-FileHash "$base/Brote/$path").Hash -ne (Get-FileHash "$destination/Brote/$path").Hash){throw 'Paquete incompleto'}
}
[Windows.Forms.Application]::EnableVisualStyles()
$assembly=[Reflection.Assembly]::LoadFile("$destination/Brote/Brote.exe")
$form=[Activator]::CreateInstance($assembly.GetType('Launcher'),$true)
$form.StartPosition='Manual'
$form.Left=-5000
$form.ShowInTaskbar=$false
$form.Show()
[Windows.Forms.Application]::DoEvents()
$form.Close()
[Windows.Forms.Application]::DoEvents()
if(!$form.IsDisposed){throw 'El lanzador no se cerró'}
Push-Location "$destination/Brote/app"
try {
 & .\node.exe --input-type=module -e "import './server.js';import './lib/temporary-auth.js'"
 if($LASTEXITCODE){throw 'Error al cargar módulos'}
} finally { Pop-Location }
'OK: instalador, rechazo de reemplazo, lanzador y módulos locales'
