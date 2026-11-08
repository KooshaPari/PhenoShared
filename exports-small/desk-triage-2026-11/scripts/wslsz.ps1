$ErrorActionPreference='SilentlyContinue'
"=== D:\WSL ==="
Get-ChildItem 'D:\WSL' -Recurse -File -Depth 2 | Select-Object FullName,@{n='GB';e={[math]::Round($_.Length/1GB,1)}},LastWriteTime | Sort-Object GB -Descending | Select-Object -First 8 | Format-Table -AutoSize | Out-String -Width 140
"=== Running game / heavy apps ==="
Get-Process Cities2,Rainmeter,NZXT* -ErrorAction SilentlyContinue | Select-Object Name,Id,@{n='CPU_s';e={[math]::Round($_.CPU,0)}},@{n='WS_MB';e={[math]::Round($_.WS/1MB,0)}},Path | Format-Table -AutoSize | Out-String -Width 150
