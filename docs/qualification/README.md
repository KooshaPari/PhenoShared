# Qualification records

Each dated JSON record identifies the product commit, exact adapter artifact
source/hash, checks performed and excluded sequences. Raw local logs are retained
in ignored `.qualification/receipts/`; their hashes are recorded in the JSON.
Published records contain neither transcripts nor credentials.

## Opt-in native actor question witness

`AdapterInteractionTests` exercises the actual Swift WebSocket client,
`SessionTranscriptModel`, capability negotiation, explicit control and form
response against an isolated real actor. It is disabled without the manifest
variable and permits only a loopback `ws` control endpoint.

The private manifest has this structure:

```json
{
  "controlURL": "ws://127.0.0.1:PORT/control/v1",
  "tokenPath": "/private/fixture/device-token",
  "deviceID": "native-witness",
  "adapters": [
    {
      "harnessID": "forge",
      "sessionID": "ISOLATED_PERSISTENT_SESSION_ID",
      "controllerKey": "io.phenotype/interactionController",
      "questionPrompt": "SYNTHETIC_FOLLOWUP_acp"
    }
  ]
}
```

The actor must already exist, be listed inside the paired device's workspace
scope, and use a deterministic local provider that invokes an original question
tool. Use a fresh fixture; never point this witness at an operator session.
KCode uses controller key `jcode.interactionController` and its fixture's
`HARNESSDESK_QUESTION` prompt. Pairing tokens remain in mode0600 files.

```sh
HARNESSDESK_ACTOR_MANIFEST=/private/fixture/native.json \
  swift test --package-path Packages/HarnessDeskCore --jobs 1 \
  --filter AdapterInteractionTests
```

A pass proves native model integration with that exact actor/artifact. It does
not prove navigation, keyboard/IME, accessibility, voice permission behavior,
APNs delivery, installed-device continuity or the unexecuted negative controls.
No screenshots or recordings are taken.
