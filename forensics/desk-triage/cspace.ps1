$ErrorActionPreference='SilentlyContinue'
"=== C: free ==="
"{0} GB free" -f [math]::Round((Get-Volume -DriveLetter C).SizeRemaining/1GB,1)
"=== known big items ==="
foreach ($p in 'C:\pagefile.sys','C:\hiberfil.sys','C:\swapfile.sys','C:\Windows.old','C:\$Windows.~WS','C:\$SysReset','C:\Windows\SoftwareDistribution\Download') {
  if (Test-Path $p) {
    $i = Get-Item $p -Force
    if ($i.PSIsContainer) {
      $s = (Get-ChildItem $p -Recurse -Force -File -ErrorAction SilentlyContinue | Measure-Object Length -Sum)
      "{0,-45} {1} GB (dir)" -f $p, [math]::Round($s.Sum/1GB,1)
    } else { "{0,-45} {1} GB" -f $p, [math]::Round($i.Length/1GB,1) }
  } else { "{0,-45} absent" -f $p }
}
"=== pagefile config ==="
Get-CimInstance Win32_PageFileSetting | Select-Object Name,InitialSize,MaximumSize | Format-Table -AutoSize | Out-String
