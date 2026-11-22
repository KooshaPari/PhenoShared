<#
.SYNOPSIS
  Shared ledger writer for non-Jcode harness adapters.

.DESCRIPTION
  Dot-source this file, then call Write-AgentLedgerRecord. It produces the same
  JSONL shape as hooks/state/agent-state.ps1 so every harness appends to one
  queryable stream:

    ts, event, harness, session_id, session_id_source, hc_terminal_id,
    hc_scope, hc_socket, cwd, model, status, source, duration_ms,
    output_bytes, tool, tokens{input,output,cache_read,cache_write,prompt},
    resume

  Behavioural rules copied from the Jcode observer, because they are the reason
  that script is safe to run on every event:

  - never write to stdout
  - always succeed; a failure to record must not affect the harness
  - append with bounded retries and no file lock held longer than one write
  - write the per-session snapshot atomically (temp file + move)
  - no OSC escapes, no HERDR_* reads, never touch hc

  State root: JCODE_STATE_DIR, else %USERPROFILE%\.jcode\state. Adapters are
  expected to reuse the Jcode root so a single ledger holds every harness.
#>

function Get-LedgerStateRoot {
    $root = [Environment]::GetEnvironmentVariable('JCODE_STATE_DIR')
    if (-not [string]::IsNullOrWhiteSpace($root)) { return $root }
    $homeDir = if ($env:USERPROFILE) { $env:USERPROFILE } elseif ($env:HOME) { $env:HOME } else { '.' }
    return (Join-Path $homeDir '.jcode\state')
}

function Get-LedgerEnv([string]$Name) {
    $value = [Environment]::GetEnvironmentVariable($Name)
    if ([string]::IsNullOrWhiteSpace($value)) { return $null }
    return $value
}

function ConvertTo-IntOrNull($Value) {
    if ($null -eq $Value) { return $null }
    $parsed = 0L
    if ([long]::TryParse([string]$Value, [ref]$parsed)) { return $parsed }
    return $null
}

