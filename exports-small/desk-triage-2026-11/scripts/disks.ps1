$ErrorActionPreference='Continue'
$isAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
"ADMIN=$isAdmin"
""
"=== Physical disks ==="
foreach ($d in (Get-PhysicalDisk)) {
  "Disk {0}: {1} | {2} | {3} GB | Health={4} | Op={5}" -f $d.DeviceId,$d.FriendlyName,$d.MediaType,[math]::Round($d.Size/1GB,1),$d.HealthStatus,$d.OperationalStatus
  try {
    $r = $d | Get-StorageReliabilityCounter -ErrorAction Stop
    "   Temp_C={0} PowerOnHrs={1} Wear={2} StartStop={3} LoadUnload={4}" -f $r.Temperature,$r.PowerOnHours,$r.Wear,$r.StartStopCycleCount,$r.LoadUnloadCycleCount
    "   ReadErr={0}/{1}unc WriteErr={2}/{3}unc FlushLatMax={4}" -f $r.ReadErrorsTotal,$r.ReadErrorsUncorrected,$r.WriteErrorsTotal,$r.WriteErrorsUncorrected,$r.FlushLatencyMax
  } catch { "   RELIABILITY_ERR: " + $_.Exception.Message }
}
""
"=== SMART failure-predict (WMI) ==="
try {
  Get-CimInstance -Namespace root\wmi -ClassName MSStorageDriver_FailurePredictStatus -ErrorAction Stop |
    Select-Object InstanceName,PredictFailure,Reason | Format-Table -AutoSize | Out-String -Width 120
} catch { "   SMART_WMI_ERR: " + $_.Exception.Message }
