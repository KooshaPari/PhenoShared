$ErrorActionPreference='SilentlyContinue'
"=== Disk -> Partition -> Volume ==="
Get-Partition | Where-Object DriveLetter | ForEach-Object {
  $d = Get-Disk -Number $_.DiskNumber
  $v = Get-Volume -DriveLetter $_.DriveLetter
  "{0}: disk={1} [{2} {3}] part={4}GB free={5}GB  label='{6}'" -f $_.DriveLetter,$_.DiskNumber,$d.FriendlyName,$d.MediaType,[math]::Round($_.Size/1GB,0),[math]::Round($v.SizeRemaining/1GB,0),$v.FileSystemLabel
}
""
"=== Volume health ==="
Get-Volume | Where-Object DriveLetter | Select-Object DriveLetter,FileSystem,HealthStatus,DriveType,@{n='SizeGB';e={[math]::Round($_.Size/1GB,0)}},@{n='FreeGB';e={[math]::Round($_.SizeRemaining/1GB,0)}} | Format-Table -AutoSize | Out-String -Width 100
