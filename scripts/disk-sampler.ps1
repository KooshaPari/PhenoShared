<#
  disk-sampler.ps1 — host-clock disk sampler

  WHY THIS EXISTS
  ===============
  Every disk figure in this programme was sampled by an AGENT HEARTBEAT, and agent heartbeats are
  queue-until-wake: a due tick in an idle session is queued and delivered only when something wakes
  the session. So the real sampling interval was "whenever a session woke", not 15 minutes, and the
  samples cluster when a session is BUSY — which is exactly when churn is highest.

  Consequences, already documented in hosts/desk/legacy-migration-input/DISK-READINGS.txt:
    - the 15-minute sampler DOES NOT EXIST;
    - the observed MIN is an UPPER BOUND on the true minimum;
    - any rate, span-to-envelope, or `threshold - k*span` floor derived from that series is arithmetic
      on a sampler that does not exist.

  This script is the missing instrument: a sampler whose interval does not depend on any agent turn.
  It is intended to be run by the WINDOWS TASK SCHEDULER, which ticks on the host clock.

  REGISTRATION IS NOT PERFORMED HERE AND NEEDS OPERATOR APPROVAL.
  The exact command is in README.md beside this file and is deliberately NOT executed.

  WHAT IT RECORDS — measurements only, never verdicts
  ===================================================
  One TSV line per run: UTC timestamp, both free-space instruments, their delta, host, and the
  PowerShell version that produced the row. It records NO rate, NO trend, NO floor, NO verdict.
  Per Method note 11: a verdict label is the least trustworthy line a script prints, so this prints
  only raw fields.

  Deliberately recorded as a PAIR: `Get-PSDrive` and `Win32_LogicalDisk.FreeSpace` are independent
  instruments, and their difference is a per-sample instrument check (it should stay within
  allocation granularity). A single-instrument sampler could not detect its own drift.
#>

[CmdletBinding()]
param(
  # Where samples are appended. Default is OUTSIDE the volatile scratch subtree on purpose:
  # a sampler log that lives in a root declared "may be emptied at any time" is not a record.
  [string] $LogDir = 'E:\koosh\Agents\disk-sampler',

  # Which drive to sample. C: is the one the threshold question is about.
  [string] $Drive = 'C',

  # Keep the exit code 0 unless something genuinely broke, so Windows Task Scheduler does not
  # flag the task as failed on a benign condition.
  [switch] $Quiet
)

$ErrorActionPreference = 'Stop'

function Write-Sample {
  param([string]$pNote)
  if (-not $Quiet) { Write-Output $pNote }
}

try {
  if (-not (Test-Path -LiteralPath $LogDir)) {
    New-Item -ItemType Directory -Force -Path $LogDir | Out-Null
  }

  $stamp = (Get-Date).ToUniversalTime()
  $month = $stamp.ToString('yyyyMM')
  $logPath = Join-Path $LogDir ("samples-$month.tsv")

  # --- measurements only ---
  $psFree  = (Get-PSDrive -Name $Drive).Free
  $cimFree = (Get-CimInstance Win32_LogicalDisk -Filter ("DeviceID='" + $Drive + ":'")).FreeSpace
  $delta   = $psFree - $cimFree

  $header = @(
    'utc_iso'
    'drive'
    'psdrive_free_bytes'
    'cim_freespace_bytes'
    'instrument_delta_bytes'
    'host'
    'pwsh_version'
    'sampler'
  ) -join "`t"

  if (-not (Test-Path -LiteralPath $logPath)) {
    Add-Content -LiteralPath $logPath -Value $header -Encoding UTF8
  }

  $row = @(
    $stamp.ToString('yyyy-MM-ddTHH:mm:ss.fffZ')
    ($Drive + ':')
    $psFree
    $cimFree
    $delta
    $env:COMPUTERNAME
    $PSVersionTable.PSVersion.ToString()
    'disk-sampler.ps1/host-clock'
  ) -join "`t"

  Add-Content -LiteralPath $logPath -Value $row -Encoding UTF8

  Write-Sample ("SAMPLED utc=" + $stamp.ToString('o') + " psdrive_free=" + $psFree + " cim_free=" + $cimFree + " delta=" + $delta + " log=" + $logPath)
  exit 0
}
catch {
  # A sampler that fails silently is the failure mode this whole programme is about, so a failure
  # is loud and non-zero.
  Write-Error ("disk-sampler FAILED: " + $_.Exception.Message)
  exit 1
}
