# macOS bridge LaunchAgent

These scripts install the Rust host bridge as a per-user LaunchAgent. They do not
use `sudo`; run them from the account that owns the host configuration and paired
device registry.

Build the bridge binary and use an existing config that is already private to
the current user, then install. The package never chmods or rewrites that config.

```sh
cargo build --manifest-path bridge/Cargo.toml --bin harnessdesk-bridge
packaging/macos/install.sh \
  --binary "$PWD/bridge/target/debug/harnessdesk-bridge" \
  --config /path/to/host-config.json
```

The installer requires absolute paths, a current-user-owned executable, and a
current-user-owned config with no group/world permissions. It rejects a config
whose configured socket already exists. An existing device registry must already
be private, and an existing connection-history directory must already be
user-only; the installer never repairs permissions by rewriting or chmodding
those state paths. If `HDESK_ACCESS_AUD` is set during installation, its public
audience value is copied to the LaunchAgent environment. Otherwise the bridge
uses the audience in the config.

The package owns only these install artifacts:

- `~/Library/Application Support/HarnessDesk/BridgeAgent/harnessdesk-bridge`
- `~/Library/LaunchAgents/dev.kooshapari.harnessdesk.bridge.plist`
- private stdout/stderr logs under `~/Library/Logs/HarnessDesk/BridgeAgent/`

The LaunchAgent runs as the logged-in user with `RunAtLoad` and `KeepAlive`.
The installer validates the generated XML plist with `plutil -lint` before it
bootstraps the job in the current user's GUI launchd domain. A bootstrap error
leaves the generated package files in place for inspection and recovery.

Uninstall with:

```sh
packaging/macos/uninstall.sh
```

Uninstall validates the package marker and exact executable path, unloads the
job if launchd reports it loaded, then removes only the package plist and copied
executable. It intentionally preserves the original config, paired-device
registry (`CONFIG` with `.devices.json` extension), connection history derived
from the configured socket, and logs. It does not offer a state purge option.

## Checks

Run the isolated packaging tests with:

```sh
python3 -m unittest discover -s packaging/macos -p 'test_*.py'
```

The tests use a temporary home directory and a fake launchctl runner. They never
load, start, stop, or inspect a real LaunchAgent. They also lint the generated
plist with the host's `plutil` and check the exact file ownership/mode boundary.
