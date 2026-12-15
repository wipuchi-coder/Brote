$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
$dir=New-Item -ItemType Directory -Force ../.verificacion/demo
$fw=Join-Path $env:WINDIR 'Microsoft.NET/Framework64/v4.0.30319'
$refs=@('WindowsBase','PresentationCore','PresentationFramework') | ForEach-Object {"/reference:$fw/WPF/$_.dll"}
node plan.mjs "$dir/plan"
if($LASTEXITCODE){throw 'Falló la generación del plan'}
Add-Type -AssemblyName PresentationCore
$visual=New-Object Windows.Media.DrawingVisual
$g=$visual.RenderOpen()
$brush=[Windows.Media.BrushConverter]::new()
$g.DrawRoundedRectangle($brush.ConvertFromString('#194E3D'),$null,[Windows.Rect]::new(0,0,50,50),14,14)
$g.DrawGeometry($brush.ConvertFromString('#FFDB81'),$null,[Windows.Media.Geometry]::Parse('M23 39 Q25 26 14 26 Q7 25 6 14 Q21 13 24 24 Q23 8 43 7 Q42 24 27 24 L27 39 Z'))
$g.Close()
$bmp=[Windows.Media.Imaging.RenderTargetBitmap]::new(256,256,491.52,491.52,[Windows.Media.PixelFormats]::Pbgra32)
$bmp.Render($visual)
$encoder=New-Object Windows.Media.Imaging.PngBitmapEncoder
$encoder.Frames.Add([Windows.Media.Imaging.BitmapFrame]::Create($bmp))
$stream=New-Object IO.MemoryStream
$encoder.Save($stream)
$writer=[IO.BinaryWriter]::new([IO.File]::Create("$dir/Brote.ico"))
try {
 $writer.Write([byte[]](0,0,1,0,1,0,0,0,0,0,1,0,32,0))
 $writer.Write([int]$stream.Length)
 $writer.Write([int]22)
 $writer.Write($stream.ToArray())
} finally { $writer.Dispose();$stream.Dispose() }
& "$fw/csc.exe" /nologo /codepage:65001 /target:winexe /optimize+ /reference:System.Xaml.dll @refs "/win32icon:$dir/Brote.ico" "/resource:$dir/plan,plan" /resource:Window.xaml,window "/out:$dir/Brote.exe" Brote.cs
if($LASTEXITCODE){throw 'Falló la compilación'}
Get-FileHash "$dir/Brote.exe" | Select-Object Hash
