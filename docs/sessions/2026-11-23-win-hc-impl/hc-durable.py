"""Prove the durable-session gate on Herdr Core: same save, two outcomes.

Two isolated terminals, each with an agent started with NO resume argv. Both are
saved while running, so both snapshots record the exact session id and neither
session is durable yet (jcode and kcode write `sessions/<id>.json` when a
session exits, not while it runs). Then they diverge:

* `durable-j` quits through the harness's own `/quit`, which writes the record.
* `durable-k` is killed with `taskkill`, which writes nothing.

Restore must then resume exactly one of them and refuse the other with a reason
that names the store, instead of typing a resume the harness answers with "No
session found". Every claim is a structured reply (terminal.get / terminal.list /
revive --json), never a screen tail.
"""
import json, os, subprocess, time, shutil

PIPE = r"\\.\pipe\herdr-core-koosh-default.sock"
EXE = r"E:\koosh\cargo-target\release\herdr-revive.exe"
STATE = r"C:\Users\koosh\hcdstate"
CFG = os.path.join(STATE, "cfg")
SOCK = os.path.join(STATE, "herdr-core-koosh-default.sock")
SPACE = "durabletest1"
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

def store_roots(agent):
    h = r"C:\Users\koosh"
    if agent == "kcode":
        return [os.path.join(h, r".kcode"), os.path.join(h, r"AppData\Local\kcode"),
                os.path.join(h, r"AppData\Roaming\kcode"), os.path.join(h, r"w6-install"),
                os.path.join(h, r".jcode")]
    return [os.path.join(h, r".jcode")]

def store_file(agent, sid):
    for root in store_roots(agent):
        p = os.path.join(root, "sessions", sid + ".json")
        if os.path.exists(p):
            return p
    return None

JEXE = which("jcode.exe", [os.path.join(HOME, ".jcode", "builds", "current", "jcode.exe"),
                           os.path.join(HOME, "AppData", "Local", "jcode", "bin", "jcode.exe")])
KEXE = which("kcode.exe", [os.path.join(HOME, ".kcode", "builds", "current", "kcode.exe"),
                           os.path.join(HOME, "w6-install", "bin", "kcode.exe")])
say("STEP0_EXECUTABLES jcode=%r kcode=%r" % (JEXE, KEXE))

prior = (call("terminal.list", {"labels": {"herdr.space": SPACE}}).get("result") or {}).get("terminals") or []
for t in prior:
    say("STEP0b_KILL_PRIOR", t.get("address"), json.dumps(call("terminal.kill", {"terminal": t.get("address")}).get("result"))[:110])
if prior: time.sleep(2)

created = {}
for tag in ("durable-j", "durable-k"):
    r = call("terminal.run", {"argv": [PWSH], "cwd": WORK, "keep": True,
                              "labels": {"herdr.space": SPACE, "herdr.tab": TAB}})
    res = r.get("result") or {}
    say("STEP1_SHELL", tag, "address=", res.get("address"), "pid=", res.get("pid"),
        "err=", json.dumps(r.get("error"))[:200])
    created[tag] = res.get("address")
time.sleep(8)

for tag, prog in (("durable-j", JEXE), ("durable-k", KEXE)):
    addr = created.get(tag)
    if not addr:
        say("STEP2_NO_TERMINAL", tag); continue
    say("STEP2_TYPE", tag, "cmd=", prog)
    # pwsh reads a bare quoted path as a string; only the call operator runs it.
    w = call("terminal.send", {"terminal": addr, "text": "& '%s'" % prog})
    say("STEP2b_REPLY", tag, json.dumps(w.get("result"))[:200], json.dumps(w.get("error"))[:200])
time.sleep(20)

# A completed turn is what makes both harnesses persist on exit.
for tag, addr in created.items():
    if not addr: continue
    call("terminal.send", {"terminal": addr, "text": "reply with the single word ok"})
    say("STEP2c_PROMPT", tag)
time.sleep(30)

ids = {}
for tag, agent in (("durable-j", "jcode"), ("durable-k", "kcode")):
    addr = created.get(tag)
    if not addr: continue
    g = call("terminal.get", {"terminal": addr}).get("result") or {}
    fg = g.get("foreground") or {}
    pid = fg.get("pid")
    got = derive(pid) if pid else None
    say("STEP3_FOREGROUND", tag, "shell_pid=", g.get("pid"), "fg=", json.dumps(fg)[:260])
    say("STEP4_DERIVE", tag, "fg_pid=", pid, "derived=", json.dumps(got),
        "MATCHES=", bool(got and got[0] == agent),
        "RESUME_IN_ARGV=", any("resume" in str(a).lower() for a in (fg.get("argv") or [])))
    if got and got[0] == agent:
        ids[tag] = {"address": addr, "pid": pid, "owner": got[0], "id": got[1]}
    else:
        say("STEP4_RETRY", tag, "sending again")
        call("terminal.send", {"terminal": addr, "text": "& '%s'" % (JEXE if agent == "jcode" else KEXE)})
        time.sleep(14)
        g = call("terminal.get", {"terminal": addr}).get("result") or {}
        fg = g.get("foreground") or {}
        pid = fg.get("pid")
        got = derive(pid) if pid else None
        say("STEP4b_DERIVE", tag, "fg_pid=", pid, "fg_name=", fg.get("name"),
            "derived=", json.dumps(got), "MATCHES=", bool(got and got[0] == agent))
        if got and got[0] == agent:
            ids[tag] = {"address": addr, "pid": pid, "owner": got[0], "id": got[1]}
say("STEP4b_IDS", json.dumps(ids)[:900])
if len(ids) != 2:
    say("ABORT", "both agents must be running before save, got", json.dumps(ids))
    raise SystemExit(0)

