$ErrorActionPreference='SilentlyContinue'
"=== Disk queue / latency (2s sample) ==="
$paths = @('\PhysicalDisk(*)\Current Disk Queue Length','\PhysicalDisk(*)\Avg. Disk sec/Read','\PhysicalDisk(*)\Avg. Disk sec/Write','\PhysicalDisk(*)\Disk Reads/sec','\PhysicalDisk(*)\Disk Writes/sec','\PhysicalDisk(*)\% Idle Time')
$r = Get-Counter $paths -SampleInterval 2 -MaxSamples 1
$r.CounterSamples | ForEach-Object { [pscustomobject]@{ C=($_.Path.Split('\')[-1]); I=$_.InstanceName; V=[math]::Round($_.CookedValue,4) } } | Format-Table -AutoSize | Out-String -Width 120
"=== Network adapters ==="
Get-NetAdapter | Select-Object Name,InterfaceDescription,Status,LinkSpeed,FullDuplex,MediaConnectionState | Format-Table -AutoSize | Out-String -Width 140
"=== Adapter error counters ==="
Get-NetAdapterStatistics | Select-Object Name,ReceivedBytes,SentBytes,ReceivedPacketErrors,OutboundPacketErrors,ReceivedDiscardedPackets | Format-Table -AutoSize | Out-String -Width 140
"=== Volumes ==="
Get-Volume | Where-Object DriveLetter | Select-Object DriveLetter,FileSystemLabel,FileSystem,HealthStatus,@{n='SizeGB';e={[math]::Round($_.Size/1GB,0)}},@{n='FreeGB';e={[math]::Round($_.SizeRemaining/1GB,0)}} | Format-Table -AutoSize | Out-String -Width 120
