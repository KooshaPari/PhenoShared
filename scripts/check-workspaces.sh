#!/usr/bin/env bash
# check-workspaces.sh — discover every INDEPENDENT Cargo workspace in the tree
# and enforce fmt + clippy + test on each.
#
# WHY THIS EXISTS
# ---------------
# A cargo workspace whose manifest is NOT a member of the root [workspace] is
# invisible to the root-wide gates: `cargo fmt --all -- --check` and
# `cargo nextest run --workspace` never see it. A crate can therefore be red
# under the pinned toolchain while every root gate stays green. Measured on this
# repo: two independent tooling crates were fmt-dirty on `main` and the root fmt
# gate still returned 0. That is the same class of dishonesty as a test that
# cannot fail, so it is closed here rather than per-crate by hand.
#
# DISCOVERY IS DYNAMIC
# --------------------
# This script enumerates workspace roots from the filesystem + `cargo metadata`,
# so a crate added tomorrow is covered without editing this script or the
# workflow. Two kinds of root are discovered:
#   1. every Cargo.toml containing a `[workspace]` table, and
#   2. every Cargo.toml with a `[package]` that is NOT a member of the root
#      workspace (a single-package independent workspace).
#
# EXPLICIT SKIPS
# --------------
# A skip is a decision on the record; a silent omission is not. Workspaces that
# legitimately cannot run a check here are listed in SKIP_CHECKS/SKIP_REASON
# below, and are STILL printed in the summary as SKIP so nothing hides.
#
# EXIT STATUS
# -----------
# Every discovered workspace is always reported (fmt/clippy/test, pass/fail/skip)
# to stdout and to $GITHUB_STEP_SUMMARY. All checks on all workspaces run to
# completion first, then the script exits non-zero if any non-skipped check
# failed. `set -o pipefail` is on; no command's status is swallowed and no
# `|| true` is used.
#
#   0  every non-skipped check passed
#   1  at least one real check failed (your code is red)
#   2  discovery failed or enumerated no roots (infrastructure, NOT your code)
#   3  interpreter too old: this script needs bash >= 4; rerun with bash 5
#
# Exit 3 exists because macOS ships /bin/bash 3.2, where the bash-4 features
# below abort with an opaque "declare -A: invalid option" that rc 1 would make
# indistinguishable from a real gate failure. An unusable shell is not a red gate.

# ---- Interpreter guard ----------------------------------------------------------
if [ "${BASH_VERSINFO[0]:-0}" -lt 4 ]; then
  echo "check-workspaces: requires bash >= 4 (found ${BASH_VERSION:-unknown}); rerun with bash 5, e.g. /opt/homebrew/bin/bash scripts/check-workspaces.sh" >&2
  exit 3
fi

set -uo pipefail   # NOT -e: we run every check, collect failures, then decide.

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$REPO_ROOT" || { echo "check-workspaces: cannot cd to $REPO_ROOT" >&2; exit 2; }

# ---- Explicit, auditable skips (KEY = workspace dir relative to repo root) ------
declare -A SKIP_CHECKS SKIP_REASON
# Root workspace: already enforced end-to-end by dedicated jobs (lint.yml
# fmt+clippy, cvp.yml check/test/fmt/clippy, platform-tests.yml, test.yml
# nextest, helios-lite-nightly.yml). Re-running the whole 50-crate build here
# would duplicate them and could diverge from the nextest-based test gate.
SKIP_CHECKS["."]="fmt clippy test"
SKIP_REASON["."]="root workspace already enforced by lint.yml/cvp.yml/platform-tests.yml/test.yml"
# cargo-fuzz target: needs nightly + libfuzzer sanitizer toolchain. The smoke
# run lives in .github/workflows/fuzz.yml (cargo fuzz run ... -runs=1000). fmt
# is still enforced because rustfmt is toolchain-agnostic.
SKIP_CHECKS["fuzz"]="clippy test"
SKIP_REASON["fuzz"]="cargo-fuzz harness needs nightly libfuzzer; smoke covered by fuzz.yml"
# Tauri GUI wrapper: its manifest is a [package] inside the root tree but is not
# in root members and root has no exclude, so cargo refuses it ("believes it's
# in a workspace when it's not"); building it also needs webkit2gtk-4.1/gtk-3
# dev libraries absent from the stock runner. Resolving its workspace membership
# is a separate decision (out of scope here).
SKIP_CHECKS["desktop/src-tauri"]="fmt clippy test"
SKIP_REASON["desktop/src-tauri"]="root-membership TBD + Tauri needs webkit2gtk/gtk system libs"

is_skipped() {  # $1 = check name, $2 = skips string (" fmt clippy ")
  case " $2 " in *" $1 "*) return 0;; *) return 1;; esac
}

# ---- Discovery ------------------------------------------------------------------
# Capture the discovery command's OUTPUT and EXIT STATUS explicitly. A process
# substitution (`< <(...)`) discards python3's status, so a discovery command that
# failed yet still enumerated a few roots would silently gate a PARTIAL set. Fail
# closed instead: any non-zero discovery status aborts with rc 2 naming the step.
WS_ROOTS_RAW="$(python3 - "$REPO_ROOT" <<'PY'
import json, os, subprocess, sys
root = os.path.realpath(sys.argv[1])

