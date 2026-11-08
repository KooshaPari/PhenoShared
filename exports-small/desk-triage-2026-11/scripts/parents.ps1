$ErrorActionPreference='SilentlyContinue'
"=== running scheduled tasks ==="
Get-ScheduledTask | Where-Object { $_.State -eq 'Running' } | Select-Object TaskName,TaskPath | Format-Table -AutoSize | Out-String -Width 100
"=== wsl.exe with parent chain ==="
$procs = Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -match '(?i)\bwsl' -and $_.Name -ne 'wslservice.exe' }
foreach ($p in $procs) {
  $par = Get-CimInstance Win32_Process -Filter ("ProcessId=" + $p.ParentProcessId) -ErrorAction SilentlyContinue
  $gp  = if ($par) { Get-CimInstance Win32_Process -Filter ("ProcessId=" + $par.ParentProcessId) -ErrorAction SilentlyContinue }
  "PID {0} {1}" -f $p.ProcessId, $p.Name
  "   CL: " + $(if($p.CommandLine){$p.CommandLine.Substring(0,[Math]::Min(100,$p.CommandLine.Length))})
  "   parent: " + $(if($par){"$($par.ProcessId) $($par.Name)"}else{"(gone)"})
  "   grandparent: " + $(if($gp){"$($gp.ProcessId) $($gp.Name) :: " + $(if($gp.CommandLine){$gp.CommandLine.Substring(0,[Math]::Min(90,$gp.CommandLine.Length))})}else{"(gone)"})
}
