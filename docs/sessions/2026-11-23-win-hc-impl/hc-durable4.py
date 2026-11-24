"""Prove the refusal path with the store state constructed explicitly.

Probe 3 moved only `sessions/<id>.json` aside and restore still resumed, which
turned out to be right: the same store also holds `sessions/<id>.bak`, kcode's own
backup of that session, and the gate counts it because the harness would resume
from it. The store did still hold a record for the id, so the gate had nothing to
refuse.

So this probe empties the store of every entry for the id, not just the .json,
after the agent is dead and the pane is back at its shell, so nothing can rewrite
it. Then:

* restore --dry-run must already report the pane refused, naming the store,
* restore must leave the pane at its shell with nothing typed,
* putting the record back must make the same restore resume the session.

Every claim is a structured reply (terminal.get / revive --json).
"""
import json, os, subprocess, time, shutil

PIPE = r"\\.\pipe\herdr-core-koosh-default.sock"
EXE = r"E:\koosh\cargo-target\release\herdr-revive.exe"
STATE = r"C:\Users\koosh\hcdstate4"
CFG = os.path.join(STATE, "cfg")
SOCK = os.path.join(STATE, "herdr-core-koosh-default.sock")
SPACE = "durabletest4"
TAB = "t1"
WORK = r"C:\Users\koosh\durablework"
HOME = os.environ.get("USERPROFILE") or r"C:\Users\koosh"
PWSH = r"C:\Program Files\PowerShell\7\pwsh.exe"
os.makedirs(CFG, exist_ok=True)
os.makedirs(WORK, exist_ok=True)
open(os.path.join(CFG, "config.toml"), "w").write("""auto_restore = false
auto_save = false
debounce_ms = 5000
settle_ms = 2500
timeout_ms = 10000
retention = 10
interval_seconds = 900
transport = "direct"
allowed_programs = ["python.exe", "jcode.exe", "kcode.exe", "jcode", "kcode"]
match_program_basename = true
resume_agents = true
agent_extra_args = {}
agent_launchers = []
""")

LOG = []
def say(*parts):
    line = " ".join(str(p) for p in parts)
    LOG.append(line)
    print(line)

f = open(PIPE, "r+b", buffering=0)
rid = [0]
def call(method, params, timeout=60):
    rid[0] += 1
    my = rid[0]
    f.write(json.dumps({"jsonrpc":"2.0","id":my,"method":method,"params":params}).encode()+b"\n")
    buf=b""; end=time.time()+timeout
    while time.time()<end:
        c=f.read(65536)
        if not c:
            time.sleep(0.02); continue
        buf+=c
        while b"\n" in buf:
            line,buf=buf.split(b"\n",1)
            if not line.strip(): continue
            m=json.loads(line)
            if m.get("id")==my: return m
    return {"timeout": method}

def exe(*args, timeout=240):
    cmd = [EXE, "--host", "core", "--state-dir", STATE, "--config-dir", CFG,
           "--socket", SOCK, "--json"] + list(args)
    p = subprocess.run(cmd, capture_output=True, text=True, timeout=timeout,
                       stdin=subprocess.DEVNULL)
    return p.returncode, p.stdout.strip(), p.stderr.strip()

def saved_panes():
    best = None
    for root, dirs, files in os.walk(STATE):
        if "cfg" in root: continue
        for n in files:
            if not n.endswith(".json"): continue
            path = os.path.join(root, n)
            try: d = json.load(open(path))
            except Exception: continue
            if not (isinstance(d, dict) and "panes" in d): continue
            stamp = d.get("created_ms") or os.path.getmtime(path)
            if best is None or stamp > best[0]: best = (stamp, d)
    if best is None: return []
    return [{"pane_id": x.get("pane_id"), "command": x.get("command")}
            for x in best[1]["panes"]]

def client_id(agent_home, pid):
    path = os.path.join(HOME, agent_home, "client_sessions", str(pid))
    if not os.path.isfile(path): return None
    try: body = open(path, encoding="utf-8", errors="replace").read().strip()
    except OSError: return None
    return body or None

