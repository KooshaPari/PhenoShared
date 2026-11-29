<#
  test-audit-index.ps1 — prove that audit-index.ps1 FAILS when it should

  WHY THIS EXISTS
  ===============
  audit-index.ps1 reports RESULT=CLEAN on every tick. A CLEAN result is only meaningful if the
  checker can also report FAILED. It failed once by accident, when a real document edit left a stale
  hash — but an instrument whose failure path has never been exercised ON PURPOSE is only half
  verified. A checker that cannot fail is a false-negative machine, and a false negative that reads as
  health is precisely the defect class this programme catalogued.

  WHAT THIS TEST IMMEDIATELY FOUND (2026-11-28)
  ============================================
  Writing it paid for itself: the first version failed on the wrong-hash case, and the cause was a
  hole in the AUDIT, not in the test. The audit's row regex accepted only a strict `8 lowercase hex`
  form and SILENTLY SKIPPED anything else. A row with doubled backticks therefore vanished from the
  audit while it still printed RESULT=CLEAN. audit-index.ps1 now counts such rows as
  `malformed_hash_rows` and fails. CASE 7 locks that in.

  A SEPARATE TRAP, WORTH KNOWING
  ==============================
  In PowerShell single-quoted strings the backtick is NOT an escape character, so '``x``' is four
  literal backticks. The first draft built its wrong-hash replacement that way and produced a
  malformed row instead of a wrong hash — which is exactly the row shape that exposed the audit hole.
  This file builds every backtick from [char]96 so no escape ambiguity can survive.

  USAGE
  =====
    pwsh -NoProfile -ExecutionPolicy Bypass -File scripts\test-audit-index.ps1

  EXIT CODE: 0 if every case behaved as required, 1 otherwise. This is a TEST, so its exit code is
  the verdict — unlike the probe scripts, whose exit code is 0 by design.
#>

[CmdletBinding()]
param(
  [string] $ScratchRoot = 'E:\koosh\Agents\scratch\audit-index-selftest',
  [string] $AuditScript = (Join-Path (Split-Path -Parent (Split-Path -Parent $PSCommandPath)) 'scripts\audit-index.ps1')
)

$ErrorActionPreference = 'Stop'
# Native git writes progress to stderr; that is not an error and must not terminate the run.
$PSNativeCommandUseErrorActionPreference = $false

if (-not (Test-Path -LiteralPath $AuditScript)) { Write-Output ('AUDIT_SCRIPT_MISSING: ' + $AuditScript); exit 1 }
Write-Output ('AUDIT_SCRIPT=' + $AuditScript)
Write-Output ('SCRATCH=' + $ScratchRoot)

if (Test-Path -LiteralPath $ScratchRoot) { Remove-Item -LiteralPath $ScratchRoot -Recurse -Force }
$null = New-Item -ItemType Directory -Path $ScratchRoot -Force

$bt = [char]96          # a literal backtick, immune to string-escape ambiguity
$nl = "`n"

$script:pass = 0
$script:fail = 0
$script:failures = New-Object System.Collections.Generic.List[string]

function T([string] $s) { return ($bt + $s + $bt) }

function New-Fixture {
  param([string] $Name)
  $dir = Join-Path $ScratchRoot $Name
  $null = New-Item -ItemType Directory -Path $dir -Force
  Set-Content -LiteralPath (Join-Path $dir 'a.md')    -Value "alpha$nl" -NoNewline
  Set-Content -LiteralPath (Join-Path $dir 'docs.md') -Value "beta$nl"  -NoNewline
  Push-Location $dir
  git init -q 2>$null
  git add 'a.md' 'docs.md' 2>$null
  git -c user.email=t@t -c user.name=t commit -q -m 'fixture' 2>$null
  $blobA = (git rev-parse 'HEAD:a.md').Trim()
  $blobD = (git rev-parse 'HEAD:docs.md').Trim()
  Pop-Location
  return [pscustomobject]@{
    Dir   = $dir
    HashA = $blobA.Substring(0,8)
    HashD = $blobD.Substring(0,8)
  }
}

