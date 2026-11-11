# RECOVERY — restoring host credentials from this repo

Everything committed here is **age-encrypted** (v1, ASCII armour). The age **private key is
deliberately not in this repo**; storing it beside the ciphertext would defeat the encryption.

## Where the private key lives

| Location | Detail | Verified |
|---|---|---|
| macOS keychain (operator Mac) | service `host-credentials-age-key`, account `kooshapari` | 2026-11-11: entry present and decrypts the current ciphertext |
| `~/.config/age/keys.txt` (operator Mac) | mode 600 | 2026-11-11 |
| Operator password manager | **operator action, not yet done** | NOT DONE |

If all three are lost, the ciphertext is unrecoverable. The keychain item is the primary copy;
the password-manager copy is what makes this survive the loss of the Mac itself.

## Restore procedure

```bash
# 1. recover the key
security find-generic-password -a kooshapari -s host-credentials-age-key -w > /tmp/age.key
chmod 600 /tmp/age.key

# 2. decrypt and unpack
age -d -i /tmp/age.key -o host-credentials.tar.gz host-credentials.tar.gz.age
tar -xzf host-credentials.tar.gz

# 3. verify before applying anything
md5 -q desk-config-20261110.tgz    # expect 31ace7f9910565d0360893d725c251db

# 4. apply onto a rebuilt host (review the archive contents first)
tar -tzf desk-config-20261110.tgz | head -50
sudo tar -xzf desk-config-20261110.tgz -C /
```

## Contents of the current bundle

| Member | What it is | md5 |
|---|---|---|
| `desk-config-20261110.tgz` | desk (WSL Fedora) config + secrets snapshot: shell config, service unit files, container configs, env files | `31ace7f9910565d0360893d725c251db` |
| `root/.hermes/.env` | Hermes environment file extracted from a live container | `631c02e2284af3379a036700964cce14` |

## Verification (do this before trusting a copy)

```bash
age -d -i <key-file> host-credentials.tar.gz.age | tar -tzf -
# must list both members above; a single member means a partial/truncated backup
```

A ciphertext of roughly 1.4 MB is expected. A ciphertext of a few KB means the tar missed the
main archive and the backup is incomplete: this happened once on 2026-11-11 and was caught by
the member listing, which is why verification is a required step rather than a formality.
