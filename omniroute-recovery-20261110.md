# OmniRoute data recovery verification

Recovery performed November 10, 2026 local time.

## Intent and root cause
Restore the user's existing dashboard login data and saved application information. The active WSL Podman container used a newly initialized persistent volume rather than the populated Windows database. Interpretation: login data includes existing password hashes and provider credentials, and information includes API keys, settings and routing combos.

## Recovery
- Source retained unchanged: C:\Users\koosh\AppData\Roaming\omniroute\storage.sqlite
- Active destination: FedoraLinux-Desk /var/lib/containers/storage/volumes/omniroute-data/_data/storage.sqlite
- Consistent SQLite snapshots and displaced destination files: /var/backups/omniroute/recovery-20261110-205056
- Original JWT/API key secrets and storage encryption key restored to the active server.env without exposing their values.
- Original password hashes were preserved, not reset.
- Container and watchdog restarted. Destination is the existing persistent named volume.

## Verified
- SQLite quick_check: ok.
- Active database has 57 provider connections, 117 API keys and 4 combos, matching source.
- Both dashboard password-related values match source exactly.
- Provider access tokens, refresh tokens and API key fields match source exactly immediately after startup.
- Windows-facing http://127.0.0.1:20128/login returns HTTP 200.
- Live health reports healthy and setupComplete true.
- Live providers API returns 57 connections and combos API returns 4 combos.
- Live settings report hasPassword true, setupComplete true, requireLogin false. Login enforcement was not enabled because recovery should preserve existing policy rather than silently alter it.
- Auth status without a session reports authenticated false.
- Application applied 13 migrations successfully, but warned that 53 historical migration versions have differing names. No observed startup failure. Retained pre-migration and recovery backups rather than modifying historical migration records.

## Limits
Browser bridge was unavailable, so a full browser workflow could not be completed. No password was supplied and none was guessed or reset. Actual password verification and upstream provider-token validity remain untested. Existing local API accessibility does not demonstrate an authenticated session. No inference of token validity should be made from data preservation alone.
