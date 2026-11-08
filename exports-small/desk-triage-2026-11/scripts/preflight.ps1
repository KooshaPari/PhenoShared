$ErrorActionPreference='SilentlyContinue'
"=== Distros ==="
wsl -l -v 2>&1 | Out-String
"=== Tooling ==="
if (Get-Command Optimize-VHD -ErrorAction SilentlyContinue) { "Optimize-VHD: AVAILABLE" } else { "Optimize-VHD: MISSING" }
if (Get-Command diskpart -ErrorAction SilentlyContinue) { "diskpart: AVAILABLE" } else { "diskpart: MISSING" }
"=== vhdx ==="
$v = Get-Item 'D:\WSL\FedoraLinux-44-active\ext4.vhdx'
"path={0}" -f $v.FullName
"size_GB={0}" -f [math]::Round($v.Length/1GB,2)
"last_write={0}" -f $v.LastWriteTime
"=== Volumes before ==="
foreach($l in 'C','D','E','G'){ $x=Get-Volume -DriveLetter $l; "{0}: free={1}GB of {2}GB" -f $l,[math]::Round($x.SizeRemaining/1GB,1),[math]::Round($x.Size/1GB,0) }
"=== vmmem / WSL processes ==="
Get-Process vmmemWSL,vmmem,wslservice,wslhost -ErrorAction SilentlyContinue | Select-Object Name,Id,@{n='WS_GB';e={[math]::Round($_.WS/1GB,2)}} | Format-Table -AutoSize | Out-String -Width 60
