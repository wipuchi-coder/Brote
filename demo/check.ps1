$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
$file=(Resolve-Path ../.verificacion/demo/Brote.exe).Path
Add-Type -AssemblyName PresentationFramework
[void][Reflection.Assembly]::LoadFile($file)
$view=[Brote]::new().View
function Invoke-BroteButton($button) {
 $button.RaiseEvent([Windows.RoutedEventArgs]::new([Windows.Controls.Button]::ClickEvent))
}
function Assert-Brote($ok){if(!$ok){throw "Prueba fallida en $($MyInvocation.ScriptLineNumber)"}}
try {
 $view.Measure([Windows.Size]::new(940,670))
 $view.Arrange([Windows.Rect]::new(0,0,940,670))
 $view.UpdateLayout()
 $cards=$view.FindName('Cards')
 Assert-Brote ($cards.Children.Count -eq 3)
 $category=$view.FindName('Category')
 Assert-Brote ($category.Items.Count -eq 6 -and $category.SelectedIndex -eq 0)
 $category.SelectedIndex=1
 Assert-Brote ($cards.Children[0].Content.Text.Contains($category.SelectedItem))
 Invoke-BroteButton $cards.Children[1]
 Assert-Brote ($category.SelectedIndex -eq 0)
 Invoke-BroteButton $cards.Children[0]
 Assert-Brote ($category.SelectedIndex -eq 1)
 $category.SelectedIndex=0
 Assert-Brote ($category.SelectedIndex -eq 0)
 $titles=@()
 foreach($day in 1,2) {
  foreach($i in 0,1,2) {
   Invoke-BroteButton $cards.Children[$i]
   $titles+=$view.FindName('TitleText').Text
   Invoke-BroteButton $view.FindName('Reveal')
   Assert-Brote ($view.FindName('Answer').Visibility -eq 'Visible')
   Assert-Brote ($view.FindName('Notes').Text -eq '')
   $view.FindName('Notes').Text="Ensayo $day $i"
   Invoke-BroteButton $view.FindName('Done')
   Assert-Brote ($view.FindName('Progress').Value -eq ($i+1))
  }
  Invoke-BroteButton $view.FindName('Next')
 }
 Assert-Brote (($titles | Sort-Object -Unique).Count -eq 6)
 Assert-Brote ($view.FindName('Notes').Text -eq 'Ensayo 1 0')
 Invoke-BroteButton $view.FindName('Done')
 Assert-Brote ($view.FindName('Progress').Value -eq 2)
 Assert-Brote ([Brote]::FeedbackUrl -eq 'https://github.com/wipuchi-coder/Brote-demo/issues/new?template=experiencia.yml')
 $fresh=[Brote]::new().View
 Assert-Brote ($fresh.FindName('Notes').Text -eq '' -and $fresh.FindName('Progress').Value -eq 0)
 $fresh.Close()
 'OK: seis tareas, dos planes, respuestas, notas, progreso, reinicio y URL'
} finally {$view.Close()}
