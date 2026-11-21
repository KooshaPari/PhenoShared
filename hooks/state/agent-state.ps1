<#
.SYNOPSIS
  Jcode/KCode lifecycle hook: append an agent-state ledger record and refresh
  the per-session state file.

.DESCRIPTION
  Wired from ~/.jcode/config.toml as one command per observed event:

    powershell -NoProfile -ExecutionPolicy Bypass -File <this> turn_start

  Observers must be fast, total and quiet: this script never writes stdout,
  never blocks a turn, and always exits 0. It records what the harness already
  tells it (JCODE_HOOK_*), plus the hc terminal identity (HC_TERMINAL_ID /
  HC_SCOPE) when present.

  Outputs:
    <state>/agent-ledger.jsonl          one JSON object per event, append-only
    <state>/current/<session>.json      latest per-session snapshot

  <state> defaults to %USERPROFILE%\.jcode\state and can be redirected with
  JCODE_STATE_DIR (used by selftest.ps1 and tests).

  Deliberately no OSC escape sequences and no HERDR_* reads: hc knows nothing
  about agent state, and the deprecated HERDR socket is not a transport here.
#>
param(
    [Parameter(Position = 0)]
    [string]$Event = ""
)

$ErrorActionPreference = 'SilentlyContinue'

# Recursion guard: nested jcode invocations (swarm workers, subagents) must not
# write a second record for the same turn.
if ($env:JCODE_HOOKS_DISABLED -eq '1') { exit 0 }

function Get-Env([string]$Name) {
    $value = [Environment]::GetEnvironmentVariable($Name)
    if ([string]::IsNullOrWhiteSpace($value)) { return $null }
    return $value
}

$eventName = if ($Event) { $Event } else { Get-Env 'JCODE_HOOK_EVENT' }
if (-not $eventName) { exit 0 }

$stateRoot = Get-Env 'JCODE_STATE_DIR'
if (-not $stateRoot) {
    $homeDir = if ($env:USERPROFILE) { $env:USERPROFILE } elseif ($env:HOME) { $env:HOME } else { '.' }
    $stateRoot = Join-Path $homeDir '.jcode\state'
}
$ledgerPath = Join-Path $stateRoot 'agent-ledger.jsonl'
$currentDir = Join-Path $stateRoot 'current'
$sessionId = Get-Env 'JCODE_HOOK_SESSION_ID'
if (-not $sessionId) { $sessionId = 'unknown' }
$safeSession = ($sessionId -replace '[^A-Za-z0-9._-]', '_')
$sessionPath = Join-Path $currentDir "$safeSession.json"

try {
    [void][System.IO.Directory]::CreateDirectory($stateRoot)
    [void][System.IO.Directory]::CreateDirectory($currentDir)
} catch {
    exit 0
}

function ConvertTo-IntOrNull($Value) {
    if ($null -eq $Value) { return $null }
    $parsed = 0L
    if ([long]::TryParse([string]$Value, [ref]$parsed)) { return $parsed }
    return $null
}

$harness = 'jcode'
foreach ($key in [Environment]::GetEnvironmentVariables().Keys) {
    if ([string]$key -like 'KCODE_*') { $harness = 'kcode'; break }
}
$status = Get-Env 'JCODE_HOOK_STATUS'
$source = Get-Env 'JCODE_HOOK_SOURCE'
$model = Get-Env 'JCODE_HOOK_MODEL'
$cwd = Get-Env 'JCODE_HOOK_CWD'
$hcTerminalId = Get-Env 'HC_TERMINAL_ID'
$hcScope = Get-Env 'HC_SCOPE'
$hcSocket = Get-Env 'HC_TERMINAL_SOCKET'
if (-not $hcSocket) { $hcSocket = Get-Env 'HC_SOCKET' }

$tokens = [ordered]@{
    input       = ConvertTo-IntOrNull (Get-Env 'JCODE_HOOK_INPUT_TOKENS')
    output      = ConvertTo-IntOrNull (Get-Env 'JCODE_HOOK_OUTPUT_TOKENS')
    cache_read  = ConvertTo-IntOrNull (Get-Env 'JCODE_HOOK_CACHE_READ_TOKENS')
    cache_write = ConvertTo-IntOrNull (Get-Env 'JCODE_HOOK_CACHE_WRITE_TOKENS')
    prompt      = ConvertTo-IntOrNull (Get-Env 'JCODE_HOOK_PROMPT_TOKENS')
}

$now = (Get-Date).ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ss.fffZ')

$record = [ordered]@{
    ts             = $now
    event          = $eventName
    harness        = $harness
    session_id     = $sessionId
    hc_terminal_id = $hcTerminalId
    hc_scope       = $hcScope
    hc_socket      = $hcSocket
    cwd            = $cwd
    model          = $model
    status         = $status
    source         = $source
    duration_ms    = ConvertTo-IntOrNull (Get-Env 'JCODE_HOOK_DURATION_MS')
    output_bytes   = ConvertTo-IntOrNull (Get-Env 'JCODE_HOOK_OUTPUT_BYTES')
    tool           = $null
    tokens         = $tokens
    resume         = if ($sessionId -ne 'unknown') { "jcode --resume $sessionId" } else { $null }
}

