$ErrorActionPreference='SilentlyContinue'
$names = @{5='Reallocated_Sector_Ct';9='Power_On_Hours';187='Reported_Uncorrect';188='Command_Timeout';196='Realloc_Event_Count';197='Current_Pending_Sector';198='Offline_Uncorrectable';199='UDMA_CRC_Error_Count';194='Temperature_C';1='Raw_Read_Error_Rate';7='Seek_Error_Rate';200='Multi_Zone_Error_Rate'}
foreach ($inst in (Get-CimInstance -Namespace root\wmi -ClassName MSStorageDriver_ATAPISmartData)) {
  $tag = if ($inst.InstanceName -match 'ST2000') {'SEAGATE 2TB (E:)'} elseif ($inst.InstanceName -match 'WD10') {'WD 1TB (D:)'} else {$inst.InstanceName}
  "=== $tag ==="
  $b = $inst.VendorSpecific
  for ($i=0; $i -lt 30; $i++) {
    $o = 2 + ($i*12)
    if ($o+11 -ge $b.Length) { break }
    $id = [int]$b[$o]
    if ($id -eq 0) { continue }
    $raw = 0L
    for ($k=10; $k -ge 5; $k--) { $raw = ($raw -shl 8) -bor [int]$b[$o+$k] }
    $nm = $names[$id]
    if ($nm) { "  {0,-26} norm={1,-4} worst={2,-4} raw={3}" -f $nm,[int]$b[$o+3],[int]$b[$o+4],$raw }
  }
  ""
}
