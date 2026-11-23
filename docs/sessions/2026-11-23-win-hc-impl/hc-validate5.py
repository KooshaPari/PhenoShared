import json, os, subprocess, time

PIPE = r"\\.\pipe\herdr-core-koosh-default.sock"
EXE = r"E:\koosh\cargo-target\release\herdr-revive.exe"
STATE = r"C:\Users\koosh\hcstate"
CFG = os.path.join(STATE, "cfg")
SOCK = os.path.join(STATE, "herdr-core-koosh-default.sock")
SPACE = "revivetest"
os.makedirs(CFG, exist_ok=True)
open(os.path.join(CFG, "config.toml"), "w").write("""auto_restore = false
auto_save = false
debounce_ms = 5000
settle_ms = 2500
timeout_ms = 10000
retention = 10
interval_seconds = 900
transport = "direct"
allowed_programs = ["python.exe"]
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
def call(method, params, timeout=30):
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

def exe(*args, timeout=180):
    cmd = [EXE, "--host", "core", "--state-dir", STATE, "--config-dir", CFG,
           "--socket", SOCK, "--json"] + list(args)
    p = subprocess.run(cmd, capture_output=True, text=True, timeout=timeout)
    return p.returncode, p.stdout.strip(), p.stderr.strip()

lst = call("terminal.list", {"labels": {"herdr.space": SPACE}}).get("result") or {}
terms = {t.get("name"): t for t in lst.get("terminals") or []}
a = terms["hcscratch-a"]["address"]; b = terms["hcscratch-b"]["address"]
say("STEP1_ADDRESSES", a, b)

g = call("terminal.get", {"terminal": a}).get("result") or {}
fg = g.get("foreground") or {}
if str(fg.get("name","")).lower().startswith("pwsh") or not fg.get("argv"):
    call("terminal.send", {"terminal": a, "text": 'python -c "import time; time.sleep(900)"'})
    time.sleep(4)
g = call("terminal.get", {"terminal": a}).get("result") or {}
say("STEP2_A_FOREGROUND", json.dumps(g.get("foreground")), "A_PID", g.get("pid"))

rc, out, err = exe("save", "--workspace", SPACE)
say("STEP3_SAVE rc=%s" % rc); say(out); say(err)

for root, dirs, files in os.walk(STATE):
    for n in files:
        if n.endswith(".json") and "cfg" not in root:
            p = os.path.join(root, n)
            try:
                d = json.load(open(p))
            except Exception:
                continue
            if isinstance(d, dict) and "panes" in d:
                say("STEP4_SNAPSHOT", p)
                say(json.dumps([{"pane_id": x.get("pane_id"), "terminal_id": x.get("terminal_id"),
                                 "tab_id": x.get("tab_id"), "workspace_id": x.get("workspace_id"),
                                 "command": x.get("command")} for x in d["panes"]]))

def count_in_a(tag):
    rd = call("terminal.read", {"terminal": a, "lines": 400}).get("result") or {}
    txt = (rd.get("text") or "")
    say(tag, "SLEEP900_COUNT", txt.count("time.sleep(900)"))
    return txt
count_in_a("STEP4b_A_BEFORE")
call("terminal.interrupt", {"terminal": a})
time.sleep(3)
say("STEP5_A_IDLE", json.dumps((call("terminal.get", {"terminal": a}).get("result") or {}).get("foreground"))[:160])

rc, out, err = exe("preview");      say("STEP6_PREVIEW rc=%s" % rc); say(out); say(err)
rc, out, err = exe("restore", "--dry-run"); say("STEP7_DRYRUN rc=%s" % rc); say(out); say(err)
rc, out, err = exe("restore");      say("STEP8_RESTORE rc=%s" % rc); say(out); say(err)
time.sleep(6)
rd = call("terminal.read", {"terminal": a, "lines": 40}).get("result") or {}
say("STEP9_A_READ_TAIL", (rd.get("text") or json.dumps(rd)).replace("\r","")[-600:])
full = count_in_a("STEP9b_A_AFTER")
say("STEP10_A_FOREGROUND_AFTER", json.dumps((call("terminal.get", {"terminal": a}).get("result") or {}).get("foreground"))[:260])
gb = call("terminal.get", {"terminal": b}).get("result") or {}
say("STEP11_B_UNTOUCHED_FG", json.dumps(gb.get("foreground"))[:120])
f.close()
open(r"C:\Users\koosh\hc-validate5.log", "w").write("\n".join(LOG))
