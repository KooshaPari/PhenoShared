<#
  audit-index.ps1 — verify that INDEX.md's published hashes match the repository

  WHY THIS EXISTS
  ===============
  INDEX.md tells a reader to verify files by fetching a blob from GitHub by hash. That is only useful
  if the hashes IN the index are correct. An index with a wrong hash is worse than no index: it looks
  authoritative and sends a reader to the wrong object — a confident false positive, which is the exact
  defect class this programme catalogued.

  So the index is audited rather than trusted.

  WHAT IT CHECKS
  ==============
  1. Every `| \`path\` | \`shorthash\` |` row in INDEX.md:
       - the path is tracked in the repo at HEAD;
       - the short hash is a prefix of the actual blob hash at HEAD.
  2. Every decision heading A–E is present (so a decision cannot be silently dropped from the index).
  3. Every reading-order target resolves on disk.

  EXIT CODES: 0 clean, 1 any mismatch / untracked path / missing decision / missing target.

  USAGE
  =====
    pwsh -NoProfile -ExecutionPolicy Bypass -File scripts\audit-index.ps1
    pwsh -NoProfile -ExecutionPolicy Bypass -File scripts\audit-index.ps1 -Fix
    pwsh -NoProfile -ExecutionPolicy Bypass -File scripts\audit-index.ps1 -RepoRoot C:\path\to\repo

  -Fix rewrites stale short hashes from HEAD and reports each change. It never adds, removes or
  invents a row. An index entry whose path is no longer tracked stays a hard FAILURE that -Fix will
  not paper over, because a vanished file is a real defect requiring a human decision.
#>

[CmdletBinding()]
param(
  [string] $RepoRoot = (Split-Path -Parent (Split-Path -Parent $PSCommandPath)),
  [ValidateSet('Head','Index')]
  [string] $Source = 'Head',
  [switch] $Fix
)

$ErrorActionPreference = 'Stop'

if (-not (Test-Path -LiteralPath $RepoRoot)) { Write-Output ('REPO_ROOT_MISSING: ' + $RepoRoot); exit 1 }
Set-Location $RepoRoot

$indexPath = Join-Path $RepoRoot 'INDEX.md'
if (-not (Test-Path -LiteralPath $indexPath)) { Write-Output 'INDEX_MISSING'; exit 1 }

$fail = 0

# --- truth: tracked file -> full blob hash, from HEAD or from the git index ---
# WHY BOTH. A pre-commit check must compare against the STAGED content, not HEAD. At pre-commit time
# HEAD is still the previous commit, so an audit against HEAD passes while the stale hash is being
# introduced, and only fails afterwards. That is exactly how four repairs were needed in one day.
# `git ls-files -s` reports the staged blob for each path, which is the right truth before a commit.
Write-Output ("source=" + $Source)
$truth = @{}
if ($Source -eq 'Index') {
  foreach ($line in (& git ls-files -s)) {
    $m = [regex]::Match($line, '^\d+\s+([0-9a-f]{40})\s+\d+\t(.+)$')
    if ($m.Success) { $truth[$m.Groups[2].Value] = $m.Groups[1].Value }
  }
} else {
  foreach ($line in (& git ls-tree -r --format='%(objectname) %(path)' HEAD)) {
    $parts = $line -split ' ', 2
    if ($parts.Count -eq 2) { $truth[$parts[1]] = $parts[0] }
  }
}
Write-Output ("tracked_files=" + $truth.Count)

# --- check 1: hash rows ---
$rows = 0; $ok = 0
$bad = New-Object System.Collections.Generic.List[string]
$missing = New-Object System.Collections.Generic.List[string]
$unparsed = New-Object System.Collections.Generic.List[string]