rc, out, err = exe("save", "--workspace", SPACE)
say("STEP5_SAVE rc=%s" % rc); say(out[:800]); say(err[:600])

panes = saved_panes()
for tag, rec in ids.items():
    hit = [p for p in panes if (p.get("command") or {}).get("session_id") == rec["id"]]
    cmd = hit[0]["command"] if hit else {}
    say("STEP5c_EXACT", tag, "expected_id=", rec["id"], "saved_with_this_id=", len(hit),
        "kind=", cmd.get("kind"), "agent=", cmd.get("agent"),
        "executable=", cmd.get("executable"), "mode=", cmd.get("session_mode"))
    say("STEP5d_NOT_YET_DURABLE", tag, "record=", store_file(rec["owner"], rec["id"]))

# The divergence: one graceful exit that writes the record, one kill that does
# not. jcode ignores ctrl+c, so `/quit` is the harness's own way out.
j = ids.get("durable-j")
if j:
    call("terminal.send", {"terminal": j["address"], "text": "/quit"})
    for _ in range(15):
        time.sleep(2)
        g = call("terminal.get", {"terminal": j["address"]}).get("result") or {}
        if (g.get("foreground") or {}).get("pid") in (None, g.get("pid")):
            break
    g = call("terminal.get", {"terminal": j["address"]}).get("result") or {}
    fg = g.get("foreground") or {}
    say("STEP6_QUIT durable-j", "fg_name=", fg.get("name"), "fg_pid=", fg.get("pid"),
        "EXITED=", bool(fg.get("pid") in (None, g.get("pid"))))
    if fg.get("pid") not in (None, g.get("pid")):
        k = call("machine.exec", {"argv": ["taskkill", "/PID", str(j["pid"]), "/T", "/F"], "timeout": 30})
        say("STEP6_KILL_FALLBACK durable-j", json.dumps(k.get("result"))[:200])

k = ids.get("durable-k")
if k:
    kill = call("machine.exec", {"argv": ["taskkill", "/PID", str(k["pid"]), "/T", "/F"], "timeout": 30})
    say("STEP6_KILL durable-k", json.dumps(kill.get("result"))[:240],
        json.dumps(kill.get("error"))[:160])

for tag, rec in ids.items():
    p = store_file(rec["owner"], rec["id"])
    say("STEP6b_STORE", tag, "persisted=", bool(p), "path=", p)

for tag, rec in ids.items():
    g = {}
    fg = {}
    for _ in range(12):
        g = call("terminal.get", {"terminal": rec["address"]}).get("result") or {}
        fg = g.get("foreground") or {}
        if fg.get("pid") in (None, g.get("pid")):
            break
        time.sleep(2)
    say("STEP7_IDLE", tag, "root_pid=", g.get("pid"), "fg_name=", fg.get("name"),
        "fg_pid=", fg.get("pid"), "IDLE_SHELL=", bool(fg.get("pid") in (None, g.get("pid"))))

rc, out, err = exe("restore", "--dry-run")
say("STEP8_DRYRUN rc=%s" % rc); say(out[:1800]); say(err[:300])
rc, out, err = exe("restore")
say("STEP9_RESTORE rc=%s" % rc); say(out[:2400]); say(err[:400])
time.sleep(14)

sent, refused = [], []
try:
    doc = json.loads(out)
    sent = doc.get("sent") or []
    refused = doc.get("refused") or []
except Exception as e:
    say("STEP9b_UNPARSED", repr(e))

for tag, rec in ids.items():
    g = call("terminal.get", {"terminal": rec["address"]}).get("result") or {}
    fg = g.get("foreground") or {}
    argv = fg.get("argv") or []
    pid = fg.get("pid")
    after = derive(pid) if pid else None
    why = [r for r in refused if r.get("pane_id") == rec["address"]]
    was_sent = [s for s in sent if s.get("pane_id") == rec["address"]]
    say("STEP10_AFTER", tag, "address=", rec["address"], "fg_name=", fg.get("name"),
        "fg_pid=", pid, "PID_CHANGED=", pid != rec["pid"],
        "EXACT_ID_IN_ARGV=", rec["id"] in argv,
        "DERIVED_AFTER=", json.dumps(after),
        "SAME_SESSION=", bool(after and after[1] == rec["id"]),
        "SENT=", bool(was_sent), "REFUSED=", bool(why),
        "WHY=", json.dumps(why)[:400])

durable_id = ids.get("durable-j", {}).get("id")
killed_id = ids.get("durable-k", {}).get("id")
j_ok = any(l.startswith("STEP10_AFTER durable-j") and "SAME_SESSION= True" in l for l in LOG)
k_ok = any(l.startswith("STEP10_AFTER durable-k")
           and "REFUSED= True" in l and "SENT= False" in l
           and "SAME_SESSION= False" in l and "EXACT_ID_IN_ARGV= False" in l for l in LOG)
k_reason = any(l.startswith("STEP10_AFTER durable-k") and "no record in" in l for l in LOG)
say("VERDICT durable_resumed=", j_ok, "killed_refused=", k_ok,
    "refusal_names_store=", k_reason,
    "durable_id=", durable_id, "killed_id=", killed_id,
    "PASS=", bool(j_ok and k_ok and k_reason))

for tag, rec in ids.items():
    say("STEP11_KILL", tag, json.dumps(call("terminal.kill", {"terminal": rec["address"]}).get("result"))[:110])

try: f.close()
except Exception: pass
open(r"C:\Users\koosh\hc-durable1.log", "w", encoding="utf-8").write("\n".join(LOG))
print("LOG_WRITTEN C:\\Users\\koosh\\hc-durable1.log")
