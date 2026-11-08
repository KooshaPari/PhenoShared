$ErrorActionPreference='Continue'
$log = 'C:\Users\koosh\wsl-export.log'
"=== export start $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') ===" | Set-Content $log
"free_E_GB_before=" + [math]::Round((Get-Volume -DriveLetter E).SizeRemaining/1GB,1) | Add-Content $log
"--- terminating WSL ---" | Add-Content $log
& wsl.exe --terminate FedoraLinux-44 2>&1 | Out-Null
Start-Sleep -Seconds 5
& wsl.exe --shutdown 2>&1 | Out-Null
Start-Sleep -Seconds 8
"vmmemWSL=" + [bool](Get-Process vmmemWSL -ErrorAction SilentlyContinue) | Add-Content $log
"--- exporting to E:\wsl-export.tar ---" | Add-Content $log
if (Test-Path 'E:\wsl-export.tar') { "existing tar present, removing" | Add-Content $log; Remove-Item 'E:\wsl-export.tar' -Force -ErrorAction SilentlyContinue }
$t0 = Get-Date
& wsl.exe --export FedoraLinux-44 'E:\wsl-export.tar' 2>&1 | Add-Content $log
$code = $LASTEXITCODE
"export_exit=$code elapsed_min=" + [math]::Round(((Get-Date)-$t0).TotalMinutes,1) | Add-Content $log
if (Test-Path 'E:\wsl-export.tar') {
  "tar_GB=" + [math]::Round((Get-Item 'E:\wsl-export.tar').Length/1GB,1) | Add-Content $log
} else { "TAR MISSING" | Add-Content $log }
"free_E_GB_after=" + [math]::Round((Get-Volume -DriveLetter E).SizeRemaining/1GB,1) | Add-Content $log
"=== EXPORT DONE ===" | Add-Content $log
