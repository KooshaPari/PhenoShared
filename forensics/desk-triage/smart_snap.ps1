$ErrorActionPreference='SilentlyContinue'
$names = @{5='Reallocated';197='Pending';198='OfflineUnc';199='CRC';187='ReportedUnc'}
foreach ($inst in (Get-CimInstance -Namespace root\wmi -ClassName MSStorageDriver_ATAPISmartData)) {
  $tag = if ($inst.InstanceName -match 'ST2000') {'SEAGATE(E:)'} elseif ($inst.InstanceName -match 'WD10') {'WD(D:)'} else {'other'}
  $b = $inst.VendorSpecific; $out = @()
  for ($i=0; $i -lt 30; $i++) { $o = 2 + ($i*12); if ($o+11 -ge $b.Length) { break }
    $id = [int]$b[$o]; if (-not $names[$id]) { continue }
    $raw = 0L; for ($k=10; $k -ge 5; $k--) { $raw = ($raw -shl 8) -bor [int]$b[$o+$k] }
    $out += ("{0}={1}" -f $names[$id],$raw) }
  "{0}: {1}" -f $tag, ($out -join '  ')
}
