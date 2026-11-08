$ErrorActionPreference='Continue'
$j = Get-Content 'C:\Users\koosh\wsl-task-state.json' -Raw | ConvertFrom-Json
foreach ($e in $j) {
  if ($e.WasEnabled) {
    $t = Get-ScheduledTask -TaskName $e.Name -ErrorAction SilentlyContinue
    if ($t) { Enable-ScheduledTask -TaskName $e.Name -ErrorAction SilentlyContinue | Out-Null; "ENABLED  $($e.Name)" }
    else { "MISSING  $($e.Name)" }
  }
}
"--- starting WSL ---"
& wsl.exe -d FedoraLinux-44 -u root --exec /bin/true 2>&1 | Out-Null
for ($i=0; $i -lt 10; $i++) { Start-Sleep -Seconds 3; if (Get-Process vmmemWSL -ErrorAction SilentlyContinue) { break } }
"vmmemWSL=" + [bool](Get-Process vmmemWSL -ErrorAction SilentlyContinue)
& wsl.exe -l -v 2>&1 | Out-String
"--- inside WSL ---"
& wsl.exe -e bash -lc "nproc; free -m | head -2; systemctl is-system-running" 2>&1 | Out-String
