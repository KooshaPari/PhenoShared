#!/bin/bash
_remember_hook_json_failure() {
    printf '%s\n' "remember: hook input skipped: $1" >&2
    if [ "${_REMEMBER_HOOK_DETACHED_FAILURE:-0}" = 1 ]; then
        local _rhj_diag="${TMPDIR:-/tmp}/remember-session-end-error"
        (umask 077; set -C; printf '%s\n' "SessionEnd flush skipped: $1" > "$_rhj_diag") 2>/dev/null || true
    fi
}
_remember_read_hook_json() {
    local _rhj_assignments _REMEMBER_LAZY_PYTHON=1 REMEMBER_TOOLS_CACHE=0
    source "$_HOOK_DIR/detect-tools.sh" || return 1
    _remember_python </dev/null 2>/dev/null || {
        _remember_hook_json_failure 'no supported Python interpreter'
        return 1
    }
    if [ -t 0 ]; then
        _rhj_assignments=$(_remember_run_python "$_HOOK_DIR/hook-json-byte-prototype.py" "$1" </dev/null 2>/dev/null)
    else
        _rhj_assignments=$(_remember_run_python "$_HOOK_DIR/hook-json-byte-prototype.py" "$1" 2>/dev/null)
    fi
    if [ "$?" -ne 0 ]; then
        _remember_hook_json_failure 'input reader failed, or input invalid, too large, or timed out'
        return 1
    fi
    eval "$_rhj_assignments"
}
_remember_hook_json_legacy_stdin() {
    local LC_ALL=C _rs_buf="$_RHJ_RAW"
    if [[ "$_rs_buf" == *$'\n'* ]]; then
        source "$_HOOK_DIR/lib-stdin.sh"
        _remember_stdin_join_lines
    fi
    if [ -n "${2:-}" ] && [ "${#_rs_buf}" -gt "$2" ]; then
        _rs_buf=${_rs_buf:0:$2}
        _hook_stdin_truncated=1
    fi
    printf -v "$1" '%s' "$_rs_buf"
}
