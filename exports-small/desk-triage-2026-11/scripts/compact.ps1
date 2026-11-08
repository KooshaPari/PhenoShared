$ErrorActionPreference = 'Stop'
$log = 'C:\Users\koosh\wsl-compact.log'
function W($m) { $line = "{0}  {1}" -f (Get-Date -Format 'yyyy-MM-dd HH:mm:ss'), $m; Add-Content -Path $log -Value $line }
Set-Content -Path $log -Value "=== WSL vhdx compaction start ==="
$p = 'D:\WSL\FedoraLinux-44-active\ext4.vhdx'
try {
  $before = (Get-Item $p).Length / 1GB
  W ("before_GB=" + [math]::Round($before,2))
  W ("free_D_before_GB=" + [math]::Round((Get-Volume -DriveLetter D).SizeRemaining/1GB,2))
  W "running wsl --shutdown"
  & wsl.exe --shutdown 2>&1 | Out-Null
  for ($i = 0; $i -lt 20; $i++) {
    Start-Sleep -Seconds 3
    if (-not (Get-Process vmmemWSL -ErrorAction SilentlyContinue)) { break }
  }
  $still = [bool](Get-Process vmmemWSL -ErrorAction SilentlyContinue)
  W ("vmmemWSL_still_running=" + $still)
  if ($still) { W "ABORT: WSL would not stay down (auto-restart detected)"; exit 2 }
  $t0 = Get-Date
  W "Optimize-VHD -Mode Full starting"
  Optimize-VHD -Path $p -Mode Full -ErrorAction Stop
  $mins = [math]::Round(((Get-Date) - $t0).TotalMinutes,1)
  $after = (Get-Item $p).Length / 1GB
  W ("after_GB=" + [math]::Round($after,2))
  W ("reclaimed_GB=" + [math]::Round($before - $after,2))
  W ("elapsed_min=" + $mins)
  W ("free_D_after_GB=" + [math]::Round((Get-Volume -DriveLetter D).SizeRemaining/1GB,2))
  W "DONE_OK"
} catch {
  W ("FAILED: " + $_.Exception.Message)
  W "DONE_ERR"
}
