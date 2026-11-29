<#
  heartbeat-tick.ps1 — the legacy-Herdr retirement lane's combined tick instrument

  WHY THIS LIVES IN THE REPO
  ==========================
  This script previously existed only at
    E:\koosh\Agents\scratch\herdr-parity-20261124\coordinator\heartbeat-tick.ps1
  Scratch is volatile by standing policy: it may be emptied at any time. A scheduled task whose
  payload points into scratch does not fail loudly when scratch is cleared — the series simply stops,
  which is indistinguishable from a quiet period. That is the absence-shaped failure this programme
  catalogued, so the instrument now lives in the storage of record and is verified by blob hash.

  WHAT CHANGED FROM THE SCRATCH COPY
  ==================================
  1. RepoRoot is derived from $PSCommandPath, so the script is location-independent.
  2. Every external instrument (git, hc.exe, gh.exe, tailscale.exe, schtasks) is checked for
     existence and reports `INSTRUMENT_MISSING` instead of printing nothing. Silent absence in a
     probe is what let a broken probe look like a healthy one.
  3. The CI section prints the queued-vs-running DISCRIMINATOR (`runner_id`, `steps`, and whether
     `updated_at == created_at`) rather than a bare status word. Measured 2026-11-28: a run can sit
     `status=queued` forever with zero steps executed, and `queued` reads like pending work.

  USAGE
  =====
    pwsh -NoProfile -ExecutionPolicy Bypass -File scripts\heartbeat-tick.ps1
    pwsh -NoProfile -ExecutionPolicy Bypass -File scripts\heartbeat-tick.ps1 -RepoRoot C:\path\to\repo

  EXIT CODE is 0 even on findings: this is a READ-ONLY probe and its job is to print evidence, not to
  gate. Callers must read the printed fields, never the exit code.
#>

[CmdletBinding()]
param(
  [string] $RepoRoot = (Split-Path -Parent (Split-Path -Parent $PSCommandPath)),
  [string] $Branch   = 'chore/legacy-preservation-20261126',
  [int]    $CiLimit  = 2
)

$ErrorActionPreference = 'Continue'

# --- instrument resolution: never let a missing binary look like a quiet result ---
function Find-Exe([string[]] $Candidates) {
  foreach ($c in $Candidates) { if ($c -and (Test-Path -LiteralPath $c)) { return $c } }
  return $null
}

function Test-Port([string]$pIp, [int]$pPort, [int]$pMs) {
  $c = New-Object System.Net.Sockets.TcpClient
  try {
    $iar = $c.BeginConnect($pIp, $pPort, $null, $null)
    if (-not $iar.AsyncWaitHandle.WaitOne($pMs, $false)) { return 'TIMEOUT' }
    $c.EndConnect($iar); return 'OPEN'
  } catch { return ('ERR:' + $_.Exception.Message) } finally { $c.Close() }
}

$git = Find-Exe @('C:\Program Files\Git\cmd\git.exe', 'git')
$gh  = Find-Exe @('C:\Program Files\GitHub CLI\gh.exe', 'gh')
$hc  = Find-Exe @('C:\Users\koosh\AppData\Local\Programs\herdr-core\hc.exe')
$ts  = Find-Exe @('C:\Program Files\Tailscale\tailscale.exe')

Write-Output ("INSTRUMENT pwsh=" + $PSVersionTable.PSVersion.ToString() + " exe=" + [System.Diagnostics.Process]::GetCurrentProcess().Path)
Write-Output ("UTC=" + (Get-Date).ToUniversalTime().ToString('o'))
Write-Output ("REPO_ROOT=" + $RepoRoot)
foreach ($pair in @(@('git',$git), @('gh',$gh), @('hc',$hc), @('tailscale',$ts))) {
  if ($pair[1]) { Write-Output ("  tool_" + $pair[0] + "=" + $pair[1]) }
  else          { Write-Output ("  INSTRUMENT_MISSING tool_" + $pair[0] + "  <-- section below will be VOID, not empty") }
}

Write-Output '=== A. REPO ==='
if (-not $git) { Write-Output '  VOID: git missing' }
else {
  Push-Location $RepoRoot
  $local  = (& $git rev-parse HEAD).Trim()
  $remote = ((& $git ls-remote origin ("refs/heads/" + $Branch)) -split "`t")[0].Trim()
  Write-Output ("local=" + $local)
  Write-Output ("remote=" + $remote)
  if (-not $remote) { Write-Output 'match=NO_REMOTE_REF (transport failure, not a mismatch)' }
  else { Write-Output ("match=" + ($local -eq $remote)) }

  Write-Output '=== B. BINARIES TRACKED ==='
  $bin = @(& $git ls-files | Where-Object { $_ -match '\.(tar\.gz|tgz|bundle|exe|dll|node|so|dylib)$' })
  Write-Output ("binary_tracked_count=" + $bin.Count)
  $bin | ForEach-Object { Write-Output ("  " + $_) }

  Write-Output '=== C. STATUS ==='
  $st = @(& $git status --porcelain)
  Write-Output ("status_lines=" + $st.Count)
  $st | ForEach-Object { Write-Output ("  " + $_) }
  $lock = Join-Path $RepoRoot '.git\index.lock'
  Write-Output ("index_lock_exists=" + (Test-Path $lock))
  Pop-Location
}

