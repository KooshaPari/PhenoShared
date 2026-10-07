# Implement here only after selecting the real service

No success-emitting driver or mock backend is delivered. Use `agent/DRIVER_PROTOCOL.md` and the exact scenarios to implement an adapter against the actual candidate API, isolated database, durable worker and test notification provider. Keep project-specific config under `agent-progress/local/` and out of public artifacts.

The default `founder-alpha` integration profile has 54 V1 scenarios. `all-planned` also includes FA-DATA-08, the independently staged V2 migration scenario. Do not pull V2 implementation into V1 just to make an all-planned run green.

Expected driver configuration shape:

```json
{
  "argv": ["node", "tests/driver.cjs"],
  "implementation_root": "/absolute/path/to/isolated/candidate",
  "mode": "real_services",
  "source_files": ["tests/driver.cjs", "services/api.ts", "services/worker.ts"]
}
```

Those filenames are illustrative; declare the real complete source inputs and have a reviewer verify coverage. They are not files claimed to exist. No credentials go in the config. The driver can obtain synthetic local sessions through its isolated setup or a separately protected test-configuration path. Never use the live customer database or a real email recipient in this corpus.

For a completed V1 service implementation, run the full wrapper with the actual driver:

```sh
python3 tools/agent_check.py run --tier full --service-driver agent-progress/local/driver.json
```

A declared `real_services` mode and source hash do not establish that a remote deployed service has matching bytes; independent deployment/database/provider evidence remains required. Default missing-driver behavior is BLOCKED and cannot be suppressed by a fixture pass.
