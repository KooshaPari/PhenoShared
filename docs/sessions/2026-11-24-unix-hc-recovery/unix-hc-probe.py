"""Probe 3: real HC (herdr-core 0.1.21) on nixos, real jcode + kcode.

Two phases against one private core (own XDG_RUNTIME_DIR, own state/config dirs,
own terminals):

  POSITIVE  a pane whose argv names a real session (`jcode --resume <id>`) is saved
            with that exact id, and after quitting the agent the plugin types that
            exact id back. Proven from structured replies (terminal.get) plus the
            harness's own client_sessions/<pid> mapping, never from a screen tail.

  NEGATIVE  the same saved snapshot, with the two session records removed from the
            harness stores, must NOT be typed back: the exact-resume gate warns on
            stderr and leaves the pane at its shell.

No operator screen is read. Every claim comes from a JSON reply or an exit code.
"""
import json
import os
import signal
import socket
import subprocess
import time

ROOT = "/home/kooshapari/hcacc3"
RUN = os.path.join(ROOT, "run")
SOCK = os.path.join(RUN, "herdr-core/default.sock")
EXE = "/home/kooshapari/builds/herdr-revive-hc/target/release/herdr-revive"
STATE_A = os.path.join(ROOT, "revive-a")
STATE_B = os.path.join(ROOT, "revive-b")
CFG = os.path.join(ROOT, "cfg")
STATE = os.path.join(ROOT, "state")
WORK = os.path.join(ROOT, "work")
HOME = "/home/kooshapari"
BASH = "/run/current-system/sw/bin/bash"
SPACE = "hcacc3"
TAB = "t1"
JEXE = os.path.join(HOME, ".local/bin/jcode")
KEXE = os.path.join(HOME, ".local/bin/kcode")

for d in (RUN, STATE, STATE_A, STATE_B, CFG, WORK):
    os.makedirs(d, exist_ok=True)
os.chmod(RUN, 0o700)
open(os.path.join(CFG, "config.toml"), "w").write(
    'auto_restore = false\nauto_save = false\ndebounce_ms = 5000\nsettle_ms = 2500\n'
    'timeout_ms = 10000\nretention = 10\ninterval_seconds = 900\ntransport = "direct"\n'
    'allowed_programs = ["jcode", "kcode"]\nmatch_program_basename = true\n'
    "resume_agents = true\nagent_extra_args = {}\nagent_launchers = []\n"
)

LOG = []


def say(*parts):
    line = " ".join(str(p) for p in parts)
    LOG.append(line)
    print(line, flush=True)


core_env = dict(os.environ)
core_env.update(XDG_RUNTIME_DIR=RUN, XDG_CONFIG_HOME=CFG, XDG_STATE_HOME=STATE,
                TERM="xterm-256color")
start = subprocess.run(["herdr-core", "server", "start", "--json"], env=core_env,
                       capture_output=True, text=True, timeout=120)
say("STEP0_CORE_START rc=", start.returncode, "out=", start.stdout.strip()[:300],
    "err=", start.stderr.strip()[:300])
deadline = time.time() + 20
while not os.path.exists(SOCK) and time.time() < deadline:
    time.sleep(0.2)
say("STEP0_SOCKET", SOCK, "exists", os.path.exists(SOCK), "EXE", EXE,
    "exists", os.path.exists(EXE))

conn = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
conn.settimeout(1.0)
conn.connect(SOCK)
rid = [0]
pending = [b""]


def call(method, params, timeout=60):
    rid[0] += 1
    mine = rid[0]
    conn.sendall(json.dumps({"jsonrpc": "2.0", "id": mine, "method": method,
                             "params": params}).encode() + b"\n")
    end = time.time() + timeout
    while time.time() < end:
        while b"\n" in pending[0]:
            line, pending[0] = pending[0].split(b"\n", 1)
            if not line.strip():
                continue
            msg = json.loads(line)
            if msg.get("id") == mine:
                return msg
        try:
            chunk = conn.recv(65536)
        except socket.timeout:
            continue
        if not chunk:
            return {"closed": method}
        pending[0] += chunk
    return {"timeout": method}


