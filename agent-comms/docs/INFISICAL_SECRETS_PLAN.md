# Secrets from Infisical — plan and scaffold (NOT YET ACTIVE)

The only open blocker in the comms plane is
`~/.config/agent-comms/bridge.env`, which `bin/discord-send.sh` needs to sign a
send through the Cloudflare Worker:

```
DISCORD_BRIDGE_URL=https://bridge.kooshapari.com/discord/send
DISCORD_BRIDGE_HMAC_SECRET=<32+ random chars>
```

Those values are shared with the Worker, are not in this repo, and cannot be
derived. The bridge CLI path already works without them (persona webhooks), so
this is not urgent — it is the *signed Worker* path that is unavailable.

## Current state of the tooling on this host

| Check | Result |
|---|---|
| `infisical` CLI | installed, `/opt/homebrew/bin/infisical`, v0.43.114 |
| `~/.infisical` | present |
| Existing project binding | `~/CodeProjects/Tracera/.infisical.json` only |
| **Login session** | **none** — `infisical user get token` reports "No valid login session found" and starts an interactive login |

**Nothing below can be provisioned until someone completes `infisical login`.**
That is an interactive, browser-based step and is deliberately not automated
here.

## The shape once logged in

1. **Login** (human, once): `infisical login`
2. **Project**: either use an existing ops project or create one for the comms
   plane. Secret names, in the environment the agent will read (e.g. `prod`):
   - `DISCORD_BRIDGE_URL`
   - `DISCORD_BRIDGE_HMAC_SECRET`
3. **Machine identity** for this host, with read access to those two secrets
   only. Use `universal-auth` here: this is a macOS workstation, and none of the
   platform-native methods (kubernetes / aws-iam / azure / gcp) apply. Write the
   client ID and secret to files outside the repo, chmod 600.
4. **Agent + template** renders `bridge.env` on a poll interval.

## Agent config scaffold

```yaml
# ~/.config/agent-comms/infisical-agent.yaml   (chmod 600)
infisical:
  address: "https://app.infisical.com"
  exit-after-auth: false
  retry-strategy:
    max-retries: 3
    max-delay: "5s"
    base-delay: "200ms"

auth:
  type: "universal-auth"
  config:
    client-id: "/Users/kooshapari/.config/agent-comms/.infisical-client-id"
    client-secret: "/Users/kooshapari/.config/agent-comms/.infisical-client-secret"

templates:
  - template-content: |
      {{- with listSecrets "REPLACE_PROJECT_ID" "prod" "/" }}
      {{- range . }}
      {{ .Key }}={{ .Value }}
      {{- end }}
      {{- end }}
    destination-path: "/Users/kooshapari/.config/agent-comms/bridge.env"
    config:
      polling-interval: "5m"
      execute:
        # See the permission note below before removing this.
        command: "chmod 600 /Users/kooshapari/.config/agent-comms/bridge.env"
        timeout: 10
```

## Two things that will silently break this

**1. File mode.** `discord-send.sh` *refuses* a `bridge.env` that is not `0600`
(it checks, and exits). A file written by the agent may land `0644` depending on
umask, so the render must be followed by a `chmod 600`. The `execute.command`
above does exactly that, which is why it is not optional.

**2. Template scope.** `listSecrets <project-id> <env> "/"` renders **every**
secret in that environment into `bridge.env`. If the project holds anything other
than these two values, either point the template at a dedicated folder
(`listSecrets "PROJECT_ID" "prod" "/comms"`) or use
`getSecretByName` for each of the two keys. Do not let an unrelated secret leak
into a file the Discord sender reads.

## Why this is the right home for it

- The HMAC secret is shared with a Cloudflare Worker, so it must be retrievable
  by more than one system. A local `.env` beside one checkout is the worst place
  for it, and is exactly why it went missing.
- It allows *rotating* the secret without editing files on this host.
- The alternative — someone pasting the value into a chat — is what this repo's
  own docs forbid.

## Verify before trusting it

```bash
# renders and exits (does not daemonise)
infisical agent --config ~/.config/agent-comms/infisical-agent.yaml
ls -l ~/.config/agent-comms/bridge.env       # must be -rw-------
./scripts/smoke-comms.sh                     # unaffected: uses the bridge CLI
```

Note `scripts/smoke-comms.sh` proves the bridge CLI path, not the signed Worker
path. Once `bridge.env` exists, test the signed path directly with
`bin/discord-send.sh "test"` — it prints the Worker's JSON response.
