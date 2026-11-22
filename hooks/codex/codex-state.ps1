<#
.SYNOPSIS
  Codex lifecycle hook: translate a Codex hook event into one agent-state ledger
  record.

.DESCRIPTION
  Wired from %USERPROFILE%\.codex\hooks.json, one entry per event:

    "command": "powershell -NoProfile -ExecutionPolicy Bypass -File <this>"

  Codex passes the event as JSON on stdin (Claude-Code-shaped contract). Fields
  observed in the Codex binary and used here:

    hook_event_name   PascalCase event name, e.g. "PostToolUse"
    session_id        Codex thread/session id
    transcript_path   rollout transcript
    cwd               working directory
    model             model slug when supplied
    permission_mode   approval mode
    tool_name         tool id for PreToolUse / PostToolUse
    tool_input        tool arguments
    tool_response     tool result
    stop_hook_active  Stop re-entry guard

  Only hook_event_name is required. Everything else degrades to null, and an
  event that cannot be attributed is recorded with session_id null and
  session_id_source "unresolved" rather than the literal "unknown".

  Invariants: writes nothing to stdout (Codex reads stdout as a hook decision
  for some events), always exits 0, never starts or signals hc.

  Environment:
    JCODE_STATE_DIR   state root override (default %USERPROFILE%\.jcode\state)
    HC_TERMINAL_ID    hc terminal identity, when the hook inherits it
#>
param(
    [Parameter(Position = 0)]
    [string]$EventOverride = ""
)

$ErrorActionPreference = 'SilentlyContinue'

# Read the hook payload. Codex writes JSON and closes stdin, so a full read is
# safe here (unlike the Jcode observer, whose stdin stays open).
$raw = ''
try {
    if (-not [Console]::IsInputRedirected) { $raw = '' }
    else { $raw = [Console]::In.ReadToEnd() }
} catch {
    $raw = ''
}

$payload = $null
if ($raw -and $raw.Trim()) {
    try { $payload = $raw | ConvertFrom-Json } catch { $payload = $null }
}

function Get-Field([string]$Name) {
    if ($null -eq $payload) { return $null }
    $value = $payload.$Name
    if ($null -eq $value) { return $null }
    if ($value -is [string] -and [string]::IsNullOrWhiteSpace($value)) { return $null }
    return $value
}

$hookEvent = if ($EventOverride) { $EventOverride } else { [string](Get-Field 'hook_event_name') }
if (-not $hookEvent) { exit 0 }

# Codex event -> canonical ledger event. Anything unmapped is recorded as-is
# under a codex_ prefix so a new upstream event is visible instead of dropped.
$map = @{
    'SessionStart'      = 'session_start'
    'UserPromptSubmit'  = 'turn_start'
    'PreToolUse'        = 'pre_tool'
    'PostToolUse'       = 'post_tool'
    'Stop'              = 'turn_end'
    'SessionEnd'        = 'session_end'
    'PermissionRequest' = 'blocked'
    'Interrupt'         = 'turn_end'
    'SubagentStart'     = 'subagent_start'
    'SubagentStop'      = 'subagent_stop'
}
$event = $map[$hookEvent]
if (-not $event) { $event = 'codex_' + ($hookEvent -replace '[^A-Za-z0-9]+', '_').ToLowerInvariant() }

$status = switch ($hookEvent) {
    'Stop'              { 'ok' }
    'Interrupt'         { 'interrupted' }
    'PermissionRequest' { 'blocked' }
    'SessionEnd'        { 'closed' }
    default             { $null }
}

$sessionId = [string](Get-Field 'session_id')
$sessionSource = if ($sessionId) { 'payload' } else { $null }
if (-not $sessionId) {
    foreach ($fallback in @('CODEX_SESSION_ID', 'CODEX_THREAD_ID')) {
        $value = [Environment]::GetEnvironmentVariable($fallback)
        if (-not [string]::IsNullOrWhiteSpace($value)) {
            $sessionId = $value
            $sessionSource = 'codex_env'
            break
        }
    }
}

$toolName = [string](Get-Field 'tool_name')
$toolCallId = [string](Get-Field 'tool_call_id')
$tokens = Get-Field 'tokens'

# Dot-source the shared writer so its functions are visible in this scope.
. (Join-Path $PSScriptRoot '..\state\ledger-core.ps1')

$record = New-AgentLedgerRecord `
    -Event $event `
    -Harness 'codex' `
    -SessionId $sessionId `
    -SessionIdSource $sessionSource `
    -Cwd ([string](Get-Field 'cwd')) `
    -Model ([string](Get-Field 'model')) `
    -Status $status `
    -Source ([string](Get-Field 'source')) `
    -ToolName $toolName `
    -ToolCallId $toolCallId `
    -InputTokens $(if ($tokens) { $tokens.input } else { $null }) `
    -OutputTokens $(if ($tokens) { $tokens.output } else { $null }) `
    -CacheReadTokens $(if ($tokens) { $tokens.cache_read } else { $null }) `
    -CacheWriteTokens $(if ($tokens) { $tokens.cache_write } else { $null }) `
    -PromptTokens $(if ($tokens) { $tokens.prompt } else { $null }) `
    -ResumeCommand $(if ($sessionId) { "codex resume $sessionId" } else { $null })

[void](Write-AgentLedgerRecord -Record $record)
exit 0