def derive(pid):
    hits = [(h, i) for h, i in (("jcode", client_id(".jcode", pid)),
                                ("kcode", client_id(".kcode", pid))) if i]
    return hits[0] if len(hits) == 1 else None

def which(name, extra):
    w = shutil.which(name)
    if w: return w
    for c in extra:
        if os.path.isfile(c): return c
    return None

KEXE = which("kcode.exe", [os.path.join(HOME, ".kcode", "builds", "current", "kcode.exe"),
                           os.path.join(HOME, "w6-install", "bin", "kcode.exe")])
say("STEP0_EXECUTABLE kcode=%r" % (KEXE,))

prior = (call("terminal.list", {"labels": {"herdr.space": SPACE}}).get("result") or {}).get("terminals") or []
for t in prior:
    say("STEP0b_KILL_PRIOR", t.get("address"), json.dumps(call("terminal.kill", {"terminal": t.get("address")}).get("result"))[:110])
if prior: time.sleep(2)

r = call("terminal.run", {"argv": [PWSH], "cwd": WORK, "keep": True,
                          "labels": {"herdr.space": SPACE, "herdr.tab": TAB}})
res = r.get("result") or {}
addr = res.get("address")
say("STEP1_SHELL address=", addr, "pid=", res.get("pid"), "err=", json.dumps(r.get("error"))[:200])
time.sleep(8)
call("terminal.send", {"terminal": addr, "text": "& '%s'" % KEXE})
time.sleep(20)
call("terminal.send", {"terminal": addr, "text": "reply with the single word ok"})
say("STEP2_PROMPT")
time.sleep(30)

g = call("terminal.get", {"terminal": addr}).get("result") or {}
fg = g.get("foreground") or {}
pid = fg.get("pid")
got = derive(pid) if pid else None
say("STEP3_FOREGROUND shell_pid=", g.get("pid"), "fg=", json.dumps(fg)[:260])
say("STEP4_DERIVE fg_pid=", pid, "derived=", json.dumps(got), "MATCHES=", bool(got and got[0] == "kcode"))
if not (got and got[0] == "kcode"):
    say("ABORT", "no kcode session derived")
    raise SystemExit(0)

sid = got[1]
record = os.path.join(HOME, ".kcode", "sessions", sid + ".json")
say("STEP4b_RECORD path=", record, "exists=", os.path.isfile(record))

rc, out, err = exe("save", "--workspace", SPACE)
say("STEP5_SAVE rc=%s" % rc); say(out[:600]); say(err[:400])
panes = saved_panes()
hit = [p for p in panes if (p.get("command") or {}).get("session_id") == sid]
cmd = hit[0]["command"] if hit else {}
say("STEP5c_EXACT expected_id=", sid, "saved_with_this_id=", len(hit),
    "kind=", cmd.get("kind"), "agent=", cmd.get("agent"),
    "executable=", cmd.get("executable"), "mode=", cmd.get("session_mode"))

# Kill first, so nothing is left that could rewrite the record, and wait for the
# pane to be back at its own shell before touching the store.
kill = call("machine.exec", {"argv": ["taskkill", "/PID", str(pid), "/T", "/F"], "timeout": 30})
say("STEP6_KILL", json.dumps(kill.get("result"))[:200], json.dumps(kill.get("error"))[:120])
g = {}
fg = {}
for _ in range(12):
    time.sleep(2)
    g = call("terminal.get", {"terminal": addr}).get("result") or {}
    fg = g.get("foreground") or {}
    if fg.get("pid") in (None, g.get("pid")):
        break
say("STEP6b_IDLE root_pid=", g.get("pid"), "fg_name=", fg.get("name"),
    "fg_pid=", fg.get("pid"), "IDLE_SHELL=", bool(fg.get("pid") in (None, g.get("pid"))))

store_dir = os.path.dirname(record)
held_dir = os.path.join(WORK, "held4")
os.makedirs(held_dir, exist_ok=True)
for stale in os.listdir(held_dir):
    os.remove(os.path.join(held_dir, stale))
entries = [n for n in os.listdir(store_dir)
           if os.path.splitext(n)[0] == sid]
say("STEP7_ENTRIES the store holds for this id:", json.dumps(entries))
for name in entries:
    os.replace(os.path.join(store_dir, name), os.path.join(held_dir, name))
