# host-credentials

Off-host, encrypted backups of host credentials and host configuration for the
KooshaPari machines (Mac + desk/WSL Fedora).

**This repository is a backup target, not a secret store.** Every payload is
encrypted with [age](https://age-encryption.org) before it is committed, using the
recipient in `age-recipient.txt`. The matching private key is held in the operator's
macOS keychain and password manager, never here.

## Files

| File | Purpose |
|---|---|
| `host-credentials.tar.gz.age` | age-encrypted tar of the credential bundle |
| `age-recipient.txt` | the age public key used to encrypt current payloads |
| `RECOVERY.md` | where the private key lives, and the exact restore procedure |

## Why this exists

On 2026-11-11 the only copies of the desk credential backup sat in a volatile scratch
directory (`~/CodeProjects/temp/...`) on the Mac. That is one disk failure away from
losing the access needed to rebuild the desk, and an early copy of this bundle was
destroyed mid-run by an unattributed cleanup process. This repo is the durable tier:
encrypted at rest, off the host, and verified by decrypting it back.

## Rules

- Never commit a private key, a plaintext archive, or an unencrypted `.env`.
- Verify every upload by decrypting it back and listing the members (see `RECOVERY.md`).
- Rotate by replacing the ciphertext in a commit; git history keeps the prior bundles.