Write-Output '=== D. TASKS ==='
foreach ($n in @('StartHerdrApp','HerdrServerMedium','herdr-facade','StartHerdrApp_LegacyCopy')) {
  $null = & schtasks /query /tn $n 2>&1
  Write-Output ("  " + $n.PadRight(28) + " exit=" + $LASTEXITCODE)
}

Write-Output '=== E. HC ==='
if (-not $hc) { Write-Output '  VOID: hc.exe missing (absence is NOT a healthy core)' }
else {
  $js = & $hc server status 2>&1
  try {
    $o = $js | ConvertFrom-Json
    Write-Output ("  core_id=" + $o.core.id + " version=" + $o.version + " live=" + $o.live + " finished=" + $o.finished + " pid=" + $o.pid + " holder_pid=" + $o.holder.pid + " uptime_h=" + [math]::Round($o.uptime_ms/3600000.0,2))
  } catch { Write-Output ("  HC_STATUS_UNPARSEABLE: " + $js) }
}

Write-Output '=== F. DISK ==='
# `Get-PSDrive C.Free` IS NOT A STABLE READING. Measured 2026-11-29T08:30Z: two consecutive calls
# ~2 ms apart returned 492,922,966,016 and 492,922,920,960 — a 45 KB change with no write in between —
# and the delta against Win32_LogicalDisk flipped sign because of it. An earlier tick showed
# C_delta_bytes=297,312,256 (~297 MB), which is not a plausible sampling skew and is now understood as
# PSDrive churn rather than a 297 MB discrepancy. So the delta is reported WITH a stability check and
# must not be read as a precision figure.
$ps1 = (Get-PSDrive C).Free
$cim = (Get-CimInstance Win32_LogicalDisk -Filter "DeviceID='C:'").FreeSpace
$ps2 = (Get-PSDrive C).Free
Write-Output ("  C_psdrive=" + $ps1)
Write-Output ("  C_cim=" + $cim)
Write-Output ("  C_psdrive_reread=" + $ps2)
Write-Output ("  C_psdrive_stable=" + ($ps1 -eq $ps2) + "  (False means PSDrive churned between calls; the delta is noise)")
Write-Output ("  C_delta_bytes=" + ($ps1 - $cim))
Write-Output ("  C_below_500e9=" + ($ps1 -lt 500000000000) + "  (policy threshold 500,000,000,000 bytes)")
Write-Output ("  E_free=" + (Get-PSDrive E).Free)
Write-Output '  NOTE: two points across ticks are NOT a rate. Never publish a rate from two samples.'

Write-Output '=== G. NETWORK (LAN vs tailnet control) ==='
# LAN ADDRESSES ARE NOT CONSTANTS. On 2026-11-29 nixos was recorded at 192.168.1.11 and later came back
# on 192.168.1.14 after a hard kill. The hardcoded .11 probe then reported a connection REFUSED, which
# looked like "host up, sshd down" and was actually a different device on the recycled lease. A constant
# that drifts is a confident false reading, so the LAN endpoint is now taken from tailscale itself.
# 10.0.0.6 is retained ONLY as a retired-address probe; a TIMEOUT there is EXPECTED and is not a finding.
$tsPeers = @()
if ($ts) { $tsPeers = @(& $ts status 2>&1) }

$nixosLan = $null
$nixosLine = ($tsPeers | Where-Object { $_ -match '\snixos\s' } | Select-Object -First 1)
if ($nixosLine -and ($nixosLine -match 'direct\s+(?<ip>\d+\.\d+\.\d+\.\d+):')) { $nixosLan = $Matches['ip'] }

if ($nixosLan) { Write-Output ("  nixos_lan_" + $nixosLan + ":22=" + (Test-Port $nixosLan 22 6000) + "  (discovered from tailscale, not hardcoded)") }
else           { Write-Output '  nixos_lan=UNDISCOVERED (no direct LAN endpoint in tailscale status; the host may be on relay or offline)' }

