$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$pushed = $false
try {
    Push-Location -LiteralPath $root
    $pushed = $true
    $node = Get-Command node -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
    $npm = Get-Command npm.cmd -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
    if (!$node -or !$npm) {
        throw 'Instala Node.js 24 LTS o superior desde https://nodejs.org/ y vuelve a abrir Brote.'
    }
    $version = & $node.Source --version
    if ($LASTEXITCODE -ne 0 -or $version -notmatch '^v(\d+)\.') { throw 'No se pudo comprobar la versión de Node.js.' }
    if ([int]$Matches[1] -lt 24) { throw 'Actualiza Node.js a la versión 24 o superior desde https://nodejs.org/.' }
    & $npm.Source --version | Out-Null
    if ($LASTEXITCODE -ne 0) { throw 'npm no está disponible. Reinstala Node.js LTS desde https://nodejs.org/.' }
    if (!(Test-Path -LiteralPath (Join-Path $root 'node_modules') -PathType Container)) {
        Write-Host 'Primer inicio. Instalando dependencias desde package-lock.json...'
        & $npm.Source ci --ignore-scripts --no-audit --no-fund
        if ($LASTEXITCODE -ne 0) { throw 'Falló npm ci. Comprueba tu conexión y el diagnóstico de npm.' }
        if (!(Test-Path -LiteralPath (Join-Path $root 'node_modules') -PathType Container)) { throw 'npm no creó node_modules.' }
    }
    Write-Host 'Iniciando Brote. Mantén esta ventana abierta y pulsa Enter para generar el código de acceso.'
    & $node.Source server.js --abrir
    if ($LASTEXITCODE -ne 0) { throw 'El servidor terminó con un error. Revisa el mensaje anterior.' }
    exit 0
} catch {
    Write-Host ('Error: ' + $_.Exception.Message) -ForegroundColor Red
    exit 1
} finally {
    if ($pushed) { Pop-Location }
}
