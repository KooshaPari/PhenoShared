$ErrorActionPreference='Continue'
$extra = @('WSL-Fedora-KeepAlive')
$st = 'C:\Users\koosh\wsl-task-state-extra.json'
$rec = @()
foreach ($t in $extra) {
  $task = Get-ScheduledTask -TaskName $t -ErrorAction SilentlyContinue
  if ($task) { $rec += [pscustomobject]@{Name=$t; WasEnabled=($task.State -ne 'Disabled')}; Disable-ScheduledTask -TaskName $t -ErrorAction SilentlyContinue | Out-Null; "DISABLED $t" }
}
$rec | ConvertTo-Json | Set-Content -Path $st
& wsl.exe --terminate FedoraLinux-44 2>&1 | Out-Null
Start-Sleep -Seconds 3
& wsl.exe --shutdown 2>&1 | Out-Null
Start-Sleep -Seconds 5
"vmmemWSL=" + [bool](Get-Process vmmemWSL -ErrorAction SilentlyContinue)
"--- set-sparse ---"
& wsl.exe --manage FedoraLinux-44 --set-sparse true 2>&1 | Out-String
"--- state ---"
& wsl.exe -l -v 2>&1 | Out-String
