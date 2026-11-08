$ErrorActionPreference='SilentlyContinue'
Get-ScheduledTask | Where-Object { $_.TaskName -match '(?i)keepalive' -or $_.TaskName -match '(?i)keep.alive' -or $_.TaskName -match '(?i)fedora' } |
  Select-Object TaskName,TaskPath,State | Format-Table -AutoSize | Out-String -Width 100
"--- any task whose Action mentions wsl ---"
Get-ScheduledTask | ForEach-Object {
  $t=$_; $a=($t.Actions | ForEach-Object { "$($_.Execute) $($_.Arguments)" }) -join ' '
  if ($a -match '(?i)wsl') { "{0,-42} state={1,-10}" -f $t.TaskName,$t.State }
}
