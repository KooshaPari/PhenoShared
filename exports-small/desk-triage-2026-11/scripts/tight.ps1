$ErrorActionPreference='Continue'
& wsl.exe --terminate FedoraLinux-44 2>&1 | Out-Null
Start-Sleep -Seconds 2
& wsl.exe --shutdown 2>&1 | Out-Null
Start-Sleep -Seconds 2
"vmmemWSL=" + [bool](Get-Process vmmemWSL -ErrorAction SilentlyContinue)
"--- attempt set-sparse ---"
$out = & wsl.exe --manage FedoraLinux-44 --set-sparse true 2>&1 | Out-String
$out
"--- state ---"
& wsl.exe -l -v 2>&1 | Out-String