Write-Output ("  nixos_tail_100.112.143.99:22=" + (Test-Port '100.112.143.99' 22 6000))
Write-Output ("  mac_tail_100.112.14.98:22=" + (Test-Port '100.112.14.98' 22 6000))
Write-Output ("  retired_10.0.0.6:22=" + (Test-Port '10.0.0.6' 22 2000) + "  (timeout expected; address retired)")
if ($nixosLine) {
  # Print the raw peer line so a reader can see offline/last-seen rather than trusting a probe alone.
  Write-Output ("  nixos_tailscale_state=" + $nixosLine.Trim())
} else {
  Write-Output '  nixos_tailscale_state=NOT_LISTED (absence from the peer list is not the same as offline)'
}
if ($ts) {
  $tsLine = ($tsPeers | Where-Object { $_ -match 'kooshapari-desk' }) -join ' ; '
  Write-Output ("  tailscale_desk=" + $tsLine)
} else { Write-Output '  tailscale_desk=VOID (tailscale.exe missing)' }

# HC reports a LABELLED verdict where a TCP probe reports only a symptom. `hc machine ls` carries a
# `state` and a `why` string that distinguishes "unreachable" from "misconfigured", so a timeout here
# is no longer interpreted by this lane — HC says why. Observed 2026-11-29T08:30Z:
#   nixos state=unreachable why="cannot reach ... no answer within 20 s"
# That is a transport statement, which is why "unreachable" must not be restated as "the host is down".
if ($hc) {
  $ml = (& $hc machine ls 2>&1 | Out-String)
  try {
    $mo = $ml | ConvertFrom-Json
    foreach ($m in $mo.machines) {
      $why = if ($m.why) { $m.why } else { '(none)' }
      Write-Output ("  hc_machine_" + $m.name + "=state=" + $m.state + " why=" + $why)
    }
  } catch { Write-Output ('  HC_MACHINE_LS_UNPARSEABLE: ' + $ml) }
} else { Write-Output '  hc_machine=VOID (hc.exe missing)' }

Write-Output '=== H. CI ==='
# The status word alone is NOT evidence. `status=queued` with runner_id=0 and steps=0 means the run
# has never reached a runner: zero steps executed. The discriminator printed below is the point.
if (-not $gh) { Write-Output '  VOID: gh missing (a missing CI probe is not a green CI)' }
else {
  $slug = $null
  if ($git) {
    Push-Location $RepoRoot
    $u = (& $git remote get-url origin) 2>&1
    Pop-Location
    if ($u -match 'github\.com[:/](?<o>[^/]+)/(?<r>[^/.]+)') { $slug = $Matches['o'] + '/' + $Matches['r'] }
  }
  if (-not $slug) { Write-Output '  VOID: cannot derive owner/repo slug' }
  else {
    $list = & $gh run list --repo $slug --limit $CiLimit --json databaseId,status,conclusion,createdAt,displayTitle 2>&1
    try { $runs = $list | ConvertFrom-Json } catch { $runs = @(); Write-Output ('  RUN_LIST_UNPARSEABLE: ' + $list) }
    if (-not $runs -or $runs.Count -eq 0) { Write-Output '  NO_RUNS_RETURNED (not the same as no failures)' }
    foreach ($r in $runs) {
      # The frozen tell is a RUN-level fact: run.updated_at == run.created_at means the run object has
      # never been touched since creation. It must NOT be derived from job.started_at/updated_at,
      # which legitimately differ by a second and would report FALSE for a genuinely frozen run.
      $rdet = & $gh api ("repos/" + $slug + "/actions/runs/" + $r.databaseId) 2>&1 | ConvertFrom-Json
      $frozenRun = ($rdet.updated_at -and $rdet.created_at -and ($rdet.updated_at -eq $rdet.created_at))
      Write-Output ("  run=" + $r.databaseId + " status=" + $rdet.status + " conclusion=" + $rdet.conclusion + " attempt=" + $rdet.run_attempt)
      Write-Output ("      run_created=" + $rdet.created_at + " run_updated=" + $rdet.updated_at + " frozen_updated_eq_created=" + [bool]$frozenRun)
      $jobs = & $gh api ("repos/" + $slug + "/actions/runs/" + $r.databaseId + "/jobs") 2>&1 | ConvertFrom-Json
      foreach ($j in $jobs.jobs) {
        $ran = ($j.steps.Count -gt 0)
        $verdict = if ($ran) { 'STEPS_EXECUTED' } elseif ($j.runner_id -eq 0) { 'NEVER_ASSIGNED_ZERO_WORK' } else { 'RUNNER_ASSIGNED_NO_STEPS' }
        Write-Output ("      job=" + $j.name + " status=" + $j.status + " conclusion=" + $j.conclusion + " runner_id=" + $j.runner_id + " steps=" + $j.steps.Count)
        Write-Output ("      VERDICT=" + $verdict + "  title=" + $r.displayTitle)
      }
    }
    Write-Output '  RULE: any verdict other than STEPS_EXECUTED means the CI colour is VOID for this commit.'
  }
}

Write-Output '=== END ==='
