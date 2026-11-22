# session_start wrapper: records the ledger entry, then refreshes fleet names.
#
# Why this exists: a Task Scheduler refresh could not reach hc. Tasks run in a
# different logon session, and the hc named pipe rejects them with
# "Access is denied (os error 5)" / ECONNREFUSED. Measured 2 successes out of 10.
# Running the refresh from inside a real agent session inherits HC_TERMINAL_SOCKET
# and therefore always has access.
#
# Behaviour: never blocks the session, never fails, debounced to one refresh per
# minute so a burst of sessions does not stampede hc.

param([string]$Reason = 'session_start')

$ErrorActionPreference = 'SilentlyContinue'

$stateDir = Join-Path $env:USERPROFILE '.kcode\state'
$logPath = Join-Path $stateDir 'autolabel-task.log'
$stampPath = Join-Path $stateDir 'autolabel-last-refresh.txt'
$repo = if ($env:HARNESS_PLUMBING_REPO) { $env:HARNESS_PLUMBING_REPO } else { 'E:\koosh\CodeProjects\harness-plumbing' }
$bun = Join-Path $env:USERPROFILE 'bun\bun-windows-x64\bun.exe'

# 1) Always record the ledger entry first, exactly as before.
$agentState = Join-Path $PSScriptRoot 'agent-state.ps1'
if (Test-Path -LiteralPath $agentState) {
    & powershell -NoProfile -ExecutionPolicy Bypass -File $agentState $Reason 2>$null | Out-Null
}

# 2) Best-effort fleet name refresh.
try {
    if (-not $env:HC_TERMINAL_SOCKET) { exit 0 }
    if (-not (Test-Path -LiteralPath $bun)) { exit 0 }
    $cli = Join-Path $repo 'src\cli\index.ts'
    if (-not (Test-Path -LiteralPath $cli)) { exit 0 }
    if (-not (Test-Path -LiteralPath $stateDir)) { New-Item -ItemType Directory -Force -Path $stateDir | Out-Null }

    if (Test-Path -LiteralPath $stampPath) {
        $age = (Get-Date) - (Get-Item -LiteralPath $stampPath).LastWriteTime
        if ($age.TotalSeconds -lt 60) { exit 0 }
    }
    Set-Content -LiteralPath $stampPath -Value ((Get-Date).ToString('o')) -Encoding ASCII

    $cmd = '"/d" /c ""{0}" "{1}" fleet autolabel --if-missing --quiet >> "{2}" 2>&1"' -f $bun, $cli, $logPath
    Start-Process -FilePath $env:ComSpec -ArgumentList $cmd -WindowStyle Hidden | Out-Null
} catch {
    # a hook must never fail the session
}

exit 0
