$ErrorActionPreference='SilentlyContinue'
function Snap { param($L) $v=Get-Volume -DriveLetter $L; [math]::Round($v.SizeRemaining/1GB,2) }
$aD=Snap D; $aE=Snap E; $aC=Snap C; $aG=Snap G
"t0  C={0} D={1} E={2} G={3}" -f $aC,$aD,$aE,$aG
Start-Sleep -Seconds 60
$bD=Snap D; $bE=Snap E; $bC=Snap C; $bG=Snap G
"t60 C={0} D={1} E={2} G={3}" -f $bC,$bD,$bE,$bG
"delta_GB  C={0} D={1} E={2} G={3}" -f [math]::Round($bC-$aC,2),[math]::Round($bD-$aD,2),[math]::Round($bE-$aE,2),[math]::Round($bG-$aG,2)
""
"=== E: volume detail ==="
Get-Volume -DriveLetter E | Select-Object DriveLetter,FileSystem,HealthStatus,OperationalStatus,DriveType,AllocationUnitSize,@{n='SizeGB';e={[math]::Round($_.Size/1GB,1)}} | Format-List | Out-String -Width 100
