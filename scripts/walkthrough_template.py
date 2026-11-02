#!/usr/bin/env python3
"""HTML shell for the browser-qualification session walkthrough.

Kept apart from the builder so each file stays inside the size budget and
so the page's markup can be reviewed on its own. The builder substitutes
the __TOKEN__ placeholders; the template contains literal JS braces, so
token replacement is used rather than str.format.
"""

PAGE_CSS = r"""
  :root {
    --bg:#0e1116; --panel:#161b22; --panel2:#1c2430; --line:#2b3440;
    --ink:#e6edf3; --dim:#8b949e; --accent:#58a6ff;
    --pass:#2e7d32; --fail:#c62828; --unk:#546e7a; --warn:#e65100;
    --amber:#e8b04b; --violet:#d2a8ff;
  }
  * { box-sizing:border-box; }
  body { margin:0; background:var(--bg); color:var(--ink);
    font:14px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",Inter,sans-serif; }
  header { padding:26px 32px 18px; border-bottom:1px solid var(--line);
    background:linear-gradient(180deg,#111823,#0e1116); }
  h1 { margin:0 0 6px; font-size:23px; letter-spacing:-.3px; }
  .sub { color:var(--dim); font-size:13px; }
  .sub b { color:var(--accent); }
  .wrap { padding:22px 32px 70px; max-width:1560px; }
  h2 { font-size:15px; text-transform:uppercase; letter-spacing:1.4px;
    color:var(--dim); margin:38px 0 12px; padding-bottom:7px;
    border-bottom:1px solid var(--line); }
  h2:first-of-type { margin-top:8px; }
  .card { background:var(--panel); border:1px solid var(--line);
    border-radius:9px; padding:16px 18px; }
  .kpis { display:flex; gap:12px; flex-wrap:wrap; margin-bottom:8px; }
  .kpi { background:var(--panel); border:1px solid var(--line);
    border-radius:9px; padding:12px 14px; min-width:250px; }
  .kl { font-size:11px; text-transform:uppercase; letter-spacing:1px;
    color:var(--dim); margin-bottom:8px; }
  .chip { display:inline-block; padding:2px 8px; border-radius:11px;
    font-size:11px; font-weight:600; color:#fff; margin:0 4px 4px 0; }
  table { width:100%; border-collapse:collapse; background:var(--panel);
    border:1px solid var(--line); border-radius:9px; overflow:hidden; }
  th { background:var(--panel2); color:var(--dim); font-size:11px;
    text-transform:uppercase; letter-spacing:.9px; text-align:left;
    padding:9px 11px; border-bottom:1px solid var(--line); }
  td { padding:7px 11px; border-bottom:1px solid #222a35; vertical-align:top;
    font-size:13px; }
  tr:last-child td { border-bottom:none; }
  tr:hover td { background:#1b222c; }
  .rid { font-family:ui-monospace,SFMono-Regular,Menlo,monospace;
    font-weight:700; color:var(--accent); width:56px; }
  .rint { color:var(--ink); }
  .v { width:78px; text-align:center; font-weight:700; color:#fff;
    font-family:ui-monospace,SFMono-Regular,Menlo,monospace; }
  .st { display:inline-block; padding:2px 9px; border-radius:11px;
    font-size:11px; font-weight:700; color:#fff; }
  .hname { font-weight:600; }
  .hsub { color:var(--dim); font-weight:400; font-size:11.5px; }
  .hm { color:var(--dim); font-size:12px; max-width:290px; }
  .pert { font-family:ui-monospace,SFMono-Regular,Menlo,monospace; color:#7ee787;
    font-size:12px; white-space:nowrap; }
  .own { color:var(--violet); font-size:12px; white-space:nowrap; }
  .orc { color:var(--dim); font-size:12px; max-width:560px; }
  .neg { color:#ff8a80; }
  .matrix-wrap { background:var(--panel); border:1px solid var(--line);
    border-radius:9px; padding:16px; }
  .matrix-title { font-size:12px; color:var(--dim); margin-bottom:11px;
    text-transform:uppercase; letter-spacing:1px; }
  .mine-key { color:#ff5252; font-weight:700; }
  .prob-key { color:var(--amber); font-weight:700; }
  .mrow { display:flex; gap:9px; margin-bottom:9px; }
  .cell { flex:1; min-height:82px; background:var(--panel2);
    border:1px solid var(--line); border-radius:7px; padding:9px 11px; }
  .cell.empty { background:transparent; border-style:dashed; opacity:.3; }
  .cell.mine { background:#3a1414; border:2px solid #ff5252;
    box-shadow:0 0 0 3px rgba(255,82,82,.18), 0 0 22px rgba(255,82,82,.22); }
  .cell.mine .cl { color:#ff8a80; }
  .cl { font-weight:700; font-size:13px; margin-bottom:5px; }
  .ct { color:var(--dim); font-size:11px; font-family:ui-monospace,Menlo,monospace;
    line-height:1.35; word-break:break-word; }
  .cb { display:inline-block; margin-top:6px; font-size:10px; font-weight:700;
    color:#8b949e; border:1px solid var(--line); border-radius:9px;
    padding:1px 7px; }
  .cell.mine .cb { color:#ff8a80; border-color:#7a2b2b; }
  .legend { display:flex; gap:16px; flex-wrap:wrap; margin-top:12px;
    font-size:12px; color:var(--dim); }
  .lg { display:inline-flex; align-items:center; gap:6px; }
  .sw { width:13px; height:13px; border-radius:3px; display:inline-block; }
  .note { color:var(--dim); font-size:12.5px; margin-top:11px;
    padding:11px 14px; background:#12161d; border-left:3px solid var(--warn);
    border-radius:0 6px 6px 0; }
  .note b { color:#ffb74d; }
  code { font-family:ui-monospace,SFMono-Regular,Menlo,monospace; font-size:12px;
    background:#0b0e13; padding:1px 5px; border-radius:4px; color:#a5d6ff; }
  .foot { color:var(--dim); font-size:11.5px; margin-top:34px;
    padding-top:14px; border-top:1px solid var(--line); }
  .graph-wrap { background:var(--panel); border:1px solid var(--line);
    border-radius:9px; padding:14px 16px 16px; }
  .graph-head { display:flex; align-items:center; gap:14px; flex-wrap:wrap;
    margin-bottom:8px; }
  .gtitle { font-size:12px; text-transform:uppercase; letter-spacing:1px;
    color:var(--dim); font-weight:700; }
  .ghint { font-size:11.5px; color:#6b7684; }
  .gtools { margin-left:auto; display:flex; align-items:center; gap:9px; }
  .gtools button { background:var(--panel2); color:var(--ink);
    border:1px solid var(--line); border-radius:6px; padding:4px 11px;
    font-size:11.5px; cursor:pointer; }
  .gtools button:hover { border-color:var(--accent); color:var(--accent); }
  .gsz { font-size:11.5px; color:var(--dim); display:flex;
    align-items:center; gap:6px; }
  .gsz input { width:110px; accent-color:#58a6ff; }
  .gedgelegend { display:flex; gap:18px; flex-wrap:wrap; align-items:center;
    padding:7px 12px 9px; border-bottom:1px solid var(--line);
    font-size:11px; color:var(--dim); }
  .gl-item { display:inline-flex; align-items:center; gap:7px; }
  .gl-item b { color:var(--ink); font-weight:600; }
  .gl-item i { font-style:normal; color:var(--amber); }
  .gl-sw { width:34px; height:10px; flex:0 0 34px; }
  .limits { background:#2a1d10; border:1px solid #7a5c1e;
    border-left:4px solid var(--amber); border-radius:7px; padding:14px 20px 6px; }
  .limits .lead { margin:0 0 10px; font-size:12.5px; color:#d8c9a8; }
  .limits ol { margin:0 0 12px; padding-left:22px; }
  .limits li { margin:0 0 9px; font-size:12.5px; color:var(--ink);
    line-height:1.55; }
  .limits li b { color:#f0c674; }
  .limits code { background:#1a1409; border:1px solid #4a3a18;
    padding:1px 4px; border-radius:3px; font-size:11px; color:var(--amber); }
  #dag { display:block; background:#0b0e13; border:1px solid var(--line);
    border-radius:7px; }
  .gdetail { margin-top:11px; background:#0b0e13; border:1px solid var(--line);
    border-radius:7px; padding:11px 14px; min-height:64px; }
  .gdetail .ph { color:#6b7684; font-size:12px; }
  .dtitle { font-weight:700; font-size:13.5px; margin-bottom:5px; }
  .dstate { display:inline-block; padding:1px 9px; border-radius:10px;
    font-size:10px; font-weight:700; color:#fff; margin-bottom:7px; }
  .gdetail pre { margin:0; white-space:pre-wrap; word-break:break-word;
    font:12px/1.55 ui-monospace,SFMono-Regular,Menlo,monospace;
    color:var(--dim); }
  /* ---- session timeline ---- */
  .tl { background:var(--panel); border:1px solid var(--line);
    border-radius:9px; padding:4px 0 0; }
  .tl-day { padding:11px 18px 5px; font-size:11px; letter-spacing:1.2px;
    text-transform:uppercase; color:var(--accent); font-weight:700;
    border-top:1px solid var(--line); margin-top:8px; }
  .tl-day:first-of-type { border-top:none; margin-top:0; }
  .tl-row { display:grid; grid-template-columns:104px 22px 1fr; gap:0 8px;
    padding:6px 18px; align-items:start; }
  .tl-row:hover { background:#1b222c; }
  .tl-when { color:var(--dim); font-family:ui-monospace,SFMono-Regular,Menlo,monospace;
    font-size:11.5px; padding-top:2px; }
  .tl-rail { position:relative; height:100%; }
  .tl-dot { position:absolute; left:6px; top:4px; width:9px; height:9px;
    border-radius:50%; border:2px solid var(--line); background:var(--panel); }
  .tl-dot.commit { background:#316dca; border-color:#316dca; }
  .tl-dot.authority { background:var(--amber); border-color:var(--amber); }
  .tl-dot.trial { background:#2e7d32; border-color:#2e7d32; }
  .tl-dot.cleanup { background:#8e24aa; border-color:#8e24aa; }
  .tl-dot.correction { background:#c62828; border-color:#c62828; }
  .tl-dot.ingest { background:#546e7a; border-color:#546e7a; }
  .tl-body { padding-bottom:2px; }
  .tl-title { font-size:13px; font-weight:600; }
  .tl-detail { color:var(--dim); font-size:12px; margin-top:3px; line-height:1.5; }
  .tl-src { color:#6b7684; font-size:11px; margin-top:3px;
    font-family:ui-monospace,SFMono-Regular,Menlo,monospace; word-break:break-all; }
  .tl-tag { display:inline-block; font-size:9.5px; font-weight:700; letter-spacing:.6px;
    padding:1px 6px; border-radius:8px; margin-left:7px; vertical-align:1px; }
  .tl-tag.conf { background:#1c3a24; color:#7ee787; }
  .tl-tag.unc { background:#3a2f14; color:var(--amber); }
  .tl-tag.na { background:#2a2f36; color:var(--dim); }
  /* ---- to-scale pane map ---- */
  .scalewrap { background:var(--panel); border:1px solid var(--line);
    border-radius:9px; padding:16px; overflow-x:auto; }
  .scale { position:relative; background:#0b0e13; border:1px solid var(--line);
    border-radius:6px; }
  .sp { position:absolute; border:1px solid var(--line); background:#1c2430;
    border-radius:3px; padding:2px 4px; overflow:hidden; }
  .sp .spl { font-size:9px; font-weight:700; color:var(--ink);
    white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
  .sp .spg { font-size:7.5px; color:var(--dim);
    font-family:ui-monospace,SFMono-Regular,Menlo,monospace; }
  .sp.mine { border:2px solid #ff5252; background:#3a1414; }
  .sp.mine .spl { color:#ff8a80; }
  .sp.prob { border:2px dashed var(--amber); background:#2a2313; }
  .sp.prob .spl { color:var(--amber); }
  .mono { font-family:ui-monospace,SFMono-Regular,Menlo,monospace; }
  .yes { color:#7ee787; font-weight:700; }
  .no { color:#ff8a80; font-weight:700; }
  .unk { color:var(--unk); font-weight:700; }
  .small { font-size:11.5px; color:var(--dim); }
"""


