$ErrorActionPreference='Stop'
$p = Join-Path $env:USERPROFILE '.wslconfig'
$bak = "$p.bak-$(Get-Date -Format yyyyMMdd-HHmmss)"
Copy-Item $p $bak -Force
"backup: $bak"
$new = @"
[general]
instanceIdleTimeout=-1

[wsl2]
swapFile=G:\\WSL\\koosh-swap\\swap.vhdx
swap=16GB
vmIdleTimeout=2147483647
memory=24GB
processors=12
autoMemoryReclaim=gradual
"@
Set-Content -Path $p -Value $new -Encoding ASCII
"--- new .wslconfig ---"
Get-Content $p