function Save-Index($Fixture, [string[]] $Lines) {
  [IO.File]::WriteAllText((Join-Path $Fixture.Dir 'INDEX.md'), (($Lines -join $nl) + $nl))
  Push-Location $Fixture.Dir
  git add 'INDEX.md' 2>$null
  git -c user.email=t@t -c user.name=t commit -q -m 'index' 2>$null
  Pop-Location
}

function Invoke-Audit([string] $Root, [switch] $Fix) {
  $argv = @('-NoProfile','-ExecutionPolicy','Bypass','-File',$AuditScript,'-RepoRoot',$Root)
  if ($Fix) { $argv += '-Fix' }
  $out = & pwsh @argv 2>&1
  return [pscustomobject]@{ Exit = $LASTEXITCODE; Text = ($out | Out-String) }
}

function Assert-Case {
  param([string] $Case, [bool] $Ok, [string] $Detail, [string] $Evidence)
  if ($Ok) {
    $script:pass++
    Write-Output ('  PASS ' + $Case)
  } else {
    $script:fail++
    $script:failures.Add($Case + ' :: ' + $Detail)
    Write-Output ('  FAIL ' + $Case + ' :: ' + $Detail)
    # A failing assertion that hides its instrument output forces the next reader to re-derive
    # everything by hand. Print what the audit actually said.
    if ($Evidence) {
      Write-Output '    --- captured audit output ---'
      ($Evidence -split "`r?`n") | ForEach-Object { Write-Output ('    | ' + $_) }
      Write-Output '    --- end captured output ---'
    }
  }
}

$decisions = @('A','B','C','D','E') | ForEach-Object { '### ' + $_ + '. decision ' + $_ }

function Index-Lines($Fixture, [string] $HashA, [string] $HashD) {
  return @(
    '| file | hash | note |',
    '| --- | --- | --- |',
    ('| ' + (T 'a.md')    + ' | ' + (T $HashA) + ' | real |'),
    ('| ' + (T 'docs.md') + ' | ' + (T $HashD) + ' | real |'),
    '',
    $decisions,
    '',
    '| # | path |',
    '| --- | --- |',
    ('| 1 | ' + (T 'a.md') + ' |')
  )
}

# ================================================================ CASE 1: CLEAN control
Write-Output ''
Write-Output 'CASE 1: a valid index must pass (control: the detector is not always-fail)'
$f = New-Fixture -Name 'case1'
$good = Index-Lines $f $f.HashA $f.HashD
Save-Index $f $good
$r = Invoke-Audit $f.Dir
Assert-Case -Case 'clean_control_exit0'            -Ok ($r.Exit -eq 0)                        -Detail ('exit=' + $r.Exit) -Evidence $r.Text
Assert-Case -Case 'clean_control_reports_CLEAN'    -Ok ($r.Text -match 'RESULT=CLEAN')         -Detail 'no RESULT=CLEAN'   -Evidence $r.Text
Assert-Case -Case 'clean_control_counts_two_rows'  -Ok ($r.Text -match 'index_table_rows=2')   -Detail 'expected 2 hash rows' -Evidence $r.Text

# ================================================================ CASE 2: wrong hash
Write-Output 'CASE 2: a wrong hash must fail and name the actual hash'
Save-Index $f ($good | ForEach-Object { $_.Replace((T $f.HashA), (T 'deadbeef')) })
$r = Invoke-Audit $f.Dir
Assert-Case -Case 'wrong_hash_exit1'         -Ok ($r.Exit -eq 1)                              -Detail ('exit=' + $r.Exit) -Evidence $r.Text
Assert-Case -Case 'wrong_hash_names_file'    -Ok ($r.Text -match 'MISMATCH\s+a\.md')            -Detail 'MISMATCH a.md absent' -Evidence $r.Text
Assert-Case -Case 'wrong_hash_reports_actual'-Ok ($r.Text -match ('actual=' + $f.HashA))        -Detail 'actual hash not printed' -Evidence $r.Text

# ================================================================ CASE 3: missing decision
Write-Output 'CASE 3: a dropped decision heading must fail'
Save-Index $f ($good | ForEach-Object { $_.Replace('### E. decision E', '### (removed)') })
$r = Invoke-Audit $f.Dir
Assert-Case -Case 'missing_decision_exit1'    -Ok ($r.Exit -eq 1)                          -Detail ('exit=' + $r.Exit) -Evidence $r.Text
Assert-Case -Case 'missing_decision_flags_E'  -Ok ($r.Text -match 'decision_E_present=False') -Detail 'decision_E not flagged' -Evidence $r.Text