HTML_TEMPLATE = """<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Browser / Computer-Use qualification &mdash; session walkthrough</title>
<style>__CSS__</style>
</head>
<body>
<header>
  <h1>Browser / Computer-Use qualification &mdash; session walkthrough</h1>
  <div class="sub">
    herdr workspace <b>__SPACE_ID__</b> &nbsp;&middot;&nbsp; this session's pane
    <b>__MY_PANE__</b> &nbsp;&middot;&nbsp; audit
    <code>KooshaPari/phenoreg-browser-audit</code>
    &nbsp;&middot;&nbsp; generated __NOW__
  </div>
</header>

<div class="wrap">

  <h2 id="limits">Read this first &mdash; what this page does <i>not</i> establish</h2>
  <div class="limits">
    <p class="lead">Every number below is read from a committed artifact, or is
    explicitly marked as unknown. This block lists what the underlying work did
    <b>not</b> prove, because the honest part of a qualification record is the
    boundary of its claims.</p>
    <ol>
      <li><b>Authorization compliance is UNCLEAR, not satisfied.</b> The first
      operator approval covered <i>one</i> trial. Four later dispatches ran
      under that same approval and produced no completed verified task; the
      grant was then re-issued for the same single trial. Grant consumption was
      a non-atomic read/write rather than a reserve-then-consume, and the
      heartbeat lock was not held across the dispatches. Whether every dispatch
      fell inside a valid grant <b>cannot be established from the record</b>. A
      consumed or expired task grant is not continuing runtime authority.</li>
      <li><b>"Exactly one browser across the run" is not established.</b> In all
      three repeats the <i>task action</i> reused the worker's own retained
      browser (<code>reused=true</code>, matching the target id in the worker's
      <code>runtime.json</code>, exactly one DevTools listening line in the
      worker's <code>chrome.log</code>). But the separate attach <i>probe</i>
      reported <code>launched=true</code>, <code>relaunched=true</code>,
      <code>reused=false</code> &mdash; it launched a browser of its own on
      every run. That probe browser is not the one that did the work, so the
      probe's lifecycle does <b>not</b> prove a second browser never existed
      elsewhere.</li>
      <li><b>One of the three repeats did not shut down gracefully.</b> Run
      <code>98dee188</code> has <code>browser-clean-shutdown.json =
      {"confirmed": false}</code>: the graceful <code>Browser.close</code> path
      did not complete in 10&nbsp;s and the worker fell back to a forced kill,
      recording that honestly. The other two are confirmed true. The end state
      was clean in all three &mdash; units inactive, cgroup empty, no chrome
      surviving with a trial profile &mdash; but that is an end-state
      observation, not a contiguous clean-shutdown trace.</li>
      <li><b>3/3 is a bounded result, not reliability.</b> Three strict-verified
      repeats of one deterministic replay task against one public endpoint, with
      an independent verifier reading the live site from outside the worker's
      cgroup, is the strongest result the record supports. It does not
      establish autonomous operation, general reliability, adapter
      qualification, or product acceptance. The verdict tree keeps those rows
      UNKNOWN for that reason.</li>
      <li><b>PERT here is planning judgment.</b> The dossier stamps every horizon
      <code>LOW_LIKELY_HIGH_PLANNING_JUDGMENT_NOT_P50_P90</code>. The
      &mu;/&sigma; shown are arithmetic on those judgments, not measured
      durations and not confidence bounds.</li>
      <li><b>No per-horizon verdict exists.</b> The dossier records no horizon
      state or gate field, so every horizon renders <code>UNKNOWN</code> rather
      than an invented DONE / ACTIVE / GATED. The stage spine in the graph
      comes from the dossier's own section-12 diagram; its pairing with the
      horizons is <b>positional only</b>, because no field joins a horizon to a
      stage.</li>
      <li><b>The pane attribution is PROBABLE, not confirmed.</b> The audit
      record attributes the qualification work to the
      <span class="prob-key">Browser Auto</span> pane
      (<code>__ATTRIBUTED_PANE__</code>). No artifact in the repository binds
      that pane id to a specific run, so the page marks it probable and does
      not treat it as established fact.</li>
    </ol>
  </div>

  <h2 id="prompts">Operator prompt timeline &mdash; what was actually asked, in order</h2>
  <p class="note" style="margin-top:0">
    The timeline below is the other half of the record. The session timeline
    further down says what the work <i>did</i>; this one says what the operator
    <i>asked for</i>, in the order it was asked. Both are needed to judge
    whether the work answered the request.
  </p>
  __PROMPTS__

  <h2>Session timeline &mdash; __TL_COUNT__ recorded events</h2>
  <div class="tl">__TIMELINE__</div>
  <div class="legend">
    <span class="lg"><span class="sw" style="background:#316dca"></span> repository commit</span>
    <span class="lg"><span class="sw" style="background:#e8b04b"></span> authority / grant</span>
    <span class="lg"><span class="sw" style="background:#2e7d32"></span> trial execution</span>
    <span class="lg"><span class="sw" style="background:#8e24aa"></span> cleanup observation</span>
    <span class="lg"><span class="sw" style="background:#c62828"></span> correction</span>
    <span class="lg"><span class="sw" style="background:#546e7a"></span> ingestion / boundary</span>
  </div>
  <div class="note">
    Timestamps are UTC and are taken from the artifacts themselves, not
    restated from memory. Commit rows come from <code>git log</code>; every
    other row names the file that records it. Rows marked
    <span class="tl-tag unc">UNCLEAR</span> are the ones the record does not
    settle.
  </div>

  <h2>Verification trials &mdash; every run, and what it did and did not prove</h2>
  <table>
    <thead><tr>
      <th style="width:130px">Trial</th>
      <th style="width:150px">Run</th><th style="width:50px">Rep</th>
      <th style="width:96px">Status</th><th style="width:72px">Strict</th>
      <th style="width:72px">UI</th><th style="width:80px">Wall</th>
      <th style="width:120px">RAM p95 / peak</th>
      <th style="width:96px">Controller cleanup</th>
      <th style="width:110px">Graceful browser shutdown</th>
      <th>Pinned target</th>
    </tr></thead>
    <tbody>__RUN_ROWS__</tbody>
  </table>
  <div class="note">
    <b>3/3 strict-verified and 3/3 UI-verified form successes, with one
    graceful shutdown unconfirmed.</b> Read the table literally: three
    successful runs, two confirmed graceful browser shutdowns and one forced
    kill, three distinct pinned targets, RAM qualified on all three. That is
    the whole claim. It is not a reliability percentage, and it does not
    generalise beyond this task, endpoint and harness build.
  </div>

  <h2>Authorization chain &mdash; what was approved, what was consumed</h2>
  <table>
    <thead><tr>
      <th style="width:160px">Item</th><th style="width:190px">When (UTC)</th>
      <th style="width:180px">Grant / nonce</th><th style="width:150px">Limit</th>
      <th style="width:190px">Status</th><th>What the record says</th>
    </tr></thead>
    <tbody>__GRANT_ROWS__</tbody>
  </table>
  <div class="note">
    <b>Compliance is UNCLEAR.</b> The two operator approvals are recorded
    verbatim in the allowance files. The gap between them is real: four
    dispatches ran between 04:55Z and 05:51Z under a single-trial approval,
    none of them produced a completed verified task, and the grant was then
    re-issued for that same trial. A grant marked
    <code>consumed_before_dispatch</code> records a non-atomic read/write, not
    a reserve-then-consume, and the heartbeat lock was not held across the
    dispatches. The record therefore does not support the claim that every
    action was covered by a live grant &mdash; it supports the narrower claim
    that a verified trial exists under a re-issued grant that traces back to
    a real operator approval.
  </div>

  <h2>Where I am &mdash; herdr workspace at its real geometry</h2>
  __MATRIX__
  <div class="legend">
    <span class="lg"><span class="sw" style="background:#3a1414;border:2px solid #ff5252"></span> this session's pane (__MY_PANE__)</span>
    <span class="lg"><span class="sw" style="background:#2a2313;border:2px dashed #e8b04b"></span> pane the audit record attributes the work to (probable)</span>
    <span class="lg"><span class="sw" style="background:#1c2430;border:1px solid #2b3440"></span> other pane</span>
  </div>

  <h2>Forward DAG &mdash; interactive node graph</h2>
  __GRAPH__
  <div class="note">
    <b>Drag any node</b> and its edges follow. <b>Click</b> a node for its
    evidence, oracles and citations. The spine is the forward DAG exactly as
    the dossier's own section-12 diagram states it &mdash; seven stages, six
    ordering edges, no invented associations. The dashed
    <span class="gl-item"><b>derived</b></span> edges are the recorded
    R&rarr;work-package crosswalk, which the dossier itself stamps
    <code>DERIVED_ASSESSMENT_MAPPING_NOT_ACCEPTED_DESIGN</code>; the dotted
    edges are group membership and assert no dependency at all. The cluster
    on the right is the live herdr workspace drawn to scale.
  </div>

  <h2>Forward DAG &mdash; stage spine and horizon pairing</h2>
  <table>
    <thead><tr>
      <th style="width:56px">Stage</th><th style="width:330px">Stage (verbatim)</th>
      <th style="width:120px">Horizon</th><th>Horizon outcome</th>
      <th style="width:230px">Elapsed critical path</th>
    </tr></thead>
    <tbody>__STAGE_ROWS__</tbody>
  </table>
  <div class="note">
    The stage text is parsed out of the dossier's section-12 diagram, so it
    cannot drift. The horizon pairing is <b>positional</b>: the dossier lists
    the seven horizons in the same order as the seven stages but records no
    field that joins them, so the pairing is not a dependency and not a
    schedule claim. The dossier also records no per-stage gate field, which
    is why no stage carries a DONE / ACTIVE / GATED verdict.
  </div>

  <h2>Verdict summary &mdash; __ROWS__ rows &times; 4 dimensions = __TOTAL_CELLS__ cells</h2>
  <div class="kpis">__SUMMARY__</div>
  <div class="legend">
    <span class="lg"><span class="sw" style="background:#2e7d32"></span> PASS</span>
    <span class="lg"><span class="sw" style="background:#c62828"></span> FAIL</span>
    <span class="lg"><span class="sw" style="background:#e65100"></span> BLOCKED</span>
    <span class="lg"><span class="sw" style="background:#546e7a"></span> UNKNOWN</span>
    <span class="lg"><span class="sw" style="background:#8e24aa"></span> NOT_RUN</span>
    <span class="lg"><span class="sw" style="background:#78909c"></span> NOT_APPLICABLE</span>
  </div>
  <div class="note">
    <b>Read the cells as counts, not percentages.</b> A cell is a verdict for
    one dimension of one goal, and every non-UNKNOWN cell cites a source
    file. Bounded witnesses never confer whole-product credit. __A1A2__
    The 16 mature goals remain UNKNOWN because each is a complete goal whose
    closure oracle needs more than a bounded witness.
  </div>

  <h2>Forward DAG &mdash; seven horizons, PERT three-point estimates</h2>
  <table>
    <thead><tr>
      <th style="width:88px">State</th><th style="width:330px">Horizon</th>
      <th>Engineering estimate / elapsed</th><th>Parallel work</th>
      <th>Risk &amp; blocking</th><th>PERT</th>
    </tr></thead>
    <tbody>__HORIZON_ROWS__</tbody>
  </table>
  <div class="note">
    <b>PERT</b> &mu; = (low + 4&middot;likely + high) / 6, &sigma; = (high&minus;low)/6.
    The three-point values are the dossier's own, not re-estimates.
    <b>Mature full intent is NOT_ESTIMABLE</b> and stays that way until
    owner, workflow/native/retrieval selection and an actual CVP exist to
    calibrate against; the 2&ndash;4 week floors on the broker, viewer and
    artifact lanes overlap and cannot be summed.
  </div>

  <h2>Owner tree &mdash; every goal, every dimension</h2>
  <table>
    <thead><tr><th style="width:56px">ID</th><th>Goal</th>__DIMS__</tr></thead>
    <tbody>__TREE_ROWS__</tbody>
  </table>
  <div class="note">
    Hover any cell for its note and citation. Glyphs:
    <code>#</code> PASS &middot; <code>F</code> FAIL &middot;
    <code>?</code> UNKNOWN &middot; <code>B</code> BLOCKED &middot;
    <code>-</code> NOT_RUN &middot; <code>N</code> NOT_APPLICABLE.
  </div>

  <h2>Work breakdown &mdash; __OBS__ open obligations</h2>
  <table>
    <thead><tr>
      <th style="width:56px">ID</th><th style="width:270px">Obligation</th>
      <th style="width:130px">PERT</th><th style="width:140px">Owner</th>
      <th>Closure oracle (positive / negative)</th>
    </tr></thead>
    <tbody>__OBL_ROWS__</tbody>
  </table>

  <h2>Programme WBS &mdash; __WBS_COUNT__ rows (from 20261030-e2e-dag-wbs-pert.md)</h2>
  <table>
    <thead><tr>
      <th style="width:56px">WBS</th><th style="width:360px">Task</th>
      <th style="width:90px">Class</th><th style="width:120px">Depends on</th>
      <th>Artifact produced</th>
    </tr></thead>
    <tbody>__WBS_ROWS__</tbody>
  </table>
  <div class="note">
    Source: <code>reports/state-forward-v1/recon/20261030-e2e-dag-wbs-pert.md</code>
    section 2. Every row is parsed from that committed plan; no estimate or
    dependency is restated here. <b>__WBS_NODE_COUNT__ nodes</b> appear in the
    plan&rsquo;s mermaid DAG (section 5); the table below lists all
    <b>__WBS_COUNT__ rows</b> including <b>__WBS_EPIC_COUNT__ epics</b>. Those
    three numbers are counted from the plan at build time, not typed here: a
    typed count is a claim the plan can silently contradict.
  </div>

  <h2>Programme PERT &mdash; three-point estimates (from the same plan)</h2>
  <table>
    <thead><tr>
      <th style="width:56px">WBS</th><th style="width:110px">Optimistic</th>
      <th style="width:110px">Most likely</th><th style="width:110px">Pessimistic</th>
      <th style="width:110px">E</th><th>Confidence</th>
    </tr></thead>
    <tbody>__PERT_ROWS__</tbody>
  </table>
  <div class="note">
    <b>PERT</b> &mu; = (low + 4&middot;likely + high) / 6, &sigma; = (high&minus;low)/6.
    Units are minutes/hours/days as the plan states them; the plan's own
    <code>E</code> column is shown verbatim. Mature full intent is
    <code>NOT_ESTIMABLE</code> and stays that way.
  </div>

  <div class="foot">
    Generated from the canonical audit records in
    <code>reports/state-forward-v1/</code>. The timeline, the trial table, the
    authorization chain and the pane geometry are read live at build time
    (<code>git log</code>, the trial evidence directories, the two allowance
    files, <code>herdr api snapshot</code>). This file is regenerated as the
    session advances.
  </div>
</div>
</body>
</html>
"""
