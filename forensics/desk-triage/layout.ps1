$ErrorActionPreference='SilentlyContinue'
"=== E:\ top level (ST2000DM008, 3114 bad blocks) ==="
Get-ChildItem 'E:\' -Force | Select-Object Mode,Name | Format-Table -AutoSize | Out-String -Width 90
"=== D:\ top level (WD10EZEX, 50GB free) ==="
Get-ChildItem 'D:\' -Force | Select-Object Mode,Name | Format-Table -AutoSize | Out-String -Width 90
"=== .wslconfig ==="
$p = Join-Path $env:USERPROFILE '.wslconfig'
if (Test-Path $p) { Get-Content $p } else { 'NO .wslconfig (defaults: all CPUs, 50% RAM)' }
"=== WSL vhdx under LOCALAPPDATA ==="
Get-ChildItem $env:LOCALAPPDATA -Filter *.vhdx -Recurse -Depth 4 -ErrorAction SilentlyContinue |
  Select-Object FullName,@{n='GB';e={[math]::Round($_.Length/1GB,1)}} | Format-Table -AutoSize | Out-String -Width 130