def exe(state=STATE_A, *args, timeout=300):
    cmd = [EXE, "--host", "core", "--state-dir", state, "--config-dir", CFG,
           "--socket", SOCK] + list(args)
    p = subprocess.run(cmd, capture_output=True, text=True, timeout=timeout,
                       stdin=subprocess.DEVNULL,
                       env=dict(os.environ, XDG_RUNTIME_DIR=RUN, XDG_STATE_HOME=STATE))
    return p.returncode, p.stdout.strip(), p.stderr.strip()


def client_id(agent_home, pid):
    path = os.path.join(HOME, agent_home, "client_sessions", str(pid))
    if not os.path.isfile(path):
        return None
    try:
        body = open(path, encoding="utf-8", errors="replace").read().strip()
    except OSError:
        return None
    return body or None


def derive(pid):
    hits = [(h, i) for h, i in (("jcode", client_id(".jcode", pid)),
                                ("kcode", client_id(".kcode", pid))) if i]
    return hits[0] if len(hits) == 1 else None


def store_entries(sid):
    out = []
    for root in (".jcode", ".kcode"):
        d = os.path.join(HOME, root, "sessions")
        if not os.path.isdir(d):
            continue
        for n in os.listdir(d):
            if os.path.splitext(n)[0] == sid:
                out.append(os.path.join(d, n))
    return sorted(out)


def fg_of(addr):
    g = call("terminal.get", {"terminal": addr}).get("result") or {}
    return g.get("pid"), (g.get("foreground") or {})


def wait_idle(addr, seconds=40):
    end = time.time() + seconds
    while time.time() < end:
        root, fg = fg_of(addr)
        if fg.get("pid") in (None, root):
            return True, root, fg
        time.sleep(2)
    root, fg = fg_of(addr)
    return fg.get("pid") in (None, root), root, fg


def wait_agent(addr, agent, seconds=45):
    end = time.time() + seconds
    pid = None
    got = None
    while time.time() < end:
        root, fg = fg_of(addr)
        pid = fg.get("pid")
        got = derive(pid) if pid else None
        if got and got[0] == agent:
            return pid, got
        time.sleep(3)
    return pid, got


say("STEP0b_HELLO", json.dumps(call("hello", {}))[:160])
prior = (call("terminal.list", {"labels": {"herdr.space": SPACE}}).get("result") or {}).get("terminals") or []
for t in prior:
    say("STEP0d_KILL_PRIOR", t.get("address"))
    call("terminal.kill", {"terminal": t.get("address")})
if prior:
    time.sleep(2)

AGENTS = (("ids-j", "jcode", JEXE), ("ids-k", "kcode", KEXE))
created = {}
for tag, _agent, _prog in AGENTS:
    r = call("terminal.run", {"argv": [BASH, "-l"], "cwd": WORK, "keep": True,
                              "labels": {"herdr.space": SPACE, "herdr.tab": TAB}})
    res = r.get("result") or {}
    say("STEP1_SHELL", tag, "address=", res.get("address"), "pid=", res.get("pid"),
        "err=", json.dumps(r.get("error"))[:200])
    created[tag] = res.get("address")
time.sleep(6)

# Phase A: bare launch, only to learn this harness's own new session id.
for tag, _agent, prog in AGENTS:
    call("terminal.send", {"terminal": created[tag], "text": prog})
    say("STEP2A_BARE", tag, "typed", prog)
time.sleep(30)
for tag, _agent, _prog in AGENTS:
    call("terminal.send", {"terminal": created[tag], "text": "reply with the single word ok"})
    say("STEP2A_PROMPT", tag)
time.sleep(35)

first = {}
for tag, agent, _prog in AGENTS:
    addr = created[tag]
    pid, got = wait_agent(addr, agent, 60)
    say("STEP3A_DERIVE", tag, "fg_pid=", pid, "derived=", json.dumps(got))
    if got and got[0] == agent:
        first[tag] = {"address": addr, "agent": agent, "pid": pid, "id": got[1]}
say("STEP3B_IDS", json.dumps(first)[:800])
if len(first) != 2:
    say("ABORT", "both agents must start; got", json.dumps(first))
    for addr in created.values():
        if addr:
            call("terminal.kill", {"terminal": addr})
    raise SystemExit(3)

