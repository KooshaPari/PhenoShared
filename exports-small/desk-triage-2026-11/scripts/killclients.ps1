$ErrorActionPreference='Continue'
$victims = Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -match '(?i)wsl.*(bash -s|uptime -s)|bootid\.sh' }
foreach ($v in $victims) { "killing $($v.ProcessId) $($v.Name)" ; Stop-Process -Id $v.ProcessId -Force -ErrorAction SilentlyContinue }
Start-Sleep -Seconds 3
Get-Process wsl,wslhost,wslrelay,msrdc -ErrorAction SilentlyContinue | ForEach-Object { "killing $($_.Id) $($_.Name)"; Stop-Process -Id $_.Id -Force -ErrorAction SilentlyContinue }
Start-Sleep -Seconds 3
& wsl.exe --shutdown 2>&1 | Out-Null
Start-Sleep -Seconds 8
"vmmemWSL=" + [bool](Get-Process vmmemWSL -ErrorAction SilentlyContinue)
& wsl.exe -l -v 2>&1 | Out-String
