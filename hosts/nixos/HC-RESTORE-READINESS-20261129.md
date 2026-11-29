# HC restore readiness on nixos, 2026-11-29T07:09Z

Read-only assessment of what it would take to restore the HC runtime on nixos, following the
discovery in `REMEASUREMENT-20261129.md` that `hc` is absent there.

**Verdict: feasible, but BLOCKED BY ACTIVE CONTENTION, not by an operator decision.**

Correcting an earlier framing of mine: this was described as "the operator's call on timing".
That was wrong. The host is in use by another lane *right now*, which is a different state with
a different resolution — wait for the lock to clear, then act. No decision is needed.

---

## 1. Nothing HC-related is installed

```
hc:         ABSENT
herdr-core: ABSENT
herdr-app:  ABSENT
herdr:      ABSENT
HC_STORE=0    APP_STORE=0
```

Zero `/nix/store` paths match `herdr-core` or `herdr-app`. This is a complete absence, not a
PATH problem.

## 2. Prior state survives

```
~/.local/state/herdr-core/default   EXISTS
```

The HC state directory is intact. So HC previously ran on this host and only the **binary** was
lost — consistent with the 2026-11-28 user-profile recreation removing installed packages while
leaving `$HOME` state alone. This also means a restore does not start from nothing: the machine
identity and local state are still present.

## 3. The restore path is available and needs no elevation

```
curl -sfL -o /dev/null -w "%{http_code}" https://releases.herdr.dev/core/latest.json
  -> HTTP=200
HOME_LOCAL_WRITABLE=yes
```

The release endpoint answers, and `~/.local` is writable by the account. The sanctioned install
(`releases.herdr.dev/core/install.sh`) writes under `$HOME`, so **no sudo and no system-profile
change is required**. That keeps the blast radius to one user's profile.

## 4. Why it must not be done now

A live build is running on the host, holding an idle-inhibit lock for a bounded 45 minutes:

```
81728 systemd-inhibit --what=idle --why=herdr-app test suite 2026-11-29 (bounded 45m) --mode=block sleep 2700
84809 bash /home/kooshapari/builds/run-herdr-test3.sh
84904 /nix/store/...-cargo-1.99.1/bin/cargo test -p herdr-app -- --test-threads=1
85181 rustc --crate-name herdr_app ... --test
85188 rustc --crate-name herdr_app ... --crate-type bin
```

Installing the HC binary while a test suite for the same product is compiling would contend for
the profile and the target tree, and could change what the suite is testing out from under it.
The `systemd-inhibit` is itself evidence that the lane expects to own the host for a known,
bounded window.

**So the correct next step is to wait for that lock to clear, then install — not to seek
permission.**

## 5. Loose end worth naming

`~/.nix-profile/bin` currently contains only `gh`, `git`, `jq`, `python3` family binaries and
`idle`. Whatever else the original profile held is gone with the reset. A restore of HC alone will
not repopulate the rest; that is a separate question belonging to
`INCIDENT-20261128-user-profile-reset.md`.

---

## Procedure when the lock is clear

Not executed here. Recorded so the action is one reviewable step rather than an improvisation.

```
# 1. confirm the lock is gone
pgrep -af 'cargo test -p herdr-app' || echo CLEAR

# 2. install via the sanctioned channel (user scope, no sudo)
curl -fsSL https://releases.herdr.dev/core/install.sh | sh

# 3. verify against the release manifest, not against hope
hc --version                                  # expect 0.1.22
ls -d /nix/store/*herdr-core* 2>/dev/null | head   # may be a $HOME install instead

# 4. confirm the Desk sees it again
#    (from the desk) hc machine ls   -> nixos should report connected, not
#    "hc is not installed"
```

Step 4 is the acceptance test that matters: the gap was found from the Desk, so it must be closed
from the Desk.

All commands above are read-only except the install itself, which was **not** run.
