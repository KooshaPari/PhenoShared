#!/usr/bin/env python3
"""Parser + renderer for the programme WBS / DAG / PERT plan.

Source of truth: reports/state-forward-v1/recon/20261030-e2e-dag-wbs-pert.md
(the committed plan). Nothing here is invented: every WBS row, PERT estimate
and DAG edge is read from that file. The mermaid block in section 5 is the
single source of the 25 programme nodes and their edges.

Design rule: if the plan changes, the rendered walkthrough changes with it. No
hardcoded counts, ids or estimates.
"""
import html
import os
import pathlib
import re

import walkthrough_evidence as ev

REPO = ev.REPO
PLAN_REL = "reports/state-forward-v1/recon/20261030-e2e-dag-wbs-pert.md"
PLAN_PATH = REPO / PLAN_REL


def esc(s):
    return html.escape(str(s if s is not None else ""), quote=True)


def read_plan(path=None):
    p = pathlib.Path(path) if path else PLAN_PATH
    return p.read_text()


# ------------------------------------------------------------------ WBS table

def _strip_bold(s):
    return s.strip().strip("*").strip()


def parse_wbs(text):
    """Parse the WBS table in section 2.

    Returns a list of dicts: id, task, cls, depends, artifact.
    """
    out = []
    lines = text.splitlines()
    # locate section 2 table
    start = None
    for i, l in enumerate(lines):
        if l.strip().startswith("## 2. WBS"):
            start = i
            break
    if start is None:
        return out
    # find first table header
    i = start
    while i < len(lines) and not lines[i].strip().startswith("| WBS |"):
        i += 1
    if i >= len(lines):
        return out
    i += 2  # skip header + separator
    while i < len(lines):
        l = lines[i].strip()
        if not l.startswith("|"):
            break
        cells = [c.strip() for c in l.strip().strip("|").split("|")]
        if len(cells) < 4:
            i += 1
            continue
        wid = _strip_bold(cells[0])
        if not re.match(r"^\d+\.\d+(\.\d+)?$", wid):
            i += 1
            continue
        task = cells[1]
        # strip backticks
        task = task.replace("`", "")
        cls = cells[2] if len(cells) > 2 else ""
        depends = cells[3] if len(cells) > 3 else ""
        artifact = cells[4] if len(cells) > 4 else ""
        out.append({
            "id": wid,
            "task": task,
            "cls": cls,
            "depends": depends,
            "artifact": artifact,
        })
        i += 1
    return out


# ------------------------------------------------------------------ PERT table

_UNIT_TO_MIN = {"m": 1.0, "h": 60.0, "d": 60.0 * 8.0, "w": 60.0 * 8.0 * 5.0}


def _parse_duration(tok):
    """Parse '10 m' / '6 h' / '2 d' into minutes. Returns None if not parseable."""
    tok = tok.strip().strip("*").strip()
    m = re.match(r"^([\d.]+)\s*(m|h|d|w)$", tok)
    if not m:
        return None
    return float(m.group(1)) * _UNIT_TO_MIN[m.group(2)]


def parse_pert(text):
    """Parse the PERT table in section 4.

    Returns list of dicts: id, optimistic, likely, pessimistic (raw strings),
    o_min, m_min, p_min (minutes or None), expected (raw E string),
    confidence.
    """
    out = []
    lines = text.splitlines()
    start = None
    for i, l in enumerate(lines):
        if l.strip().startswith("## 4. PERT"):
            start = i
            break
    if start is None:
        return out
    i = start
    while i < len(lines) and not lines[i].strip().startswith("| WBS |"):
        i += 1
    if i >= len(lines):
        return out
    i += 2
    while i < len(lines):
        l = lines[i].strip()
        if not l.startswith("|"):
            break
        cells = [c.strip() for c in l.strip().strip("|").split("|")]
        if len(cells) < 6:
            i += 1
            continue
        wid = _strip_bold(cells[0].split()[0]) if cells[0].split() else ""
        # wid may be like "8.1" or "8.1 / 8.2 / 8.3"
        if not re.match(r"^\d+\.\d+", wid):
            i += 1
            continue
        out.append({
            "id": wid,
            "label": cells[0],
            "optimistic": cells[1],
            "likely": cells[2],
            "pessimistic": cells[3],
            "expected": cells[4].replace("**", "").strip(),
            "confidence": cells[5],
            "o_min": _parse_duration(cells[1]),
            "m_min": _parse_duration(cells[2]),
            "p_min": _parse_duration(cells[3]),
        })
        i += 1
    return out


# ------------------------------------------------------------------ mermaid

_LETTER_TO_PHASE = {c: i + 1 for i, c in enumerate("ABCDEFGH")}


def _mermaid_id_to_wbs(mid):
    """Map a mermaid node id like 'A11' to a WBS id like '1.1'."""
    if not mid or not mid[0].isalpha():
        return None
    letter = mid[0].upper()
    phase = _LETTER_TO_PHASE.get(letter)
    if phase is None:
        return None
    rest = mid[1:]
    if not rest.isdigit():
        return None
    # last digit is the leaf number within phase (plan uses single-digit leaves)
    leaf = int(rest[-1])
    return "%d.%d" % (phase, leaf)


