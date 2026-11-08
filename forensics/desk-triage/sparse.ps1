$ErrorActionPreference='Continue'
"stopping WSLService"
Stop-Service WSLService -Force -ErrorAction SilentlyContinue
Start-Sleep -Seconds 6
"vmmemWSL_after_stop=" + [bool](Get-Process vmmemWSL -ErrorAction SilentlyContinue)
"starting WSLService"
Start-Service WSLService -ErrorAction SilentlyContinue
Start-Sleep -Seconds 5
"vmmemWSL_after_start=" + [bool](Get-Process vmmemWSL -ErrorAction SilentlyContinue)
"--- set-sparse ---"
& wsl.exe --manage FedoraLinux-44 --set-sparse true 2>&1 | Out-String
"--- distro state ---"
& wsl.exe -l -v 2>&1 | Out-String
