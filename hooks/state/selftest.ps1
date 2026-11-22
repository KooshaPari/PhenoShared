<#
.SYNOPSIS
  Self-test for agent-state.ps1.

.DESCRIPTION
  Runs the hook against a throwaway state directory with synthetic JCODE_HOOK_*
  values, then asserts:
    * one valid JSON line per event in agent-ledger.jsonl
    * hc_terminal_id and harness recorded on every line
    * token counters are captured and cumulative in the session snapshot
    * the session snapshot is valid JSON with a resume command

  Prints PASS/FAIL lines, exits 1 on failure. Never touches the real ledger.
  Run: powershell -NoProfile -ExecutionPolicy Bypass -File hooks/state/selftest.ps1
#>
$ErrorActionPreference = 'Stop'

$scriptRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$stateScript = Join-Path $scriptRoot 'agent-state.ps1'
if (-not (Test-Path -LiteralPath $stateScript)) {
    Write-Output "FAIL  agent-state.ps1 not found beside selftest.ps1"
    exit 1
}

$failures = 0
function Check([string]$Name, [bool]$Condition, [string]$Detail = '') {
    if ($Condition) {
        Write-Output "PASS  $Name"
    } else {
        $script:failures++
        Write-Output "FAIL  $Name $Detail"
    }
}

