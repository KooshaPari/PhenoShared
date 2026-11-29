<#
  tick-ledger.ps1 — make a stopped heartbeat visible in one line

  WHY THIS EXISTS
  ===============
  On 2026-11-28 the lane's heartbeat was armed at 13:51:48Z and then silently stopped. Nothing was
  armed by 01:34:27Z the next morning, no tick had been delivered in between, and the gap was only
  noticed because a human resumed the session ~11h45m later. docs/FLEET-TICK-DISCIPLINE.md already
  names this failure in one line — "unarmed schedule: the series simply stops" — but naming it was
  not enough. The absence had to be reconstructed from memory instead of read off an instrument.

  This ledger cannot detect its own absence either: nothing runs while the tick is dead. What it does
  is remove the reconstruction. The FIRST thing the next tick does is print how long it has been, so
  a lapse is a number on one line rather than an inference about what did not happen.

  The honest limits, stated so nobody over-trusts it:
    - If no tick runs, no row is written. Silence is not self-reporting.
    - A gap figure measures TIME SINCE THE LAST ROW, not scheduler health. Per the discipline doc,
      lateness is a proxy for idleness; queue-until-wake makes the two indistinguishable from inside.
    - It is host-local runtime data by policy, not storage of record. The durable narrative lives in
      the committed documents.

  USAGE
    pwsh -NoProfile -ExecutionPolicy Bypass -File scripts\tick-ledger.ps1
    pwsh -NoProfile -ExecutionPolicy Bypass -File scripts\tick-ledger.ps1 -Note 'post-gap resume'
    pwsh -NoProfile -ExecutionPolicy Bypass -File scripts\tick-ledger.ps1 -ReadOnly

  EXIT CODE is always 0: this is an instrument. `LEDGER_GAP_ALERT` carries the judgement.
#>

# PositionalBinding=$false is deliberate. Measured failure 2026-11-29T01:49Z: called as
#   pwsh -File tick-ledger.ps1 -Note 'tick after nixos resolution'
# through cmd.exe, where SINGLE QUOTES ARE NOT QUOTES. The note became four positional arguments and
# `nixos` was bound to ExpectedSeconds, producing "Cannot convert value \"nixos\" to type System.Int32".
# The error was loud only by luck: had the stray word been numeric it would have silently become the
# expected interval. With all parameters named, that class of misuse fails immediately instead.
[CmdletBinding(PositionalBinding = $false)]
param(
  [string] $LedgerPath = 'C:\Users\koosh\Agents\state\herdr-tick-ledger.tsv',
  [string] $Note       = '',
  [int]    $ExpectedSeconds = 900,
  [double] $AlertFactor = 2.0,
  [switch] $ReadOnly
)

$ErrorActionPreference = 'Continue'

$now = (Get-Date).ToUniversalTime()
Write-Output ('LEDGER_FILE=' + $LedgerPath)
Write-Output ('LEDGER_NOW_UTC=' + $now.ToString('o'))

$dir = Split-Path -Parent $LedgerPath
if ($dir -and -not (Test-Path -LiteralPath $dir)) { $null = New-Item -ItemType Directory -Path $dir -Force }

$priorUtc = $null
$rowCount = 0

if (Test-Path -LiteralPath $LedgerPath) {
  $lines = @([IO.File]::ReadAllLines($LedgerPath) | Where-Object { $_ -and -not $_.StartsWith('#') })
  $rowCount = $lines.Count
  if ($rowCount -gt 0) {
    $last = $lines[$rowCount - 1]
    $cols = $last -split "`t"
    if ($cols.Count -ge 1) { $priorUtc = $cols[0] }
  }
}

Write-Output ('LEDGER_ROW_COUNT=' + $rowCount)

if ($priorUtc) {
  $ok = $true
  try { $prior = [datetimeoffset]::Parse($priorUtc) } catch { $ok = $false; $prior = $null }
  if ($ok -and $prior) {
    $gap = [math]::Round(($now - $prior.UtcDateTime).TotalSeconds, 1)
    $alert = ($gap -gt ($ExpectedSeconds * $AlertFactor))
    Write-Output ('LEDGER_PRIOR_UTC=' + $priorUtc)
    Write-Output ('LEDGER_GAP_SECONDS=' + $gap)
    Write-Output ('LEDGER_GAP_HUMAN=' + ([timespan]::FromSeconds([math]::Max($gap,0)).ToString('d\d\ hh\h\ mm\m\ ss\s')))
    Write-Output ('LEDGER_EXPECTED_SECONDS=' + $ExpectedSeconds)
    Write-Output ('LEDGER_GAP_ALERT=' + [bool]$alert)
    if ($alert) {
      Write-Output '  ^ GAP EXCEEDS 2x EXPECTED. Read this as "time since the last recorded tick", NOT as'
      Write-Output '    scheduler sickness: queue-until-wake makes idleness and lateness indistinguishable here.'
    }
  } else {
    Write-Output ('LEDGER_PRIOR_UNPARSEABLE=' + $priorUtc)
    Write-Output 'LEDGER_GAP_SECONDS=UNKNOWN'
  }
} else {
  Write-Output 'LEDGER_PRIOR_UTC=none (first recorded tick)'
  Write-Output 'LEDGER_GAP_SECONDS=NA'
}

if ($ReadOnly) {
  Write-Output 'LEDGER_WRITE=skipped (-ReadOnly)'
  exit 0
}

# Row: ISO-8601 UTC, HEAD short (if resolvable), note. Tab-separated, header written once.
$head = 'n/a'
try {
  $repo = Split-Path -Parent (Split-Path -Parent $PSCommandPath)
  if (Test-Path -LiteralPath (Join-Path $repo '.git')) {
    Push-Location $repo
    $h = (& git rev-parse --short=8 HEAD 2>$null)
    Pop-Location
    if ($h) { $head = $h.Trim() }
  }
} catch { $head = 'n/a' }

if (-not (Test-Path -LiteralPath $LedgerPath)) {
  [IO.File]::WriteAllText($LedgerPath, "# utc`thead`tnote`n")
}

$safeNote = ($Note -replace "[`t`r`n]", ' ')
[IO.File]::AppendAllText($LedgerPath, ($now.ToString('o') + "`t" + $head + "`t" + $safeNote + "`n"))
Write-Output ('LEDGER_APPENDED=' + $now.ToString('o') + "`t" + $head)
exit 0
