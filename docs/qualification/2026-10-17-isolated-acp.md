# Offline ACP isolation qualification: blocked before adapter launch

Observed 2026-10-17T10:50:42.852894Z. Product base `7d0aa28ca81bb10c3fa39fd4e245bfe47b781e0b`. This is experimental qualification infrastructure, not a usable native session journey.

`tools/qualification/isolated-acp.py` pins a cached adapter SHA256, copies one explicitly Closed archived session into an owned 0700 root, rejects live PIDs, pending/queued work and environment snapshots, strips inherited environment, and installs a deny-default macOS Seatbelt policy. Original user homes, shared sockets, outbound networking and Mach IPC (including credential services) have no allow rule. Only system runtime read paths and owned data are accessible. The adapter is eligible only after every negative control passes.

Actual result: the sandboxed Python control process aborted with signal 6 before producing control results. Denial controls therefore remain **UNQUALIFIED**. The runner returned failure and did not launch the ACP adapter. We did not weaken the policy or infer a protection pass from an aborted process. The particular missing runtime permission is UNKNOWN; calibration must preserve isolation from credential IPC and external helpers.

| Gate | Result |
|---|---|
| macOS sandbox-exec available | Confirmed |
| Exact pinned binary copy | SHA256 matches |
| Archived session copy | Byte-identical; original unchanged |
| Original-home read/write denial | NOT QUALIFIED: probe aborted |
| Shared UNIX-socket / TCP denial | NOT QUALIFIED: probe aborted |
| Owned-data allowance | NOT QUALIFIED: probe aborted |
| ACP initialize / list / reopen | NOT RUN |
| Passive history load | NOT RUN; current network policy also denies owned daemon sockets |
| Native GUI / user acceptance | NOT RUN |

The copied archive has four persisted messages, no environment snapshots, Closed status, and an inactive last PID. Recovery-record provenance is retained by ID/hash in the JSON receipt; its identity as an authentic user task rather than recovery-generated data has not been independently established. It must not be counted as a genuine user-session acceptance witness. No transcript or environment bytes are committed.

Four focused safety tests pass: a simulated aborted control never starts the adapter; incomplete/crashed/failed controls cannot authorize adapter execution; active/environment-bearing archives are rejected; the policy keeps network and Mach IPC denied. They verify the safety gate, not working macOS isolation or ACP compatibility.

Next oracle: calibrate minimal system-runtime permissions until all five controls independently pass, add an explicit denied credential-IPC control, then exercise initialize/list/reopen with an independently attributed archived real session. Passive load needs an additional separately controlled owned UNIX-socket policy and daemon identity/lifecycle controls. No new session, paid model prompt, controller acquisition, global config edit, app installation or deployment is authorized by this runner. Zero model prompts were submitted; zero API calls are not claimed from these failed controls.

The cached adapter source is a historical receipt claim, not reproducible-build proof: binary `d649bc210a4dbcc29d6e501208d683d45e4a6191ba8a0bc58a2df32e8f89cb5a` is attributed to `5ad1daf749c87f51682834c211fa2b62a3810664`, while its banner reports `ca9fa11`. Installed Jcode exact source `1c7426eb1925a1167eb56011fa479ad707cc28b6` lacks the required session/list and interaction-controller extension.

Run the gate tests with `python3 -m unittest discover -s tools/qualification -p test_isolated_acp.py -v`. Use the runner's `--help` for explicit pinned artifact and private archive inputs; it has no unsandboxed fallback.