$tempRoot = Join-Path ([System.IO.Path]::GetTempPath()) ("hx-selftest-" + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $tempRoot -Force | Out-Null

$previous = @{}
foreach ($name in @(
        'JCODE_STATE_DIR', 'JCODE_HOOK_EVENT', 'JCODE_HOOK_SESSION_ID', 'JCODE_HOOK_CWD',
        'JCODE_HOOK_STATUS', 'JCODE_HOOK_MODEL', 'JCODE_HOOK_SOURCE', 'JCODE_HOOK_DURATION_MS',
        'JCODE_HOOK_INPUT_TOKENS', 'JCODE_HOOK_OUTPUT_TOKENS', 'JCODE_HOOK_CACHE_READ_TOKENS',
        'JCODE_HOOK_CACHE_WRITE_TOKENS', 'JCODE_HOOK_PROMPT_TOKENS', 'HC_TERMINAL_ID', 'HC_SCOPE',
        'JCODE_HOOKS_DISABLED', 'JCODE_HOOK_PAYLOAD', 'JCODE_HOOK_TOOL_NAME',
        'JCODE_HOOK_TOOL_CALL_ID', 'JCODE_HOOK_OUTPUT_BYTES', 'JCODE_SESSION_ID',
        'KCODE_SESSION_ID', 'CLAUDE_SESSION_ID', 'OPENCODE_SESSION_ID')) {
    $previous[$name] = [Environment]::GetEnvironmentVariable($name, 'Process')
}

try {
    $env:JCODE_STATE_DIR = $tempRoot
    $env:JCODE_HOOK_SESSION_ID = 'session_selftest_1_deadbeef'
    $env:JCODE_HOOK_CWD = $scriptRoot
    $env:JCODE_HOOK_MODEL = 'selftest-model'
    $env:HC_TERMINAL_ID = 't1y'
    $env:HC_SCOPE = '0-selftest'
    $env:JCODE_HOOKS_DISABLED = $null

    function Invoke-Hook([string]$EventName) {
        & powershell -NoProfile -ExecutionPolicy Bypass -File $stateScript $EventName
        if ($LASTEXITCODE -ne 0) { throw "hook $EventName exited $LASTEXITCODE" }
    }

    $env:JCODE_HOOK_SOURCE = 'create'
    Invoke-Hook 'session_start'

    $env:JCODE_HOOK_SOURCE = $null
    Invoke-Hook 'turn_start'

    $env:JCODE_HOOK_STATUS = 'ok'
    $env:JCODE_HOOK_DURATION_MS = '1200'
    $env:JCODE_HOOK_INPUT_TOKENS = '100'
    $env:JCODE_HOOK_OUTPUT_TOKENS = '40'
    $env:JCODE_HOOK_CACHE_READ_TOKENS = '10'
    $env:JCODE_HOOK_CACHE_WRITE_TOKENS = '5'
    $env:JCODE_HOOK_PROMPT_TOKENS = '80'
    Invoke-Hook 'turn_end'

    $env:JCODE_HOOK_STATUS = 'ok'
    $env:JCODE_HOOK_TOOL_NAME = 'bash'
    $env:JCODE_HOOK_TOOL_CALL_ID = 'call_1'
    $env:JCODE_HOOK_OUTPUT_BYTES = '512'
    Invoke-Hook 'post_tool'

    $ledger = Join-Path $tempRoot 'agent-ledger.jsonl'
    Check 'ledger exists' (Test-Path -LiteralPath $ledger)
    $lines = @()
    if (Test-Path -LiteralPath $ledger) {
        $lines = @(Get-Content -LiteralPath $ledger -Encoding UTF8 | Where-Object { $_.Trim() })
    }
    Check 'ledger has four records' ($lines.Count -eq 4) "got $($lines.Count)"

    $parsed = @()
    $allJson = $true
    foreach ($line in $lines) {
        try {
            $parsed += ($line | ConvertFrom-Json)
        } catch {
            $allJson = $false
        }
    }
    Check 'every ledger line is JSON' ($allJson -and $parsed.Count -eq $lines.Count)
    Check 'ledger carries hc_terminal_id' (($parsed | Where-Object { $_.hc_terminal_id -eq 't1y' }).Count -eq 4)
    Check 'ledger carries harness' (($parsed | Where-Object { $_.harness -in @('jcode', 'kcode') }).Count -eq 4)
    Check 'token counters recorded' ($parsed[-2].tokens.input -eq 100 -and $parsed[-2].tokens.output -eq 40)
    Check 'env session id source recorded' (($parsed | Where-Object { $_.session_id_source -eq 'env' }).Count -eq 4)

    $sessionPath = Join-Path $tempRoot 'current\session_selftest_1_deadbeef.json'
    Check 'session snapshot exists' (Test-Path -LiteralPath $sessionPath)
    if (Test-Path -LiteralPath $sessionPath) {
        $snapshot = Get-Content -LiteralPath $sessionPath -Raw | ConvertFrom-Json
        Check 'snapshot has four turns' ($snapshot.turn -eq 4) "got $($snapshot.turn)"
        Check 'snapshot tokens are cumulative' ($snapshot.tokens.input -eq 100 -and $snapshot.tokens.cache_read -eq 10)
        Check 'snapshot resume command' ($snapshot.resume -eq 'jcode --resume session_selftest_1_deadbeef')
        Check 'snapshot terminal id' ($snapshot.hc_terminal_id -eq 't1y')
    }

    # JCODE_HOOKS_DISABLED=1 is what the harness sets *for* the hook, so it must
    # not silence the observer. Reading it as a self-guard was the live defect.
    $before = (Get-Content -LiteralPath $ledger).Count
    $env:JCODE_HOOKS_DISABLED = '1'
    Invoke-Hook 'turn_start'
    $after = (Get-Content -LiteralPath $ledger).Count
    Check 'JCODE_HOOKS_DISABLED=1 still records' ($after -eq ($before + 1)) "before=$before after=$after"
    $env:JCODE_HOOKS_DISABLED = $null

    # Payload fallback: no JCODE_HOOK_SESSION_ID, a JSON payload instead.
    $env:JCODE_HOOK_SESSION_ID = $null
    $env:JCODE_HOOK_CWD = $null
    $env:JCODE_HOOK_MODEL = $null
    $env:JCODE_HOOK_SOURCE = 'create'
    $env:JCODE_HOOK_PAYLOAD = '{"event":"session_start","session_id":"session_payload_1","cwd":"E:\\koosh\\payload","model":"payload-model","source":"create"}'
    Invoke-Hook 'session_start'
    $payloadRecord = Get-Content -LiteralPath $ledger -Encoding UTF8 | Where-Object { $_.Trim() } | Select-Object -Last 1 | ConvertFrom-Json
    Check 'payload supplies session id' ($payloadRecord.session_id -eq 'session_payload_1') "got $($payloadRecord.session_id)"
    Check 'payload source marked' ($payloadRecord.session_id_source -eq 'payload') "got $($payloadRecord.session_id_source)"
    Check 'payload supplies cwd' ($payloadRecord.cwd -eq 'E:\koosh\payload') "got $($payloadRecord.cwd)"
    Check 'payload supplies model' ($payloadRecord.model -eq 'payload-model') "got $($payloadRecord.model)"
    Check 'payload session snapshot written' (Test-Path -LiteralPath (Join-Path $tempRoot 'current\session_payload_1.json'))

    # Unresolved identity: record the event, never the literal `unknown`, and
    # write no snapshot file.
    $env:JCODE_HOOK_PAYLOAD = $null
    $env:KCODE_SESSION_ID = $null
    $env:JCODE_SESSION_ID = $null
    $env:CLAUDE_SESSION_ID = $null
    $env:OPENCODE_SESSION_ID = $null
    Invoke-Hook 'session_end'
    $lastRecord = Get-Content -LiteralPath $ledger -Encoding UTF8 | Where-Object { $_.Trim() } | Select-Object -Last 1 | ConvertFrom-Json
    Check 'unresolved record written' ($lastRecord.event -eq 'session_end')
    Check 'unresolved session id is null' ($null -eq $lastRecord.session_id) "got '$($lastRecord.session_id)'"
    Check 'unresolved source marked' ($lastRecord.session_id_source -eq 'unresolved')
    Check 'no unknown session file' (-not (Test-Path -LiteralPath (Join-Path $tempRoot 'current\unknown.json')))
    Check 'unresolved has no resume' ($null -eq $lastRecord.resume)
} catch {
    $failures++
    Write-Output "FAIL  selftest threw: $($_.Exception.Message)"
} finally {
    foreach ($name in $previous.Keys) {
        [Environment]::SetEnvironmentVariable($name, $previous[$name], 'Process')
    }
    Remove-Item -LiteralPath $tempRoot -Recurse -Force -ErrorAction SilentlyContinue
}

if ($failures -gt 0) {
    Write-Output "`n$failures check(s) failed"
    exit 1
}
Write-Output "`nall checks passed"
exit 0
