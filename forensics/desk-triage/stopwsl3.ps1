$ErrorActionPreference='Continue'
for ($pass=1; $pass -le 3; $pass++) {
  Get-Process wsl,wslhost,msrdc -ErrorAction SilentlyContinue | ForEach-Object { Stop-Process -Id $_.Id -Force -ErrorAction SilentlyContinue }
  Get-CimInstance Win32_Process | Where-Object { $_.Name -match 'wsl.exe|msrdc' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
  & wsl.exe --shutdown 2>&1 | Out-Null
  Start-Sleep -Seconds 6
  if (-not (Get-Process vmmemWSL -ErrorAction SilentlyContinue)) { break }
  "retry pass $pass"
}
Start-Sleep -Seconds 4
"vmmemWSL_running=" + [bool](Get-Process vmmemWSL -ErrorAction SilentlyContinue)
& wsl.exe -l -v 2>&1 | Out-String