time.sleep(3)
left = [n for n in os.listdir(store_dir) if os.path.splitext(n)[0] == sid]
say("STEP7_HELD held=", sorted(os.listdir(held_dir)), "left_in_store=", json.dumps(left),
    "store_empty_for_id=", not left)

rc, out, err = exe("restore", "--dry-run")
say("STEP8_DRYRUN rc=%s" % rc); say(out[:1200]); say(err[:300])
dry_refused, dry_sent = [], []
try:
    doc = json.loads(out) or {}
    dry_refused = doc.get("refused") or []
    dry_sent = doc.get("sent") or []
except Exception: pass
say("STEP8b_DRYRUN_RESULT refused=", json.dumps(dry_refused)[:400], "sent=", len(dry_sent))

rc, out, err = exe("restore")
say("STEP9_RESTORE rc=%s" % rc); say(out[:1200]); say(err[:400])
time.sleep(8)
refused, sent = [], []
try:
    doc = json.loads(out) or {}
    refused = doc.get("refused") or []
    sent = doc.get("sent") or []
except Exception: pass

g = call("terminal.get", {"terminal": addr}).get("result") or {}
fg = g.get("foreground") or {}
argv = fg.get("argv") or []
# The refusal names the snapshot's pane (``<space>:pt<tab>``), not the
# transport address (``t<tab>``): match on the session id so the check does not
# depend on which of the two an output happens to print.
why = [x for x in refused if sid in json.dumps(x)]
say("STEP10_REFUSED fg_name=", fg.get("name"), "fg_pid=", fg.get("pid"),
    "FG_IS_SHELL=", fg.get("pid") in (None, g.get("pid")),
    "EXACT_ID_IN_ARGV=", sid in argv,
    "SENT=", len(sent), "REFUSED=", len(why), "WHY=", json.dumps(why)[:600])
refused_ok = (bool(why) and not sent and sid not in argv
              and fg.get("pid") in (None, g.get("pid")))
named_store = bool(why) and ".kcode" in json.dumps(why) and sid in json.dumps(why)

# Direction two: with its record back, the same snapshot must resume the session.
for name in os.listdir(held_dir):
    os.replace(os.path.join(held_dir, name), os.path.join(store_dir, name))
say("STEP11_RECORD_BACK exists=", os.path.isfile(record),
    "entries=", json.dumps(sorted(n for n in os.listdir(store_dir)
                                  if os.path.splitext(n)[0] == sid)))
rc, out, err = exe("restore")
say("STEP12_RESTORE rc=%s" % rc); say(out[:1200]); say(err[:300])
time.sleep(14)
g = call("terminal.get", {"terminal": addr}).get("result") or {}
fg = g.get("foreground") or {}
pid2 = fg.get("pid")
after = derive(pid2) if pid2 else None
sent2, refused2 = [], []
try:
    doc = json.loads(out) or {}
    sent2 = doc.get("sent") or []
    refused2 = doc.get("refused") or []
except Exception: pass
say("STEP12b_AFTER fg_name=", fg.get("name"), "fg_pid=", pid2,
    "EXACT_ID_IN_ARGV=", sid in (fg.get("argv") or []),
    "DERIVED_AFTER=", json.dumps(after), "SAME_SESSION=", bool(after and after[1] == sid),
    "SENT=", len(sent2), "REFUSED=", json.dumps(refused2)[:300])
resumed_ok = bool(after and after[1] == sid) and bool(sent2)

say("VERDICT refused_without_record=", refused_ok, "refusal_names_store=", named_store,
    "dry_run_refused=", bool(dry_refused), "resumed_with_record=", resumed_ok,
    "session=", sid, "PASS=", bool(refused_ok and named_store and resumed_ok))

say("STEP13_KILL", json.dumps(call("terminal.kill", {"terminal": addr}).get("result"))[:110])
try: f.close()
except Exception: pass
open(r"C:\Users\koosh\hc-durable4.log", "w", encoding="utf-8").write("\n".join(LOG))
print("LOG_WRITTEN C:\\Users\\koosh\\hc-durable4.log")
