param(
 [Parameter(Mandatory=$true)][string]$Folder,
 [Parameter(Mandatory=$true)][ValidatePattern('^[0-9A-Fa-f]{64}$')][string]$Fingerprint
)
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Security
$base=(Get-Item -LiteralPath $Folder).FullName
$bytes=[IO.File]::ReadAllBytes("$base/SHA256SUMS.txt")
$info=[Security.Cryptography.Pkcs.ContentInfo]::new($bytes)
$cms=[Security.Cryptography.Pkcs.SignedCms]::new($info,$true)
$cms.Decode([IO.File]::ReadAllBytes("$base/SHA256SUMS.p7s"))
if($cms.SignerInfos.Count -ne 1){throw 'Se esperaba un firmante'}
$signer=$cms.SignerInfos[0]
if($signer.DigestAlgorithm.Value -ne '2.16.840.1.101.3.4.2.1'){throw 'Se requiere SHA256'}
$sha=[Security.Cryptography.SHA256]::Create()
try {
 $pin=[BitConverter]::ToString($sha.ComputeHash($signer.Certificate.RawData)).Replace('-','')
} finally { $sha.Dispose() }
if($pin -ne $Fingerprint -or (Get-FileHash -LiteralPath "$base/Brote-publico.cer").Hash -ne $Fingerprint){throw 'Firmante inesperado'}
$cms.CheckSignature($true)
if([Convert]::ToBase64String($bytes) -cne [Convert]::ToBase64String($cms.ContentInfo.Content)){throw 'Contenido distinto'}
$lines=[Text.Encoding]::ASCII.GetString($bytes).TrimEnd([char]10,[char]13) -split '\r?\n'
if($lines.Count -ne 3){throw 'Manifiesto incompleto'}
foreach($name in 'Instalar-Brote.exe','Brote-0.3.8.zip','inventario.json'){
 $hash=(Get-FileHash -LiteralPath "$base/$name" -Algorithm SHA256).Hash
 if($lines -cnotcontains "$hash  $name"){throw "Archivo distinto: $name"}
}
'OK: firma CMS y tres archivos coinciden con la huella proporcionada. Identidad sin validar por terceros.'
