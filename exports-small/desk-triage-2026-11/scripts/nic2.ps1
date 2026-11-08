$ErrorActionPreference='SilentlyContinue'
"=== Ethernet 2 detail ==="
Get-NetAdapter -Name 'Ethernet 2' | Select-Object Name,Status,LinkSpeed,FullDuplex,MediaConnectionState,DriverProvider,DriverVersion,DriverDate,MacAddress,ifIndex | Format-List | Out-String -Width 100
"=== Speed & Duplex allowed values ==="
$p = Get-NetAdapterAdvancedProperty -Name 'Ethernet 2' | Where-Object { $_.RegistryKeyword -match '(?i)SpeedDuplex|Speed|Duplex' }
$p | Select-Object DisplayName,DisplayValue,RegistryKeyword,ValidDisplayValues | Format-List | Out-String -Width 140
"=== link up/down events (7d) ==="
Get-WinEvent -FilterHashtable @{LogName='System'; StartTime=(Get-Date).AddDays(-7); ProviderName='Microsoft-Windows-NDIS','e1i68x64','Intel(R) Ethernet Controller I225-V','e1rexpress'} -ErrorAction SilentlyContinue |
  Group-Object Id | Sort-Object Count -Descending | Select-Object -First 6 Count,Name | Format-Table -AutoSize | Out-String -Width 50
"=== other physical ethernet candidates ==="
Get-NetAdapter -Physical | Select-Object Name,InterfaceDescription,Status,LinkSpeed | Format-Table -AutoSize | Out-String -Width 110