for tag, rec in first.items():
    call("terminal.send", {"terminal": rec["address"], "text": "/quit"})
for tag, rec in first.items():
    ok, _root, fg = wait_idle(rec["address"], 40)
    say("STEP4A_QUIT", tag, "fg_name=", fg.get("name"), "fg_pid=", fg.get("pid"), "EXITED=", ok)
    if not ok:
        try:
            os.kill(rec["pid"], signal.SIGKILL)
            say("STEP4A_KILL", tag, rec["pid"])
        except OSError as e:
            say("STEP4A_KILL", tag, "refused:", e)
        time.sleep(3)
for tag, rec in first.items():
    say("STEP4B_STORE", tag, "id=", rec["id"], "entries=", json.dumps(store_entries(rec["id"])))

# Phase B: the supported path. The exact session is named in the argv.
time.sleep(2)
for tag, rec in first.items():
    prog = JEXE if rec["agent"] == "jcode" else KEXE
    line = "%s --resume %s" % (prog, rec["id"])
    call("terminal.send", {"terminal": rec["address"], "text": line})
    say("STEP5A_RESUME_LAUNCH", tag, line)
time.sleep(30)
for tag, rec in first.items():
    call("terminal.send", {"terminal": rec["address"], "text": "reply with the single word ok"})
    say("STEP5B_PROMPT", tag)
time.sleep(35)

for tag, rec in list(first.items()):
    pid, got = wait_agent(rec["address"], rec["agent"], 60)
    say("STEP6_RESUMED", tag, "fg_pid=", pid, "derived=", json.dumps(got),
        "SAME_AS_A=", bool(got and got[1] == rec["id"]), "PID_CHANGED=", pid != rec["pid"])
    if got and got[1] == rec["id"]:
        rec["pid2"] = pid
    else:
        say("ABORT_PHASE_B", tag, "did not resume the named session")

rc, out, err = exe(STATE_A, "save")
say("STEP7_SAVE rc=%s" % rc)
say(out[:700])
say(err[:400])

best = None
for root, dirs, files in os.walk(STATE_A):
    if "cfg" in root:
        continue
    for n in files:
        if not n.endswith(".json"):
            continue
        path = os.path.join(root, n)
        try:
            d = json.load(open(path))
        except Exception:
            continue
        if not (isinstance(d, dict) and "panes" in d):
            continue
        stamp = d.get("created_ms") or os.path.getmtime(path)
        if best is None or stamp > best[0]:
            best = (stamp, d, path)
panes = [] if best is None else [{"pane_id": x.get("pane_id"), "command": x.get("command")}
                                 for x in best[1]["panes"]]
say("STEP7b_COMMANDS", json.dumps(panes)[:1600])
saved = {}
for tag, rec in first.items():
    hit = [p for p in panes if (p.get("command") or {}).get("session_id") == rec["id"]]
    cmd = hit[0]["command"] if hit else {}
    saved[tag] = bool(hit)
    say("STEP7c_EXACT", tag, "expected_id=", rec["id"], "saved_with_this_id=", len(hit),
        "kind=", cmd.get("kind"), "agent=", cmd.get("agent"),
        "executable=", cmd.get("executable"))

# POSITIVE restore: quit both agents, then let the plugin type the exact ids back.
for tag, rec in first.items():
    call("terminal.send", {"terminal": rec["address"], "text": "/quit"})
for tag, rec in first.items():
    ok, _root, fg = wait_idle(rec["address"], 40)
    say("STEP8_QUIT", tag, "fg_name=", fg.get("name"), "EXITED=", ok)
    if not ok:
        try:
            os.kill(rec.get("pid2") or rec["pid"], signal.SIGKILL)
            say("STEP8_KILL", tag)
        except OSError as e:
            say("STEP8_KILL", tag, "refused:", e)
        time.sleep(3)

rc, out, err = exe(STATE_A, "restore", "--dry-run")
say("STEP9_DRYRUN rc=%s" % rc)
say(out[:1200])
rc, out, err = exe(STATE_A, "restore")
say("STEP10_RESTORE rc=%s" % rc)
say(out[:1200])
say("STEP10_STDERR", err[:400])
time.sleep(20)

