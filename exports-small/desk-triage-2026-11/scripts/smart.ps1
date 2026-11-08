$ErrorActionPreference='SilentlyContinue'
$names = @{5='Reallocated_Sector_Ct';9='Power_On_Hours';187='Reported_Uncorrect';188='Command_Timeout';196='Realloc_Event_Count';197='Current_Pending_Sector';198='Offline_Uncorrectable';199='UDMA_CRC_Error_Count';194='Temperature_C';1='Raw_Read_Error_Rate';7='Seek_Error_Rate'}
$sm = Get-CimInstance -Namespace root\wmi -ClassName MSStorageDriver_ATAPISmartData -ErrorAction SilentlyContinue
if (-not $sm) { "SMART_WMI_UNAVAILABLE"; exit }
foreach ($inst in $sm) {
  "=== $($inst.InstanceName) ==="
  $b = $inst.VendorSpecific
  for ($i=0; $i -lt 30; $i++) {
    $o = 2 + ($i*12)
    if ($o+11 -ge $b.Length) { break }
    $id = [int]$b[$o]
    if ($id -eq 0) { continue }
    $val = [int]$b[$o+3]
    $worst = [int]$b[$o+4]
    $raw = 0L
    for ($k=5; $k -ge 0; $k--) { $raw = ($raw -shl 8) -bor [int]$b[$o+$k] }
    $nm = $names[$id]
    if ($nm) { "  id=$id {0,-26} value={1,-4} worst={2,-4} raw={3}" -f $nm,$val,$worst,$raw }
  }
  ""
}
