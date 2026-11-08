$ErrorActionPreference='SilentlyContinue'
"=== Windows: top CPU consumers (PerfFormatted, % of all cores) ==="
Get-CimInstance Win32_PerfFormattedData_PerfProc_Process |
  Where-Object { $_.Name -notmatch '_Total|Idle' -and [int]$_.PercentProcessorTime -gt 1 } |
  Sort-Object { [int]$_.PercentProcessorTime } -Descending |
  Select-Object -First 12 Name,PercentProcessorTime,@{n='WS_MB';e={[math]::Round([int64]$_.WorkingSet/1MB,0)}} |
  Format-Table -AutoSize | Out-String -Width 80
