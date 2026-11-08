$ErrorActionPreference='Continue'
$state = 'C:\Users\koosh\wsl-task-state.json'
$targets = @('InstinctWSLFleet','lane-omnirollback2','lane-omnistage1','lane-omnistage2','omni-econ-sync','PlaneBackup','WSL KeepAlive KCode','WSL-Fedora-Logon','WSL-NeverIdle-FedoraLinux44','wslkeep-durable')
$rec = @()
foreach ($t in $targets) {
  $task = Get-ScheduledTask -TaskName $t -ErrorAction SilentlyContinue
  if ($task) {
    $rec += [pscustomobject]@{ Name=$t; WasEnabled = ($task.State -ne 'Disabled') }
    if ($task.State -ne 'Disabled') { Disable-ScheduledTask -TaskName $t -ErrorAction SilentlyContinue | Out-Null }
  }
}
$rec | ConvertTo-Json | Set-Content -Path $state
"disabled_tasks=" + (($rec | Where-Object WasEnabled | ForEach-Object Name) -join ', ')
"--- killing watchdogs ---"
Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -match '(?i)bootid\.sh|wslkeep-durable|WSL-NeverIdle' } | ForEach-Object {
  "kill pid=" + $_.ProcessId + " " + $_.Name
  Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue
}
Start-Sleep -Seconds 2
& wsl.exe --shutdown 2>&1 | Out-Null
for ($i=0; $i -lt 15; $i++) { Start-Sleep -Seconds 2; if (-not (Get-Process vmmemWSL -ErrorAction SilentlyContinue)) { break } }
"vmmemWSL_running=" + [bool](Get-Process vmmemWSL -ErrorAction SilentlyContinue)
& wsl.exe -l -v 2>&1 | Out-String
