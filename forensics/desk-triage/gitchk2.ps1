$ErrorActionPreference='SilentlyContinue'
$git = (Get-Command git -ErrorAction SilentlyContinue).Source
foreach ($p in 'E:\AgilePlus','E:\Apisync') {
  "=== $p ==="
  $s = & $git -C $p status --porcelain 2>&1
  $mod = ($s | Where-Object { $_ -match '^( M|M |MM|A |D |R )' }).Count
  $unt = ($s | Where-Object { $_ -match '^\?\?' }).Count
  "modified_tracked=$mod  untracked=$unt"
  "--- modified tracked (max 12) ---"
  $s | Where-Object { $_ -match '^( M|M |MM|A |D |R )' } | Select-Object -First 12
  "--- untracked (max 12) ---"
  $s | Where-Object { $_ -match '^\?\?' } | Select-Object -First 12
}
