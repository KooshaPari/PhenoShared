param(
 [Parameter(Mandatory=$true)][string]$LogPath,
 [int]$Seconds=3600,
 [int]$CaptureThresholdSeconds=8
)
$ErrorActionPreference='Stop'
$seen=New-Object 'System.Collections.Generic.HashSet[string]'
$pending=@{}
$nullSince=$null
$started=Get-Date
$end=$started.AddSeconds($Seconds)
$nextHeartbeat=$started.AddSeconds(30)
Write-Output "Watching for investigation triggers in $LogPath. This watcher never resets input or stops applications."
while ((Get-Date) -lt $end) {
 if (Test-Path -LiteralPath $LogPath) {
  foreach($line in @(Get-Content -LiteralPath $LogPath -Tail 250)) {
   try {$e=$line | ConvertFrom-Json -ErrorAction Stop} catch {continue}
   $identity=([string]$e.time)+':'+([string]$e.eventId)+':'+([string]$e.window)
   if(-not $seen.Add($identity)){continue}
   $key=([string]$e.pid)+':'+([string]$e.window)
   if($e.eventId -eq 8){$pending[$key]=$e}
   elseif($e.eventId -eq 9){$pending.Remove($key)}
   elseif($e.eventId -eq 32){
    Write-Output ('INVESTIGATION_TRIGGER desktop-switch '+$e.time+' (may be recovery, lock/unlock, or another desktop transition)')
    exit 0
   }
   elseif($e.eventId -eq 256){
    if($e.window -eq 0){$nullSince=[datetimeoffset]::Parse($e.time)} else {$nullSince=$null}
   }
  }
 }
 foreach($entry in @($pending.GetEnumerator())) {
  $e=$entry.Value
  $age=([datetimeoffset]::Now-[datetimeoffset]::Parse($e.time)).TotalSeconds
  if($age -ge $CaptureThresholdSeconds){
   Write-Output ('INVESTIGATION_TRIGGER sustained-capture '+($e | ConvertTo-Json -Compress)+' (may be an intentional drag, not proof of a fault)')
   exit 0
  }
 }
 if($nullSince -and ([datetimeoffset]::Now-$nullSince).TotalSeconds -ge 3){
  Write-Output ('INVESTIGATION_TRIGGER foreground-null since '+$nullSince.ToString('o')+' (not proof of a fault)')
  exit 0
 }
 if((Get-Date) -ge $nextHeartbeat){
  $elapsed=[int]((Get-Date)-$started).TotalSeconds
  Write-Output "JCODE_PROGRESS {`"current`":$elapsed,`"total`":$Seconds,`"unit`":`"seconds`",`"message`":`"Watching for input investigation triggers`"}"
  $nextHeartbeat=(Get-Date).AddSeconds(30)
 }
 Start-Sleep -Seconds 1
}
Write-Output 'NO_INVESTIGATION_TRIGGER within the bounded observation period. This does not establish that clicks worked throughout.'