def manifests():
    for dp, dns, fns in os.walk(root):
        dns[:] = sorted(d for d in dns if d not in ('.git', 'target', 'node_modules'))
        if 'Cargo.toml' in fns:
            yield os.path.join(dp, 'Cargo.toml')

def has_table(path, table):
    try:
        with open(path, encoding='utf-8', errors='replace') as f:
            return any(l.strip() == table for l in f)
    except OSError:
        return False

# Root workspace members, resolved deterministically via cargo (no glob guessing).
member_dirs = set()
root_manifest = os.path.join(root, 'Cargo.toml')
if os.path.exists(root_manifest):
    try:
        out = subprocess.run(
            ['cargo', 'metadata', '--no-deps', '--format-version', '1',
             '--manifest-path', root_manifest],
            capture_output=True, text=True, check=True).stdout
        for p in json.loads(out).get('packages', []):
            member_dirs.add(os.path.dirname(os.path.realpath(p['manifest_path'])))
    except Exception as e:  # noqa: BLE001 - fail closed, never gate a partial set
        sys.stderr.write('check-workspaces: cargo-metadata discovery step failed: {}\n'.format(e))
        sys.exit(2)

roots = set()
for m in manifests():
    d = os.path.dirname(os.path.realpath(m))
    if has_table(m, '[workspace]'):
        roots.add(d)
    elif has_table(m, '[package]') and d not in member_dirs:
        roots.add(d)

for d in sorted(roots):
    print(os.path.relpath(d, root))
PY
)"
disc_rc=$?
if [ "$disc_rc" -ne 0 ]; then
  echo "::error::check-workspaces: workspace discovery failed (discovery step 'python3/cargo metadata' exited $disc_rc; see stderr above) - refusing to gate a partial workspace set" >&2
  exit 2
fi

WS_ROOTS=()
if [ -n "$WS_ROOTS_RAW" ]; then
  mapfile -t WS_ROOTS <<< "$WS_ROOTS_RAW"
fi

if [ "${#WS_ROOTS[@]}" -eq 0 ]; then
  echo "::error::check-workspaces: no workspace roots discovered; discovery is broken" >&2
  exit 2
fi

echo "check-workspaces: discovered ${#WS_ROOTS[@]} workspace root(s): ${WS_ROOTS[*]}"

SUMMARY="${GITHUB_STEP_SUMMARY:-/dev/null}"
{
  echo "### Independent-workspace gates"
  echo
  echo "Discovered ${#WS_ROOTS[@]} workspace root(s): \`${WS_ROOTS[*]}\`"
  echo
  echo "| workspace | fmt | clippy | test | result | note |"
  echo "|---|---|---|---|---|---|"
} >> "$SUMMARY"

overall=0
failed=()

# run_check <ws> <skips> <label> <dir> <cmd...>  -> sets REPLY to PASS/FAIL/SKIP
run_check() {
  local ws="$1" skips="$2" label="$3" dir="$4"; shift 4
  if is_skipped "$label" "$skips"; then
    echo "[$ws] $label: SKIP (${SKIP_REASON[$ws]:-})"
    REPLY="SKIP"
    return 0
  fi
  echo "[$ws] $label: run -> $*"
  ( cd "$dir" && "$@" )
  local rc=$?
  if [ "$rc" -eq 0 ]; then
    echo "[$ws] $label: PASS"
    REPLY="PASS"
  else
    echo "[$ws] $label: FAIL (rc=$rc)"
    REPLY="FAIL"
    return 1
  fi
  return 0
}

for ws in "${WS_ROOTS[@]}"; do
  echo "================ workspace: $ws ================"
  skips="${SKIP_CHECKS[$ws]:-}"
  res_fmt="SKIP"; res_clippy="SKIP"; res_test="SKIP"
  ws_rc=0

  run_check "$ws" "$skips" fmt "$ws" cargo fmt --all -- --check || ws_rc=1; res_fmt="$REPLY"
  run_check "$ws" "$skips" clippy "$ws" cargo clippy --all-targets --all-features -- -D warnings || ws_rc=1; res_clippy="$REPLY"
  run_check "$ws" "$skips" test "$ws" cargo test --no-fail-fast || ws_rc=1; res_test="$REPLY"

  if [ "$ws_rc" -ne 0 ]; then
    result="FAIL"
    failed+=("$ws")
    overall=1
  elif [ "$res_fmt" = "PASS" ] || [ "$res_clippy" = "PASS" ] || [ "$res_test" = "PASS" ]; then
    result="PASS"
  else
    result="SKIP"
  fi

  note="${SKIP_REASON[$ws]:-}"
  echo "---- workspace $ws: $result (fmt=$res_fmt clippy=$res_clippy test=$res_test) ----"
  echo "| \`$ws\` | $res_fmt | $res_clippy | $res_test | **$result** | $note |" >> "$SUMMARY"
done

{
  echo
  if [ "$overall" -eq 0 ]; then
    echo "**All independent workspaces passed.**"
  else
    echo "**FAILED workspaces:** ${failed[*]}"
  fi
} >> "$SUMMARY"

if [ "$overall" -ne 0 ]; then
  echo "check-workspaces: FAILED workspaces: ${failed[*]}" >&2
  exit 1
fi
echo "check-workspaces: all independent workspaces passed"
exit 0