def parse_mermaid(text):
    """Parse the mermaid block in section 5.

    Returns (nodes, edges, status):
      nodes: list of mermaid ids (e.g. 'A11')
      edges: list of (from_id, to_id) mermaid ids
      status: dict mermaid_id -> class name (done/hostfree/blocked/op)
    """
    nodes = []
    edges = []
    status = {}
    lines = text.splitlines()
    start = None
    for i, l in enumerate(lines):
        if l.strip().startswith("## 5. Visual graph"):
            start = i
            break
    if start is None:
        return nodes, edges, status
    # find code fence
    i = start
    while i < len(lines) and not lines[i].strip().startswith("```mermaid"):
        i += 1
    if i >= len(lines):
        return nodes, edges, status
    i += 1
    in_block = True
    while i < len(lines) and in_block:
        l = lines[i].rstrip()
        if l.strip().startswith("```"):
            in_block = False
            break
        s = l.strip()
        # node declaration: ID["..."] possibly with <br/>
        m = re.match(r"^([A-Za-z]\d+)\[", s)
        if m and m.group(1) not in nodes:
            nodes.append(m.group(1))
        # edge
        em = re.match(r"^([A-Za-z]\d+)\s*-->\s*([A-Za-z]\d+)", s)
        if em:
            edges.append((em.group(1), em.group(2)))
        # class assignment: class X,Y,... done
        cm = re.match(r"^class\s+(.+?)\s+(done|hostfree|blocked|op)\s*$", s)
        if cm:
            ids = [x.strip() for x in cm.group(1).split(",")]
            for nid in ids:
                status[nid] = cm.group(2)
        i += 1
    # also catch node ids appearing only in edges
    for a, b in edges:
        if a not in nodes:
            nodes.append(a)
        if b not in nodes:
            nodes.append(b)
    return nodes, edges, status


_STATUS_COLOR = {
    "done": "#2e7d32",
    "hostfree": "#1565c0",
    "blocked": "#c62828",
    "op": "#6a1b9a",
}


def wbs_nodes(text=None):
    """Build the 25 (or however many) programme WBS nodes.

    Each node: mermaid_id, wbs_id, task, cls, status, color, pert (dict or None).
    """
    t = text if text is not None else read_plan()
    wbs = {w["id"]: w for w in parse_wbs(t)}
    pert = {p["id"]: p for p in parse_pert(t)}
    mnodes, medges, status = parse_mermaid(t)
    out = []
    for mid in mnodes:
        wid = _mermaid_id_to_wbs(mid)
        w = wbs.get(wid) if wid else None
        p = pert.get(wid) if wid else None
        st = status.get(mid, "")
        out.append({
            "mermaid_id": mid,
            "wbs_id": wid or mid,
            "task": (w["task"] if w else ""),
            "cls": (w["cls"] if w else ""),
            "depends": (w["depends"] if w else ""),
            "status": st,
            "color": _STATUS_COLOR.get(st, "#546e7a"),
            "pert": p,
        })
    return out, medges, status


# ------------------------------------------------------------------ renderers

def render_wbs_table(text=None):
    t = text if text is not None else read_plan()
    rows = parse_wbs(t)
    out = []
    for w in rows:
        out.append(
            "<tr><td class=\"rid\">%s</td><td class=\"rint\">%s</td>"
            "<td class=\"own\">%s</td><td class=\"mono small\">%s</td>"
            "<td class=\"small\">%s</td></tr>"
            % (esc(w["id"]), esc(w["task"]), esc(w["cls"]),
               esc(w["depends"]), esc(w["artifact"])))
    return "".join(out)


def render_pert_table(text=None):
    t = text if text is not None else read_plan()
    rows = parse_pert(t)
    out = []
    for p in rows:
        out.append(
            "<tr><td class=\"rid\">%s</td><td class=\"mono small\">%s</td>"
            "<td class=\"mono small\">%s</td><td class=\"mono small\">%s</td>"
            "<td class=\"pert\">%s</td><td class=\"small\">%s</td></tr>"
            % (esc(p["id"]), esc(p["optimistic"]), esc(p["likely"]),
               esc(p["pessimistic"]), esc(p["expected"]), esc(p["confidence"])))
    return "".join(out)


def mermaid_source(text=None):
    t = text if text is not None else read_plan()
    lines = t.splitlines()
    start = None
    for i, l in enumerate(lines):
        if l.strip().startswith("## 5. Visual graph"):
            start = i
            break
    if start is None:
        return ""
    i = start
    while i < len(lines) and not lines[i].strip().startswith("```mermaid"):
        i += 1
    if i >= len(lines):
        return ""
    i += 1
    out = []
    while i < len(lines) and not lines[i].strip().startswith("```"):
        out.append(lines[i])
        i += 1
    return "\n".join(out)
