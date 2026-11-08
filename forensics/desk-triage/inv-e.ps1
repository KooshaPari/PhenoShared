$ErrorActionPreference='SilentlyContinue'
$out = 'C:\Users\koosh\e-inventory.txt'
"=== E: top-level (name, entries, last write) ===" | Set-Content $out
Get-ChildItem 'E:\' -Force -Directory | ForEach-Object {
  $n = (Get-ChildItem $_.FullName -Force -ErrorAction SilentlyContinue | Measure-Object).Count
  "{0,-40} entries={1,-6} lastwrite={2}" -f $_.Name, $n, $_.LastWriteTime.ToString('yyyy-MM-dd') | Add-Content $out
}
"=== root files ===" | Add-Content $out
Get-ChildItem 'E:\' -Force -File | ForEach-Object { "{0}  {1} MB" -f $_.Name, [math]::Round($_.Length/1MB,1) | Add-Content $out }
"DONE" | Add-Content $out