$toolName = Get-Env 'JCODE_HOOK_TOOL_NAME'
if ($toolName) {
    $record.tool = [ordered]@{
        name    = $toolName
        call_id = Get-Env 'JCODE_HOOK_TOOL_CALL_ID'
    }
}

function Write-Utf8Line([string]$Path, [string]$Line) {
    # Small append with bounded retries; observers can overlap each other.
    for ($attempt = 0; $attempt -lt 6; $attempt++) {
        try {
            $stream = [System.IO.File]::Open(
                $Path,
                [System.IO.FileMode]::Append,
                [System.IO.FileAccess]::Write,
                [System.IO.FileShare]::ReadWrite)
            try {
                $bytes = [System.Text.UTF8Encoding]::new($false).GetBytes($Line + "`n")
                $stream.Write($bytes, 0, $bytes.Length)
                $stream.Flush()
                return $true
            } finally {
                $stream.Dispose()
            }
        } catch {
            Start-Sleep -Milliseconds (15 * ($attempt + 1))
        }
    }
    return $false
}

$line = $record | ConvertTo-Json -Compress -Depth 8
[void](Write-Utf8Line -Path $ledgerPath -Line $line)

# State transition recorded in the per-session snapshot. There is no `blocked`
# state available from these hook events; jcode resolves approvals in-process.
$state = switch ($eventName) {
    'session_start' { 'idle' }
    'turn_start'    { 'working' }
    'post_tool'     { 'working' }
    'pre_tool'      { 'working' }
    'turn_end'      { if ($status -eq 'error') { 'error' } else { 'idle' } }
    'session_end'   { 'closed' }
    default         { 'unknown' }
}

$snapshot = $null
try {
    if ([System.IO.File]::Exists($sessionPath)) {
        $raw = [System.IO.File]::ReadAllText($sessionPath)
        if ($raw.Trim()) { $snapshot = $raw | ConvertFrom-Json }
    }
} catch {
    $snapshot = $null
}

function Add-Or-Null($Left, $Right) {
    if ($null -eq $Left -and $null -eq $Right) { return $null }
    $l = if ($null -eq $Left) { 0L } else { [long]$Left }
    $r = if ($null -eq $Right) { 0L } else { [long]$Right }
    return ($l + $r)
}

# Token counters describe a single turn, and the harness repeats them on more
# than one event (turn_end and post_tool). Add them only when a turn closes, so
# a session's totals are not double counted.
$accumulateTokens = ($eventName -eq 'turn_end')
$previousTokens = if ($snapshot) { $snapshot.tokens } else { $null }
function Next-Total($Previous, $Current) {
    if (-not $accumulateTokens) {
        if ($null -ne $Previous) { return $Previous }
        return $Current
    }
    return (Add-Or-Null $Previous $Current)
}
$totalIn = Next-Total ($previousTokens.input) $tokens.input
$totalOut = Next-Total ($previousTokens.output) $tokens.output
$totalCacheRead = Next-Total ($previousTokens.cache_read) $tokens.cache_read
$totalCacheWrite = Next-Total ($previousTokens.cache_write) $tokens.cache_write
$totalPrompt = Next-Total ($previousTokens.prompt) $tokens.prompt

$turn = 1
if ($snapshot -and (($snapshot.turn -is [int]) -or ($snapshot.turn -is [long]))) {
    $turn = [int]$snapshot.turn + 1
}
$startedAt = if ($snapshot -and $snapshot.started_at) { $snapshot.started_at } else { $now }

$next = [ordered]@{
    session_id     = $sessionId
    harness        = if ($snapshot -and $snapshot.harness) { $snapshot.harness } else { $harness }
    hc_terminal_id = $hcTerminalId
    hc_scope       = $hcScope
    hc_socket      = $hcSocket
    cwd            = if ($cwd) { $cwd } elseif ($snapshot) { $snapshot.cwd } else { $null }
    model          = if ($model) { $model } elseif ($snapshot) { $snapshot.model } else { $null }
    state          = $state
    status         = $status
    source         = $source
    turn           = $turn
    last_event     = $eventName
    started_at     = $startedAt
    updated_at     = $now
    tokens         = [ordered]@{
        input       = $totalIn
        output      = $totalOut
        cache_read  = $totalCacheRead
        cache_write = $totalCacheWrite
        prompt      = $totalPrompt
    }
    resume         = if ($sessionId -ne 'unknown') { "jcode --resume $sessionId" } else { $null }
}

# Write atomically: temp file plus replace, so a reader never sees half JSON.
try {
    $temp = "$sessionPath.tmp.$PID"
    [System.IO.File]::WriteAllText($temp, ($next | ConvertTo-Json -Depth 8), [System.Text.UTF8Encoding]::new($false))
    [System.IO.File]::Copy($temp, $sessionPath, $true)
    [System.IO.File]::Delete($temp)
} catch {
    # A failed snapshot write must never affect the hook's caller.
}

exit 0
