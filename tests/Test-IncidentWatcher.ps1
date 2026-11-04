$ErrorActionPreference='Stop'
$watcher=Join-Path $PSScriptRoot '..\watch-input-incident.ps1'
$fixtureDir=Join-Path $PSScriptRoot ('..\backups\watcher-tests-'+[guid]::NewGuid().ToString('N'))
[void][IO.Directory]::CreateDirectory($fixtureDir)
$old=[datetimeoffset]::Now.AddSeconds(-30).ToString('o')
$now=[datetimeoffset]::Now.ToString('o')
function EventRow($id,$time,$window=100) {
 [ordered]@{time=$time;eventId=$id;pid=42;window=$window;process='synthetic-fixture';windowClass='SyntheticFixture'} | ConvertTo-Json -Compress
}
function Check($name,$rows,$expected) {
 $path=Join-Path $fixtureDir ($name+'.jsonl')
 $rows | Set-Content -LiteralPath $path
 $output=@(& "$PSHOME\powershell.exe" -NoProfile -NonInteractive -File $watcher -LogPath $path -Seconds 1)
 if($LASTEXITCODE -ne 0){throw "$name failed with exit code $LASTEXITCODE"}
 $joined=$output -join "`n"
 if($joined -notmatch [regex]::Escape($expected)){throw "${name}: expected '$expected', got '$joined'"}
 Write-Output "PASS $name"
}
Check 'paired-capture' @((EventRow 8 $old),(EventRow 9 $now)) 'NO_INVESTIGATION_TRIGGER'
Check 'sustained-capture' @((EventRow 8 $old)) 'INVESTIGATION_TRIGGER sustained-capture'
Check 'desktop-switch' @((EventRow 32 $now 0)) 'INVESTIGATION_TRIGGER desktop-switch'
Check 'sustained-null' @((EventRow 256 $old 0)) 'INVESTIGATION_TRIGGER foreground-null'
Check 'recovered-null' @((EventRow 256 $old 0),(EventRow 256 $now 100)) 'NO_INVESTIGATION_TRIGGER'
Check 'partial-line' @('{"time":') 'NO_INVESTIGATION_TRIGGER'
Write-Output 'Six synthetic watcher tests passed. These test trigger logic, not reproduction of the Windows click failure.'
