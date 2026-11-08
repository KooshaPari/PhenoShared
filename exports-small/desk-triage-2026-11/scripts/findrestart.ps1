$ErrorActionPreference='SilentlyContinue'
"=== Scheduled tasks referencing wsl ==="
Get-ScheduledTask | ForEach-Object {
  $t=$_; $a=($t.Actions | ForEach-Object { "$($_.Execute) $($_.Arguments)" }) -join ' ;; '
  if ($a -match '(?i)wsl') { "{0,-40} state={1,-10} {2}" -f $t.TaskName,$t.State,$a }
}
""
"=== Processes whose cmdline mentions wsl ==="
Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -match '(?i)\bwsl' } |
  Select-Object ProcessId,ParentProcessId,Name,@{n='CL';e={$_.CommandLine.Substring(0,[Math]::Min(150,$_.CommandLine.Length))}} |
  Format-Table -AutoSize | Out-String -Width 200
""
"=== vmmemWSL start time ==="
Get-Process vmmemWSL | Select-Object Id,StartTime | Format-Table -AutoSize | Out-String -Width 60
""
"=== Startup folder links ==="
Get-ChildItem "$env:APPDATA\Microsoft\Windows\Start Menu\Programs\Startup" | Select-Object Name | Format-Table -AutoSize | Out-String -Width 80
