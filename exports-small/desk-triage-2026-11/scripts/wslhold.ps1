$ErrorActionPreference='SilentlyContinue'
"=== wsl-related processes ==="
Get-CimInstance Win32_Process | Where-Object { $_.Name -match '(?i)wsl|vmmem|msrdc' -or $_.CommandLine -match '(?i)wsl' } |
  Select-Object ProcessId,ParentProcessId,Name,@{n='CL';e={ if($_.CommandLine){$_.CommandLine.Substring(0,[Math]::Min(110,$_.CommandLine.Length))} }} |
  Format-Table -AutoSize | Out-String -Width 170
"=== services ==="
Get-Service | Where-Object { $_.Name -match '(?i)wsl|lxss|vmcompute|hns' } | Select-Object Name,Status,StartType | Format-Table -AutoSize | Out-String -Width 60
