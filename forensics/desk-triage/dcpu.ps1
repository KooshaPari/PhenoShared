$ErrorActionPreference='SilentlyContinue'
"=== D:\ top level ==="
Get-ChildItem 'D:\' -Force | Select-Object Mode,Name | Format-Table -AutoSize | Out-String -Width 80
"=== Sustained CPU samples ==="
1..4 | ForEach-Object {
  $c = (Get-Counter '\Processor(_Total)\% Processor Time' -SampleInterval 3 -MaxSamples 1).CounterSamples.CookedValue
  "{0}  total={1}%" -f (Get-Date -Format 'HH:mm:ss'), [math]::Round($c,0)
}
