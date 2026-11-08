$ErrorActionPreference='Continue'
$names = @()
foreach ($f in 'C:\Users\koosh\wsl-task-state.json','C:\Users\koosh\wsl-task-state-extra.json') {
  if (Test-Path $f) { (Get-Content $f -Raw | ConvertFrom-Json) | ForEach-Object { if ($_.WasEnabled) { $names += $_.Name } } }
}
foreach ($n in ($names | Select-Object -Unique)) {
  $t = Get-ScheduledTask -TaskName $n -ErrorAction SilentlyContinue
  if ($t) { Enable-ScheduledTask -TaskName $n -ErrorAction SilentlyContinue | Out-Null; "ENABLED  $n" }
  else { "MISSING  $n" }
}
"--- any still-disabled WSL-ish tasks ---"
Get-ScheduledTask | Where-Object { $_.State -eq 'Disabled' -and ($_.TaskName -match '(?i)wsl|omni|lane-|PlaneBackup|InstinctWSL') } | Select-Object TaskName | Format-Table -AutoSize | Out-String -Width 60
