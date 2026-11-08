$ErrorActionPreference='Continue'
"=== killing wsl clients / wslg ==="
Get-Process wsl,wslhost,msrdc -ErrorAction SilentlyContinue | ForEach-Object { "kill {0} {1}" -f $_.Name,$_.Id; Stop-Process -Id $_.Id -Force -ErrorAction SilentlyContinue }
Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -match '(?i)bootid\.sh|wsl\.exe|/wslg' -and $_.Name -notmatch 'wslservice' } | ForEach-Object {
  "kill2 {0} {1}" -f $_.Name,$_.ProcessId; Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue
}
Start-Sleep -Seconds 2
& wsl.exe --shutdown 2>&1 | Out-Null
Start-Sleep -Seconds 10
"vmmemWSL_after10s=" + [bool](Get-Process vmmemWSL -ErrorAction SilentlyContinue)
& wsl.exe --shutdown 2>&1 | Out-Null
Start-Sleep -Seconds 10
"vmmemWSL_after20s=" + [bool](Get-Process vmmemWSL -ErrorAction SilentlyContinue)
if (Get-Process vmmemWSL -ErrorAction SilentlyContinue) {
  "parents of new wsl procs:"
  Get-CimInstance Win32_Process | Where-Object { $_.Name -match 'wsl' } | Select-Object ProcessId,ParentProcessId,Name,@{n='CL';e={$_.CommandLine}} | Format-Table -AutoSize | Out-String -Width 160
}
