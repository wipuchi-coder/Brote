param([switch]$Simulate)
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
$ErrorActionPreference='Stop'
$form=New-Object Windows.Forms.Form
$form.Text='Brote · Diagnóstico temporal privado'
$form.ClientSize=New-Object Drawing.Size(500,470)
$form.StartPosition='CenterScreen'
$form.TopMost=$true
$label=New-Object Windows.Forms.Label
$label.SetBounds(15,10,470,80)
$label.Font=New-Object Drawing.Font('Segoe UI',12)
$label.TextAlign='MiddleCenter'
$label.Text='Preparando diagnóstico de vistas previas…'
$pic=New-Object Windows.Forms.PictureBox
$pic.SetBounds(100,90,300,300)
$footer=New-Object Windows.Forms.Label
$footer.SetBounds(20,400,460,60)
$footer.TextAlign='MiddleCenter'
$footer.Text='No compartas el QR. Cierra para cancelar. Al finalizar comprueba en el teléfono que este dispositivo se haya desvinculado.'
$form.Controls.AddRange(@($label,$pic,$footer))
$p=New-Object Diagnostics.Process
$p.StartInfo.FileName=(Get-Command node.exe).Source
$p.StartInfo.WorkingDirectory=$PSScriptRoot
$p.StartInfo.Arguments='diagnose.mjs --private-window'
if($Simulate){
 $form.Text='Brote · Simulación privada'
 $p.StartInfo.Arguments+=' --simulate'
}
$p.StartInfo.UseShellExecute=$false
$p.StartInfo.CreateNoWindow=$true
$p.StartInfo.RedirectStandardOutput=$true
$p.StartInfo.StandardOutputEncoding=[Text.Encoding]::UTF8
$p.StartInfo.RedirectStandardInput=$true
$p.StartInfo.RedirectStandardError=$true
$p.StartInfo.EnvironmentVariables.Remove('NODE_OPTIONS')
$p.StartInfo.EnvironmentVariables.Remove('NODE_PATH')
try {
 [void]$p.Start()
 $null=$p.StandardError.ReadToEndAsync()
 $form.Show()
 $line=$p.StandardOutput.ReadLineAsync()
 while($form.Visible){
   [Windows.Forms.Application]::DoEvents()
   Start-Sleep -Milliseconds 80
   if(!$line.IsCompleted){continue}
   $raw=$line.Result
   if($null -eq $raw){break}
   $line=$p.StandardOutput.ReadLineAsync()
   if(!$raw.StartsWith('BROTE ')){continue}
   $msg=ConvertFrom-Json -InputObject $raw.Substring(6)
   if($msg.image){
     $ms=[IO.MemoryStream]::new([Convert]::FromBase64String($msg.image.Split(',')[1]))
     $img=[Drawing.Image]::FromStream($ms)
     if($pic.Image){$pic.Image.Dispose()}
     $pic.Image=[Drawing.Bitmap]::new($img)
     $img.Dispose()
     $ms.Dispose()
   }
   if($msg.status){
     if($msg.status -ne 'Escanea el QR' -and $pic.Image){$pic.Image.Dispose();$pic.Image=$null}
     $label.Text=$msg.status
     [Console]::WriteLine($msg.status)
   }
   if($msg.totals){
     [Console]::WriteLine((ConvertTo-Json -Compress -Depth 4 -InputObject $msg.totals))
     [Console]::WriteLine("Lotes $($msg.pages) - Revisados $($msg.reviewed)")
   }
 }
} finally {
 if(!$p.HasExited){
   try {$p.StandardInput.WriteLine('stop')} catch {}
   if(!$p.WaitForExit(6500)){$p.Kill()}
 }
 $form.Dispose()
 $p.Dispose()
}
