$ErrorActionPreference='Stop'
try {
 $identity=[Security.Principal.WindowsIdentity]::GetCurrent().User.Value
 $message=& (Join-Path $PSScriptRoot 'guardian.ps1') -Source 'C:\Users\koosh\agents\sandbox\herdr-independent-fixture-20261103\fixture-scheduled.json' -Destination 'C:\Users\koosh\agents\sandbox\herdr-independent-fixture-20261103\output-scheduled'
 @('RESULT=PASS','IDENTITY='+$identity,'MESSAGE='+$message) | Set-Content -Encoding utf8 -LiteralPath (Join-Path $PSScriptRoot 'scheduled-fresh-receipt.txt')
 exit 0
} catch {
 @('RESULT=FAIL','TYPE='+$_.Exception.GetType().Name) | Set-Content -Encoding utf8 -LiteralPath (Join-Path $PSScriptRoot 'scheduled-fresh-receipt.txt')
 exit 1
}