# ================================================================ CASE 4: vanished reading-order target
Write-Output 'CASE 4: a reading-order target that does not exist must fail'
Save-Index $f ($good + @(('| 2 | ' + (T 'ghost.md') + ' |')))
$r = Invoke-Audit $f.Dir
Assert-Case -Case 'missing_target_exit1' -Ok ($r.Exit -eq 1)                       -Detail ('exit=' + $r.Exit) -Evidence $r.Text
Assert-Case -Case 'missing_target_named' -Ok ($r.Text -match 'exists=False\s+ghost\.md') -Detail 'ghost.md not reported' -Evidence $r.Text

# ================================================================ CASE 5: table path not tracked
Write-Output 'CASE 5: a table row whose path is not tracked must fail'
Save-Index $f ($good + @(('| ' + (T 'phantom.md') + ' | ' + (T '11111111') + ' | not in git |')))
$r = Invoke-Audit $f.Dir
Assert-Case -Case 'untracked_path_exit1' -Ok ($r.Exit -eq 1)                        -Detail ('exit=' + $r.Exit) -Evidence $r.Text
Assert-Case -Case 'untracked_path_named' -Ok ($r.Text -match 'NOT_TRACKED\s+phantom\.md') -Detail 'phantom.md not reported' -Evidence $r.Text

# ================================================================ CASE 6: malformed hash row
Write-Output 'CASE 6: a malformed hash row must fail instead of being silently skipped'
# Doubled backticks: this is the exact shape that hid a row from the audit and still reported CLEAN.
$malformed = $good | ForEach-Object { $_.Replace('| ' + (T $f.HashD) + ' |', ('| ' + $bt + $bt + $f.HashD + $bt + $bt + ' |')) }
Save-Index $f $malformed
$r = Invoke-Audit $f.Dir
Assert-Case -Case 'malformed_row_exit1'   -Ok ($r.Exit -eq 1)                          -Detail ('exit=' + $r.Exit) -Evidence $r.Text
Assert-Case -Case 'malformed_row_counted' -Ok ($r.Text -match 'malformed_hash_rows=1')  -Detail 'malformed row not counted' -Evidence $r.Text
Assert-Case -Case 'malformed_row_named'   -Ok ($r.Text -match 'MALFORMED_ROW')          -Detail 'MALFORMED_ROW not printed' -Evidence $r.Text

# ================================================================ CASE 7: -Fix repairs
Write-Output 'CASE 7: -Fix must repair a stale hash so the audit is CLEAN afterwards'
Save-Index $f ($good | ForEach-Object { $_.Replace((T $f.HashA), (T 'deadbeef')) })
$rFix = Invoke-Audit $f.Dir -Fix
Assert-Case -Case 'fix_reports_a_fix' -Ok ($rFix.Text -match 'FIXED\s+a\.md') -Detail 'no FIXED a.md line' -Evidence $rFix.Text
Save-Index $f ([IO.File]::ReadAllLines((Join-Path $f.Dir 'INDEX.md')))
$r = Invoke-Audit $f.Dir
Assert-Case -Case 'fix_then_clean_exit0' -Ok ($r.Exit -eq 0) -Detail ('exit after -Fix=' + $r.Exit) -Evidence $r.Text

# ================================================================ teardown
Set-Location $env:SystemDrive
if (Test-Path -LiteralPath $ScratchRoot) { Remove-Item -LiteralPath $ScratchRoot -Recurse -Force -ErrorAction SilentlyContinue }

Write-Output ''
Write-Output ('passed=' + $script:pass + ' failed=' + $script:fail)
if ($script:fail -gt 0) {
  Write-Output '--- FAILURES ---'
  $script:failures | ForEach-Object { Write-Output ('  ' + $_) }
  Write-Output 'RESULT=FAILED'
  exit 1
}
Write-Output 'RESULT=ALL_CASES_BEHAVED_AS_REQUIRED'
exit 0