foreach ($line in [IO.File]::ReadAllLines($indexPath)) {
  $m = [regex]::Match($line, '^\|\s*`([^`]+)`\s*\|\s*`([0-9a-f]{8})`\s*\|')
  if (-not $m.Success) {
    # SILENT SKIP IS THE DEFECT. A row whose second column is a hex-looking token but which does not
    # match the strict 8-lowercase-hex form used to be ignored entirely, so a typo (doubled backticks,
    # uppercase, a 9-character hash) made an artefact vanish from the audit while it still reported
    # CLEAN. Measured 2026-11-28: a fixture row with doubled backticks produced index_table_rows=1
    # and RESULT=CLEAN for a two-row table. Such rows are now counted and treated as a failure.
    if ($line -match '^\|\s*`[^`]+`\s*\|\s*`+[0-9a-fA-F]+`+\s*\|') { $unparsed.Add($line) }
    continue
  }
  $rows++
  $path  = $m.Groups[1].Value.Trim()
  $short = $m.Groups[2].Value.Trim()

  if (-not $truth.ContainsKey($path)) { $missing.Add($path); $fail = 1; continue }

  $full = $truth[$path]
  if ($full.StartsWith($short)) { $ok++ }
  else {
    $fail = 1
    $bad.Add($path + '  index=' + $short + '  actual=' + $full.Substring(0,8) + '  full=' + $full)
  }
}

if ($unparsed.Count -gt 0) { $fail = 1 }

Write-Output ("index_table_rows=" + $rows)
Write-Output ("hash_matches=" + $ok)
Write-Output ("hash_MISMATCH=" + $bad.Count)
Write-Output ("path_NOT_IN_REPO=" + $missing.Count)
Write-Output ("malformed_hash_rows=" + $unparsed.Count)
foreach ($b in $bad)      { Write-Output ('  MISMATCH ' + $b) }
foreach ($p in $missing)  { Write-Output ('  NOT_TRACKED ' + $p) }
foreach ($u in $unparsed) { Write-Output ('  MALFORMED_ROW ' + $u.Trim() + '   <-- looks like a hash row but is not `path` | `8hex`') }

# --- repair: rewrite stale short hashes from HEAD ---
# Only touches rows whose path IS tracked and whose hash has drifted. It never deletes a row, never
# adds a row, and never invents a path: an entry whose file no longer exists stays a hard failure,
# because that is a real defect a human must resolve.
if ($Fix -and $bad.Count -gt 0) {
  $lines = [IO.File]::ReadAllLines($indexPath)
  $fixed = 0
  for ($i = 0; $i -lt $lines.Count; $i++) {
    $m = [regex]::Match($lines[$i], '^\|\s*`([^`]+)`\s*\|\s*`([0-9a-f]{8})`\s*\|')
    if (-not $m.Success) { continue }
    $path  = $m.Groups[1].Value.Trim()
    $short = $m.Groups[2].Value.Trim()
    if (-not $truth.ContainsKey($path)) { continue }
    $full = $truth[$path]
    if ($full.StartsWith($short)) { continue }
    $new = $full.Substring(0,8)
    $lines[$i] = $lines[$i].Replace('`' + $short + '`', '`' + $new + '`')
    Write-Output ('  FIXED ' + $path + '  ' + $short + ' -> ' + $new)
    $fixed++
  }
  if ($fixed -gt 0) {
    [IO.File]::WriteAllLines($indexPath, $lines)
    Write-Output ('fixed_rows=' + $fixed)
    Write-Output 'Re-run without -Fix to confirm CLEAN, then commit INDEX.md.'
  }
  # path-not-tracked entries are deliberately NOT repaired
  if ($missing.Count -gt 0) {
    Write-Output ('  UNREPAIRABLE: ' + $missing.Count + ' index path(s) are not tracked at HEAD; resolve by hand')
    $fail = 1
  } else {
    $fail = 0
  }
}

# --- check 2: decision headings ---
$txt = [IO.File]::ReadAllText($indexPath)
foreach ($d in @('A','B','C','D','E')) {
  $present = $txt -match ('### ' + $d + '\.')
  Write-Output ("decision_" + $d + "_present=" + $present)
  if (-not $present) { $fail = 1 }
}

# --- check 3: reading-order targets resolve ---
Write-Output '--- reading-order targets ---'
foreach ($m in [regex]::Matches($txt, '\|\s*\d+\s*\|\s*`([^`]+)`\s*\|')) {
  $p = $m.Groups[1].Value.Trim()
  $exists = Test-Path -LiteralPath (Join-Path $RepoRoot $p)
  Write-Output ('  exists=' + $exists + '  ' + $p)
  if (-not $exists) { $fail = 1 }
}

Write-Output ('RESULT=' + $(if ($fail -eq 0) { 'CLEAN' } else { 'FAILED' }))
exit $fail
