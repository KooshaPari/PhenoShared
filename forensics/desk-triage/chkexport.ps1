$ErrorActionPreference='SilentlyContinue'
"=== task ==="
schtasks /Query /TN WSLExport /V /FO LIST 2>&1 | Select-String -Pattern 'Status','Last Run','Last Result'
"=== export log lines ==="
(Get-Content C:\Users\koosh\wsl-export.log -ErrorAction SilentlyContinue | Measure-Object).Count
"=== powershell with export ==="
Get-CimInstance Win32_Process -Filter "Name='powershell.exe'" | Where-Object { $_.CommandLine -like '*export-wsl*' } | Select-Object ProcessId | Format-Table -AutoSize | Out-String
"=== wsl procs ==="
Get-Process wsl,wslservice,vmmemWSL -ErrorAction SilentlyContinue | Select-Object Name,Id | Format-Table -AutoSize | Out-String
"=== tar ==="
if (Test-Path 'E:\wsl-export.tar') { "tar_GB=" + [math]::Round((Get-Item 'E:\wsl-export.tar').Length/1GB,2) } else { "no tar" }
