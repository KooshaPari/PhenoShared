$ErrorActionPreference='SilentlyContinue'
$git = (Get-Command git -ErrorAction SilentlyContinue).Source
if (-not $git) { "git NOT FOUND on PATH"; exit }
foreach ($p in 'E:\AgilePlus','E:\Apisync','E:\Authvault') {
  "=== $p ==="
  $dirty = & $git -C $p status --porcelain 2>&1
  $n = ($dirty | Where-Object { $_ -and $_ -notmatch '^fatal' }).Count
  "dirty_entries=$n"
  if ($n -gt 0) { $dirty | Select-Object -First 8 }
  $remote = & $git -C $p remote -v 2>&1 | Select-Object -First 1
  "remote: $remote"
  $br = & $git -C $p rev-parse --abbrev-ref HEAD 2>&1
  "branch: $br"
  $ahead = & $git -C $p rev-list --count '@{u}..HEAD' 2>&1
  "unpushed_commits=$ahead"
}
