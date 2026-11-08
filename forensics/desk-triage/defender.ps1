$ErrorActionPreference='SilentlyContinue'
$p = Get-MpPreference
"RealTimeProtectionDisabled=" + (Get-MpComputerStatus).RealTimeProtectionEnabled
"=== Exclusion paths ==="
if ($p.ExclusionPath) { $p.ExclusionPath } else { "(none)" }
"=== Exclusion processes ==="
if ($p.ExclusionProcess) { $p.ExclusionProcess } else { "(none)" }
"=== Scan status ==="
$s = Get-MpComputerStatus
"QuickScanStartTime={0}  FullScanStartTime={1}  ScanInProgress={2}" -f $s.QuickScanStartTime,$s.FullScanStartTime,$s.ScanInProgress
"AntivirusEnabled={0}  BehaviorMonitor={1}" -f $s.AntivirusEnabled,$s.BehaviorMonitorEnabled
