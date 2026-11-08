$ErrorActionPreference='SilentlyContinue'
"=== Ethernet 2 advanced properties ==="
Get-NetAdapterAdvancedProperty -Name 'Ethernet 2' |
  Where-Object { $_.DisplayName -match 'Speed|Duplex|Energy|Green|Flow|Jumbo|Interrupt|Power' } |
  Select-Object DisplayName,DisplayValue | Format-Table -AutoSize | Out-String -Width 110
"=== Link detail ==="
Get-NetAdapter -Name 'Ethernet 2' | Select-Object Name,LinkSpeed,FullDuplex,MediaConnectionState,DriverVersion,ifIndex | Format-List | Out-String -Width 100
"=== All up adapters with speed ==="
Get-NetAdapter | Where-Object Status -eq 'Up' | Select-Object Name,LinkSpeed,InterfaceDescription | Format-Table -AutoSize | Out-String -Width 130
