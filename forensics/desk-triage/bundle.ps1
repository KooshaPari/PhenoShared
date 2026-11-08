$ErrorActionPreference='Continue'
$git = (Get-Command git -ErrorAction SilentlyContinue).Source
$out = 'C:\Users\koosh\Authvault-backup.bundle'
& $git -C 'E:\Authvault' bundle create $out --all 2>&1 | Out-String
if (Test-Path $out) { "bundle_MB=" + [math]::Round((Get-Item $out).Length/1MB,2) } else { "BUNDLE FAILED" }
"--- bundled refs ---"
& $git -C 'E:\Authvault' log --oneline -1 2>&1 | Out-String
