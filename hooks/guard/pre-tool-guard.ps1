<#
.SYNOPSIS
  Opt-in pre_tool guard for Jcode. NOT wired by default.

.DESCRIPTION
  Jcode's `pre_tool` hook is the only blocking hook: exit 2 returns stderr to
  the model and the tool call does not run. This guard blocks a small set of
  irreversible or infrastructure-destroying commands. It is deliberately
  narrow and fail-open: anything it cannot parse is allowed.

  Enable only if you want it, by adding to ~/.jcode/config.toml:

    pre_tool = 'powershell -NoProfile -ExecutionPolicy Bypass -File E:/.../hooks/guard/pre-tool-guard.ps1'

  It reads the tool input JSON on stdin (JCODE_HOOK_TOOL_INPUT is a bounded
  copy; stdin is authoritative) and JCODE_HOOK_TOOL_NAME from the environment.

  It prints only the rule id and a short reason, never the command text, so
  secrets embedded in a command are not echoed back.
#>

$ErrorActionPreference = 'Stop'

$toolName = $env:JCODE_HOOK_TOOL_NAME
$inputJson = ''
try {
    $inputJson = [Console]::In.ReadToEnd()
} catch {
    exit 0
}
if ([string]::IsNullOrWhiteSpace($inputJson)) {
    $inputJson = $env:JCODE_HOOK_TOOL_INPUT
}
if ([string]::IsNullOrWhiteSpace($inputJson)) { exit 0 }

$payload = $null
try {
    $payload = $inputJson | ConvertFrom-Json
} catch {
    exit 0
}

# Collect the strings that could carry a shell command, without printing them.
$candidates = @()
foreach ($field in @('command', 'cmd', 'line', 'script')) {
    $value = $payload.$field
    if ($value -is [string] -and $value.Trim()) { $candidates += $value }
}
if ($payload.argv -is [array]) {
    $candidates += ($payload.argv -join ' ')
}

if ($candidates.Count -eq 0) { exit 0 }

$rules = @(
    @{ Id = 'hc-lifecycle'; Pattern = '(?i)\bhc(\.exe)?\b[^\r\n]*\b(stop|restart)\b'; Reason = 'hc lifecycle commands are operator-only' },
    @{ Id = 'herdr-lifecycle'; Pattern = '(?i)\b(herdr|herdr-core)(\.exe)?\b[^\r\n]*\b(stop|kill|restart|shutdown)\b'; Reason = 'herdr lifecycle commands are operator-only' },
    @{ Id = 'kill-hc'; Pattern = '(?i)\b(taskkill|Stop-Process|kill|pkill)\b[^\r\n]*\b(hc|herdr|herdr-core)\b'; Reason = 'killing hc or herdr is operator-only' },
    @{ Id = 'stop-service'; Pattern = '(?i)\b(Stop-Service|sc(\.exe)?\s+stop|net\s+stop)\b[^\r\n]*\b(herdr|hc)\b'; Reason = 'stopping the terminal service is operator-only' },
    @{ Id = 'root-rm'; Pattern = '(?i)\brm\s+(-[A-Za-z]*r[A-Za-z]*f|-[A-Za-z]*f[A-Za-z]*r)\s+/(\s|$)'; Reason = 'recursive delete of / is never allowed' },
    @{ Id = 'format-volume'; Pattern = '(?i)\bformat(\.com)?\s+[A-Za-z]:'; Reason = 'formatting a volume is never allowed' },
    @{ Id = 'diskpart'; Pattern = '(?i)\bdiskpart\b'; Reason = 'disk partitioning is never allowed from an agent' },
    @{ Id = 'shutdown'; Pattern = '(?i)\b(shutdown|Restart-Computer|Stop-Computer)\b'; Reason = 'host power control is operator-only' },
    @{ Id = 'jcode-state-wipe'; Pattern = '(?i)Remove-Item[^\r\n]*(-Recurse|-Force)[^\r\n]*[\\/]\.jcode[\\/]state'; Reason = 'the agent-state ledger is not agent-writable this way' }
)

foreach ($rule in $rules) {
    foreach ($text in $candidates) {
        if ([regex]::IsMatch($text, $rule.Pattern)) {
            [Console]::Error.WriteLine("blocked by pre-tool-guard: $($rule.Id): $($rule.Reason)")
            exit 2
        }
    }
}

exit 0
