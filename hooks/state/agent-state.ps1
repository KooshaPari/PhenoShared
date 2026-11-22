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

  Identity resolution is layered, because an inherited environment leaks the
  *outer* session: JCODE_HOOK_SESSION_ID, then the JSON in JCODE_HOOK_PAYLOAD,
  then JCODE_SESSION_ID, and only then a harness session variable such as
  KCODE_SESSION_ID or CLAUDE_SESSION_ID. A record that cannot be attributed is
  written with a null session_id and `session_id_source: "unresolved"`; the
  literal `unknown` is never written, and no snapshot file is created for it.
#>
param(
    [Parameter(Position = 0)]
    [string]$Event = ""
)

$ErrorActionPreference = 'SilentlyContinue'

# Do NOT exit on JCODE_HOOKS_DISABLED: the harness sets that variable to 1 in the
# hook process itself (so anything the hook spawns cannot re-enter the hook).
# Treating it as a self-guard made every observer a silent no-op.

function Get-Env([string]$Name) {
    $value = [Environment]::GetEnvironmentVariable($Name)
    if ([string]::IsNullOrWhiteSpace($value)) { return $null }
    return $value
}

$eventName = if ($Event) { $Event } else { Get-Env 'JCODE_HOOK_EVENT' }
if (-not $eventName) { exit 0 }

# JCODE_HOOK_PAYLOAD mirrors every field as JSON. Observer hooks must not read
# stdin (it stays open and blocks), so the payload is the only fallback source.
$payload = $null
$rawPayload = Get-Env 'JCODE_HOOK_PAYLOAD'
if ($rawPayload) {
    try { $payload = $rawPayload | ConvertFrom-Json } catch { $payload = $null }
}
function Get-Payload($Name) {
    if ($null -eq $payload) { return $null }
    $value = $payload.$Name
    if ([string]::IsNullOrWhiteSpace([string]$value)) { return $null }
    return [string]$value
}

$stateRoot = Get-Env 'JCODE_STATE_DIR'
if (-not $stateRoot) {
    $homeDir = if ($env:USERPROFILE) { $env:USERPROFILE } elseif ($env:HOME) { $env:HOME } else { '.' }
    $stateRoot = Join-Path $homeDir '.jcode\state'
}
$ledgerPath = Join-Path $stateRoot 'agent-ledger.jsonl'
$currentDir = Join-Path $stateRoot 'current'

# Layered identity: the hook's own env wins, then its payload, then any harness
# session variable. KCODE_SESSION_ID is a last resort because a nested run
# inherits the parent's value.
$sessionId = Get-Env 'JCODE_HOOK_SESSION_ID'
$sessionIdSource = if ($sessionId) { 'env' } else { $null }
if (-not $sessionId) {
    $sessionId = Get-Payload 'session_id'
    if ($sessionId) { $sessionIdSource = 'payload' }
}
if (-not $sessionId) {
    $sessionId = Get-Env 'JCODE_SESSION_ID'
    if ($sessionId) { $sessionIdSource = 'jcode_env' }
}
if (-not $sessionId) {
    foreach ($fallback in @('KCODE_SESSION_ID', 'CLAUDE_SESSION_ID', 'OPENCODE_SESSION_ID')) {
        $sessionId = Get-Env $fallback
        if ($sessionId) { $sessionIdSource = $fallback.ToLowerInvariant(); break }
    }
}
if (-not $sessionId) { $sessionIdSource = 'unresolved' }
$sessionPath = $null
if ($sessionId) {
    $safeSession = ($sessionId -replace '[^A-Za-z0-9._-]', '_')
    $sessionPath = Join-Path $currentDir "$safeSession.json"
}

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

# A nested session inherits its parent's KCODE_* variables, so a bare KCODE_*
# scan mislabels every jcode session as kcode. Require a hook-ownership signal.
$harness = 'jcode'
foreach ($key in [Environment]::GetEnvironmentVariables().Keys) {
    if ([string]$key -like 'KCODE_HOOK_*') { $harness = 'kcode'; break }
}
if ($harness -eq 'jcode' -and (Get-Payload 'harness')) { $harness = Get-Payload 'harness' }
$status = Get-Env 'JCODE_HOOK_STATUS'
$source = Get-Env 'JCODE_HOOK_SOURCE'
$model = Get-Env 'JCODE_HOOK_MODEL'
if (-not $model) { $model = Get-Payload 'model' }
$cwd = Get-Env 'JCODE_HOOK_CWD'
if (-not $cwd) { $cwd = Get-Payload 'cwd' }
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
    session_id_source = $sessionIdSource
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
    resume         = if ($sessionId) { "jcode --resume $sessionId" } else { $null }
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
    if ($sessionPath -and [System.IO.File]::Exists($sessionPath)) {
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
    session_id_source = $sessionIdSource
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
    resume         = if ($sessionId) { "jcode --resume $sessionId" } else { $null }
}

# Write atomically: temp file plus replace, so a reader never sees half JSON.
# Without a session id there is no per-session file to write; the ledger line is
# still written above so the unattributed event is not lost.
try {
    if (-not $sessionPath) { throw 'no session id; snapshot skipped' }
    $temp = "$sessionPath.tmp.$PID"
    [System.IO.File]::WriteAllText($temp, ($next | ConvertTo-Json -Depth 8), [System.Text.UTF8Encoding]::new($false))
    [System.IO.File]::Copy($temp, $sessionPath, $true)
    [System.IO.File]::Delete($temp)
} catch {
    # A failed snapshot write must never affect the hook's caller.
}

exit 0