function Write-LedgerLine([string]$Path, [string]$Line) {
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

function Write-LedgerSnapshot([string]$Path, $Record) {
    try {
        $temp = "$Path.tmp.$PID"
        [System.IO.File]::WriteAllText($temp, ($Record | ConvertTo-Json -Compress -Depth 8))
        if ([System.IO.File]::Exists($Path)) { [System.IO.File]::Delete($Path) }
        [System.IO.File]::Move($temp, $Path)
    } catch {
        # A snapshot is convenience state; the ledger line above is the record.
    }
}

<#
  New-AgentLedgerRecord builds the canonical record.

  Event names are the Jcode vocabulary. Adapters translate their own event
  names into these and must not invent new ones:
    session_start, turn_start, pre_tool, post_tool, turn_end, session_end,
    blocked, subagent_start, subagent_stop
#>
function New-AgentLedgerRecord {
    param(
        [Parameter(Mandatory = $true)][string]$Event,
        [Parameter(Mandatory = $true)][string]$Harness,
        # Untyped on purpose: a [string] parameter coerces $null to "", which
        # would make the null-vs-empty distinction in the ledger impossible.
        $SessionId,
        $SessionIdSource,
        $Cwd,
        $Model,
        $Status,
        $Source,
        $DurationMs,
        $OutputBytes,
        $ToolName,
        $ToolCallId,
        $InputTokens,
        $OutputTokens,
        $CacheReadTokens,
        $CacheWriteTokens,
        $PromptTokens,
        [string]$ResumeCommand
    )

    $hcTerminalId = Get-LedgerEnv 'HC_TERMINAL_ID'
    $hcScope = Get-LedgerEnv 'HC_SCOPE'
    $hcSocket = Get-LedgerEnv 'HC_TERMINAL_SOCKET'
    if (-not $hcSocket) { $hcSocket = Get-LedgerEnv 'HC_SOCKET' }

    # An adapter that has no value for a field passes an empty string by
    # accident of parameter binding; the ledger distinguishes null from "".
    function Normalize([string]$Value) {
        if ([string]::IsNullOrWhiteSpace($Value)) { return $null }
        return $Value
    }
    $SessionId = Normalize $SessionId
    $Cwd = Normalize $Cwd
    $Model = Normalize $Model
    $Status = Normalize $Status
    $Source = Normalize $Source
    $ToolName = Normalize $ToolName
    $ToolCallId = Normalize $ToolCallId

    if (-not $SessionId) { $SessionIdSource = 'unresolved' }
    elseif (-not $SessionIdSource) { $SessionIdSource = 'payload' }

    $record = [ordered]@{
        ts                = (Get-Date).ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ss.fffZ')
        event             = $Event
        harness           = $Harness
        session_id        = $SessionId
        session_id_source = $SessionIdSource
        hc_terminal_id    = $hcTerminalId
        hc_scope          = $hcScope
        hc_socket         = $hcSocket
        cwd               = $Cwd
        model             = $Model
        status            = $Status
        source            = $Source
        duration_ms       = ConvertTo-IntOrNull $DurationMs
        output_bytes      = ConvertTo-IntOrNull $OutputBytes
        tool              = $null
        tokens            = [ordered]@{
            input       = ConvertTo-IntOrNull $InputTokens
            output      = ConvertTo-IntOrNull $OutputTokens
            cache_read  = ConvertTo-IntOrNull $CacheReadTokens
            cache_write = ConvertTo-IntOrNull $CacheWriteTokens
            prompt      = ConvertTo-IntOrNull $PromptTokens
        }
        resume            = if ($SessionId) { $ResumeCommand } else { $null }
    }

    if ($ToolName) {
        $record.tool = [ordered]@{ name = $ToolName; call_id = $ToolCallId }
    }
    return $record
}

<#
  Write-AgentLedgerRecord appends the record and refreshes the per-session
  snapshot. Returns the record so a caller can inspect it in tests.
#>
function Write-AgentLedgerRecord {
    param([Parameter(Mandatory = $true)]$Record)

    $stateRoot = Get-LedgerStateRoot
    $currentDir = Join-Path $stateRoot 'current'
    try {
        [void][System.IO.Directory]::CreateDirectory($stateRoot)
        [void][System.IO.Directory]::CreateDirectory($currentDir)
    } catch {
        return $Record
    }

    $ledgerPath = Join-Path $stateRoot 'agent-ledger.jsonl'
    $line = $Record | ConvertTo-Json -Compress -Depth 8
    [void](Write-LedgerLine -Path $ledgerPath -Line $line)

    if (-not $Record.session_id) { return $Record }

    $safe = ($Record.session_id -replace '[^A-Za-z0-9._-]', '_')
    $sessionPath = Join-Path $currentDir "$safe.json"

    $previous = $null
    try {
        if ([System.IO.File]::Exists($sessionPath)) {
            $raw = [System.IO.File]::ReadAllText($sessionPath)
            if ($raw.Trim()) { $previous = $raw | ConvertFrom-Json }
        }
    } catch {
        $previous = $null
    }

    $state = switch ($Record.event) {
        'session_start' { 'idle' }
        'turn_start'    { 'working' }
        'pre_tool'      { 'working' }
        'post_tool'     { 'working' }
        'subagent_start' { 'working' }
        'subagent_stop' { 'working' }
        'blocked'       { 'blocked' }
        'turn_end'      { if ($Record.status -eq 'error') { 'error' } else { 'idle' } }
        'session_end'   { 'closed' }
        default         { 'unknown' }
    }

    $turn = 1
    if ($previous -and (($previous.turn -is [int]) -or ($previous.turn -is [long]))) {
        $turn = [int]$previous.turn + 1
    }

    # Tokens describe one turn and some harnesses repeat them; accumulate only
    # when a turn closes so totals are not double counted.
    $accumulate = ($Record.event -eq 'turn_end')
    function Next-Total($Previous, $Current) {
        if (-not $accumulate) {
            if ($null -ne $Previous) { return $Previous }
            return $Current
        }
        if ($null -eq $Previous -and $null -eq $Current) { return $null }
        $l = if ($null -eq $Previous) { 0L } else { [long]$Previous }
        $r = if ($null -eq $Current) { 0L } else { [long]$Current }
        return ($l + $r)
    }
    $prevTokens = if ($previous) { $previous.tokens } else { $null }
    $now = $Record.ts

    $snapshot = [ordered]@{
        session_id        = $Record.session_id
        session_id_source = $Record.session_id_source
        harness           = if ($previous -and $previous.harness) { $previous.harness } else { $Record.harness }
        hc_terminal_id    = $Record.hc_terminal_id
        hc_scope          = $Record.hc_scope
        hc_socket         = $Record.hc_socket
        cwd               = if ($Record.cwd) { $Record.cwd } elseif ($previous) { $previous.cwd } else { $null }
        model             = if ($Record.model) { $Record.model } elseif ($previous) { $previous.model } else { $null }
        state             = $state
        status            = $Record.status
        source            = $Record.source
        turn              = $turn
        last_event        = $Record.event
        started_at        = if ($previous -and $previous.started_at) { $previous.started_at } else { $now }
        updated_at        = $now
        tokens            = [ordered]@{
            input       = Next-Total ($prevTokens.input) $Record.tokens.input
            output      = Next-Total ($prevTokens.output) $Record.tokens.output
            cache_read  = Next-Total ($prevTokens.cache_read) $Record.tokens.cache_read
            cache_write = Next-Total ($prevTokens.cache_write) $Record.tokens.cache_write
            prompt      = Next-Total ($prevTokens.prompt) $Record.tokens.prompt
        }
        resume            = $Record.resume
    }

    Write-LedgerSnapshot -Path $sessionPath -Record $snapshot
    return $Record
}
