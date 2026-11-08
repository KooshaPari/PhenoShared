$ErrorActionPreference='Continue'
$j = Get-Content 'C:\Users\koosh\wsl-task-state.json' -Raw | ConvertFrom-Json
foreach ($e in $j) {
  if ($e.WasEnabled) {
    Disable-ScheduledTask -TaskName $e.Name -ErrorAction SilentlyContinue | Out-Null
    "DISABLED $($e.Name)"
  }
}
Get-Process wsl,wslhost,msrdc -ErrorAction SilentlyContinue | ForEach-Object { Stop-Process -Id $_.Id -Force -ErrorAction SilentlyContinue }
Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -match '(?i)bootid\.sh|/wslg' -and $_.Name -notmatch 'wslservice' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
Start-Sleep -Seconds 2
& wsl.exe --shutdown 2>&1 | Out-Null
for ($i=0; $i -lt 20; $i++) { Start-Sleep -Seconds 3; if (-not (Get-Process vmmemWSL -ErrorAction SilentlyContinue)) { break } }
"vmmemWSL_running=" + [bool](Get-Process vmmemWSL -ErrorAction SilentlyContinue)
& wsl.exe -l -v 2>&1 | Out-String