positive = []
for tag, rec in first.items():
    _root, fg = fg_of(rec["address"])
    argv = fg.get("argv") or []
    pid = fg.get("pid")
    after = derive(pid) if pid else None
    same = bool(after and after[1] == rec["id"])
    if same:
        positive.append(tag)
    say("STEP11_AFTER", tag, "fg_pid=", pid, "argv=", json.dumps(argv)[:400],
        "EXACT_ID_IN_ARGV=", rec["id"] in argv, "DERIVED_AFTER=", json.dumps(after),
        "SAME_SESSION=", same)
say("VERDICT_POSITIVE saved=", sorted(t for t, v in saved.items() if v),
    "restored=", sorted(positive), "expected=", sorted(first),
    "PASS=", len(positive) == len(first) == 2 and all(saved.values()))

# NEGATIVE: capture the exact ids for real while the resumed agents run, then hide
# the session records. A restore must refuse to type an id its own store cannot back.
rc, neg_out, neg_err = exe(STATE_B, "save")
neg_panes = []
best_neg = None
for root, dirs, files in os.walk(STATE_B):
    for n in files:
        if n != "latest.json":
            continue
        path = os.path.join(root, n)
        try:
            d = json.load(open(path))
        except Exception:
            continue
        if isinstance(d, dict) and "panes" in d:
            best_neg = path
            neg_panes = [{"pane_id": x.get("pane_id"), "command": x.get("command")}
                         for x in d["panes"]]
say("STEP13_SAVE_B rc=", rc, "path=", best_neg, "err=", neg_err[:200])
neg_saved = {tag: any((p.get("command") or {}).get("session_id") == rec["id"] for p in neg_panes)
             for tag, rec in first.items()}
say("STEP13b_SAVED_B", json.dumps(neg_saved), json.dumps(neg_panes)[:900])

for tag, rec in first.items():
    call("terminal.send", {"terminal": rec["address"], "text": "/quit"})
for tag, rec in first.items():
    ok, _root, fg = wait_idle(rec["address"], 40)
    say("STEP12_QUIT", tag, "EXITED=", ok)
    if not ok:
        try:
            os.kill(fg.get("pid"), signal.SIGKILL)
        except OSError:
            pass
        time.sleep(2)

hidden = []
for tag, rec in first.items():
    for path in store_entries(rec["id"]):
        dest = path + ".probe-hidden"
        os.rename(path, dest)
        hidden.append((path, dest))
    say("STEP14_STORE_MASKED", tag, "id=", rec["id"], "entries_now=",
        json.dumps(store_entries(rec["id"])))

rc, out, err = exe(STATE_B, "restore")
say("STEP15_NEG_RESTORE rc=", rc)
say("STEP15_STDERR", json.dumps(err)[:900])
say("STEP15_STDOUT", out[:900])
time.sleep(15)
refused = []
for tag, rec in first.items():
    _root, fg = fg_of(rec["address"])
    argv = fg.get("argv") or []
    typed_agent = any(str(a).endswith(("jcode", "kcode")) for a in argv)
    if not typed_agent:
        refused.append(tag)
    say("STEP16_NEG_AFTER", tag, "fg_name=", fg.get("name"), "argv=", json.dumps(argv)[:300],
        "AGENT_TYPED=", typed_agent)
warned = err.count("not resumed")
say("VERDICT_NEGATIVE refused=", sorted(refused), "warnings=", warned,
    "PASS=", len(refused) == 2 and warned >= 1)

for path, dest in hidden:
    os.rename(dest, path)
for tag, rec in first.items():
    say("STEP17_STORE_RESTORED", tag, "entries=", json.dumps(store_entries(rec["id"])))

for tag, rec in first.items():
    say("STEP18_KILL", tag, json.dumps(call("terminal.kill", {"terminal": rec["address"]}).get("result"))[:100])
conn.close()
open(os.path.join(ROOT, "nixos-hc-recovery3.log"), "w", encoding="utf-8").write("\n".join(LOG))
print("LOG_WRITTEN", os.path.join(ROOT, "nixos-hc-recovery3.log"))
