param(
 [Parameter(Mandatory=$true)][ValidatePattern('^session_[A-Za-z0-9_]+$')][string]$SessionId,
 [Parameter(Mandatory=$true)][string]$JcodePath,
 [string]$WorkingDirectory=$env:USERPROFILE
)
$ErrorActionPreference='Stop'
if(-not (Test-Path -LiteralPath $JcodePath -PathType Leaf)){throw 'Jcode executable is missing.'}
Set-Location -LiteralPath $WorkingDirectory
$log=Join-Path $PSScriptRoot ('classic-entry-'+(Get-Date -Format 'yyyyMMdd-HHmmss')+'.jsonl')
[ordered]@{time=(Get-Date -Format o);phase='before-client';pid=$PID;sessionId=$SessionId} | ConvertTo-Json -Compress | Add-Content -LiteralPath $log
Write-Host 'Jcode classic-console comparison. Existing terminal windows and files are unchanged.'
& $JcodePath --no-update --resume $SessionId -C $WorkingDirectory
$clientExit=$LASTEXITCODE
[ordered]@{time=(Get-Date -Format o);phase='client-returned';pid=$PID;sessionId=$SessionId;exitCode=$clientExit} | ConvertTo-Json -Compress | Add-Content -LiteralPath $log
Write-Host "Jcode returned with exit code $clientExit. This shell remains open so any startup error stays visible."
