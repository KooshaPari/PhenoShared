"""Thread visualization components with interactive network graphs."""
from __future__ import annotations

import json
from typing import Any, Dict, Optional

import streamlit as st
import streamlit.components.v1 as components

from src.detection.heuristics import score_text
from src.ui.utils import _toxicity_color

try:
    import networkx as nx
except Exception:
    nx = None  # type: ignore[type]

try:
    from pyvis.network import Network
except Exception:
    Network = None  # type: ignore[type]


def _build_thread_graph(thread: Dict[str, Any]):
    """Build a directed graph from thread comments."""
    if nx is None:
        return None
    comments = thread.get("comments") or []
    if not comments:
        return None
    graph = nx.DiGraph()
    prev_id: Optional[str] = None
    id_counts: Dict[str, int] = {}
    for idx, raw_comment in enumerate(comments):
        base_id = raw_comment.get("id") or f"comment-{idx+1}"
        cid = base_id
        if cid in id_counts:
            id_counts[cid] += 1
            cid = f"{cid}-{id_counts[cid]}"
        else:
            id_counts[cid] = 0
        author = raw_comment.get("author") or "anon"
        text = raw_comment.get("text", "")
        toxicity = round(score_text(text), 3)
        graph.add_node(
            cid,
            author=author,
            text=text,
            created_at=raw_comment.get("created_at"),
            toxicity=toxicity,
        )

        parent_id = raw_comment.get("parent_id")
        if parent_id and graph.has_node(parent_id):
            graph.add_edge(parent_id, cid, relation="reply")
        elif prev_id and graph.has_node(prev_id):
            graph.add_edge(prev_id, cid, relation="sequence")
        prev_id = cid
    return graph


def _render_dark_network(graph: nx.Graph, *, height: int) -> Optional[str]:
    """Render a dark-themed interactive network visualization."""
    if graph.number_of_nodes() == 0:
        return None

    def _escape(val: Any) -> str:
        return str(val).replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")

    def _snippet(text: str, limit: int = 160) -> str:
        clean = text.replace("`", "").strip()
        return (clean[: limit - 1] + "…") if len(clean) > limit else clean

    net = Network(
        height=f"{height}px",
        width="100%",
        directed=True,
        notebook=False,
        bgcolor="#0b0c11",
        font_color="#ECF0F1",
    )
    net.force_atlas_2based()

    node_details: Dict[str, Dict[str, str]] = {}
    node_tooltips: Dict[str, str] = {}
    edge_details: Dict[str, Dict[str, str]] = {}
    edge_tooltips: Dict[str, str] = {}

    for node_id, data in graph.nodes(data=True):
        author = data.get("author") or "anon"
        text = str(data.get("text") or "")
        toxicity = float(data.get("toxicity") or 0.0)
        toxicity_clamped = max(0.0, min(1.0, toxicity))
        size = 16 + int(18 * toxicity_clamped)
        label = author[:24]
        tooltip_rows = [
            ("Author", author),
            ("Toxicity", f"{toxicity:.2f}"),
            ("Preview", _snippet(text, 200)),
        ]
        created = data.get("created_at")
        if created:
            tooltip_rows.insert(1, ("Created", str(created)))
        tooltip_html = (
            "<div class='graph-tooltip'>"
            f"<div class='tt-title'>{_escape(label)}</div>"
            "<ul>"
            + "".join(
                f"<li><span class='tt-key'>{_escape(k)}</span><span class='tt-val'>{_escape(v)}</span></li>"
                for k, v in tooltip_rows
                if v
            )
            + "</ul></div>"
        )
        node_tooltips[str(node_id)] = tooltip_html
        node_details[str(node_id)] = {
            "Author": author,
            "Toxicity": f"{toxicity:.3f}",
            "Created": str(created or ""),
            "Comment": text,
        }

        net.add_node(
            node_id,
            label=label,
            title=label,
            size=size,
            color={
                "background": _toxicity_color(toxicity),
                "border": "#8faaff",
                "highlight": {"background": "#4c6dff", "border": "#ffffff"},
                "hover": {"background": "#4c6dff", "border": "#ffffff"},
            },
            font={"color": "#ECF0F1", "size": 16},
        )

    for edge_idx, (src, dst, attr) in enumerate(graph.edges(data=True)):
        relation = attr.get("relation", "sequence")
        relation_label = "Reply" if relation == "reply" else "Sequence"
        edge_id = f"edge_{edge_idx}"
        edge_label = f"{src} → {dst}"
        edge_tooltips[edge_id] = (
            "<div class='graph-tooltip'>"
            f"<div class='tt-title'>{_escape(edge_label)}</div>"
            "<ul>"
            f"<li><span class='tt-key'>Type</span><span class='tt-val'>{_escape(relation_label)}</span></li>"
            "</ul></div>"
        )
        edge_details[edge_id] = {"Source": str(src), "Target": str(dst), "Relation": relation_label}
        net.add_edge(
            src,
            dst,
            id=edge_id,
            title=edge_label,
            color={"color": "#4dd0e1", "highlight": "#81ecec"},
            width=1.6,
            smooth={"type": "continuous", "roundness": 0.12 if relation == "reply" else 0.04},
        )

    options = {
        "nodes": {"shape": "dot", "borderWidth": 1},
        "edges": {
            "color": {"color": "#4dd0e1", "highlight": "#81ecec"},
            "arrows": {"to": {"enabled": True, "scaleFactor": 0.45}},
            "smooth": {"type": "continuous"},
        },
        "layout": {"improvedLayout": True},
        "physics": {
            "enabled": True,
            "stabilization": {"enabled": True, "iterations": 120, "fit": True},
            "barnesHut": {
                "gravitationalConstant": -2200,
                "centralGravity": 0.18,
                "springLength": 160,
                "springConstant": 0.045,
                "avoidOverlap": 0.25,
            },
        },
        "interaction": {
            "dragNodes": True,
            "dragView": True,
            "zoomView": True,
            "hover": True,
            "tooltipDelay": 120,
            "navigationButtons": True,
            "keyboard": {"enabled": True, "bindToWindow": False},
        },
    }
    net.set_options(json.dumps(options))
    html_str = net.generate_html(notebook=False)

    panel_css = """
    <style>
    .vis-tooltip { display: none !important; }
    #hover-card {
        position: fixed;
        display: none;
        pointer-events: none;
        z-index: 1000;
        background: rgba(15, 17, 25, 0.95);
        border: 1px solid #4dd0e1;
        border-radius: 10px;
        padding: 10px 14px;
        box-shadow: 0 12px 28px rgba(0, 0, 0, 0.35);
        max-width: 320px;
        font-family: 'Inter', 'Segoe UI', sans-serif;
        color: #ecf0f1;
        backdrop-filter: blur(6px);
    }
    .graph-tooltip { color: #e5e7eb; }
    .graph-tooltip .tt-title { font-size: 15px; font-weight: 600; margin-bottom: 6px; color: #a5b4fc; }
    .graph-tooltip ul { list-style: none; padding: 0; margin: 0; }
    .graph-tooltip li { display: flex; justify-content: space-between; gap: 12px; padding: 2px 0; border-top: 1px solid rgba(148, 163, 184, 0.18); }
    .graph-tooltip li:first-child { border-top: none; }
    .graph-tooltip .tt-key { color: #94a3b8; font-size: 13px; }
    .graph-tooltip .tt-val { color: #f8fafc; font-size: 13px; font-weight: 500; text-align: right; }
    .graph-tooltip em { color: #cbd5f5; font-style: normal; }
    #detail-panel {
        position: absolute;
        top: 16px;
        right: 16px;
        background: rgba(15, 17, 25, 0.96);
        color: #ecf0f1;
        border: 1px solid #3d5afe;
        border-radius: 12px;
        padding: 14px 16px;
        max-width: 360px;
        font-family: 'Inter', 'Segoe UI', sans-serif;
        font-size: 14px;
        box-shadow: 0 12px 32px rgba(0, 0, 0, 0.35);
        z-index: 999;
        display: none;
    }
    #detail-panel.hidden { display: none; }
    #detail-panel table { width: 100%; border-collapse: collapse; margin-top: 8px; }
    #detail-panel th { text-align: left; color: #8ab4f8; padding: 4px 0; }
    #detail-panel td { padding: 4px 0; color: #e5e7eb; }
    #detail-panel tr + tr td, #detail-panel tr + tr th { border-top: 1px solid rgba(255, 255, 255, 0.05); }
    #detail-panel .close-btn {
        cursor: pointer;
        color: #94a3b8;
        font-size: 18px;
        margin-left: auto;
        padding: 4px;
    }
    #detail-panel .close-btn:hover { color: #e2e8f0; }
    #detail-panel h4 { margin: 0; font-size: 15px; color: #a5b4fc; }
    #detail-panel .panel-header { display: flex; align-items: center; gap: 8px; }
    </style>
    """

    panel_script = """
    <script>
    const NODE_DETAILS = {node_details};
    const EDGE_DETAILS = {edge_details};
    const NODE_TOOLTIPS = {node_tooltips};
    const EDGE_TOOLTIPS = {edge_tooltips};
    (function () {
      function escapeHtml(value) {
        return String(value ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      }
      function ensurePanel() {
        let panel = document.getElementById('detail-panel');
        if (!panel) {
          panel = document.createElement('div');
          panel.id = 'detail-panel';
          panel.classList.add('hidden');
          panel.innerHTML = `
            <div class="panel-header">
              <h4 id="detail-title">Details</h4>
              <span id="detail-close" class="close-btn" title="Close">×</span>
            </div>
            <div id="detail-content"></div>`;
          document.body.appendChild(panel);
          const close = document.getElementById('detail-close');
          close.addEventListener('click', () => {
            panel.classList.add('hidden');
            const hover = document.getElementById('hover-card');
            if (hover) { hover.style.display = 'none'; }
            if (typeof network !== 'undefined') {
              network.unselectAll();
            }
          });
        }
        return panel;
      }
      function ensureHoverCard() {
        let card = document.getElementById('hover-card');
        if (!card) {
          card = document.createElement('div');
          card.id = 'hover-card';
          card.style.display = 'none';
          document.body.appendChild(card);
        }
        return card;
      }
      function renderRows(obj) {
        if (!obj) {
          return '<em>No data</em>';
        }
        const rows = Object.entries(obj).map(([key, value]) => {
          return `<tr><th>${escapeHtml(key)}</th><td>${escapeHtml(value)}</td></tr>`;
        }).join('');
        return `<table>${rows}</table>`;
      }
      function showDetails(kind, id) {
        const panel = ensurePanel();
        const title = document.getElementById('detail-title');
        const content = document.getElementById('detail-content');
        const data = kind === 'node' ? NODE_DETAILS[id] : EDGE_DETAILS[id];
        if (!panel || !title || !content || !data) {
          return;
        }
        title.textContent = kind === 'node' ? `Node: ${id}` : `Edge: ${id}`;
        content.innerHTML = renderRows(data);
        panel.classList.remove('hidden');
        panel.style.display = 'block';
      }
      function showHover(kind, id, pointer) {
        const card = ensureHoverCard();
        const html = kind === 'node' ? NODE_TOOLTIPS[id] : EDGE_TOOLTIPS[id];
        if (!card || !html) {
          if (card) { card.style.display = 'none'; }
          return;
        }
        const x = (pointer && typeof pointer.x === 'number') ? pointer.x : 0;
        const y = (pointer && typeof pointer.y === 'number') ? pointer.y : 0;
        card.innerHTML = html;
        card.style.left = `${x + 18}px`;
        card.style.top = `${y + 18}px`;
        card.style.display = 'block';
      }
      function hideHover() {
        const card = document.getElementById('hover-card');
        if (card) {
          card.style.display = 'none';
        }
      }
      function attachHandlers() {
        if (typeof network === 'undefined') {
          setTimeout(attachHandlers, 80);
          return;
        }
        const panel = ensurePanel();
        network.on('click', (params) => {
          if (params.nodes && params.nodes.length > 0) {
            showDetails('node', String(params.nodes[0]));
          } else if (params.edges && params.edges.length > 0) {
            showDetails('edge', String(params.edges[0]));
          } else {
            hideHover();
            panel.classList.add('hidden');
          }
        });
        network.on('doubleClick', (params) => {
          if (params.nodes && params.nodes.length > 0) {
            showDetails('node', String(params.nodes[0]));
          } else if (params.edges && params.edges.length > 0) {
            showDetails('edge', String(params.edges[0]));
          }
        });
        network.on('hoverNode', (params) => {
          const pointer = params?.event?.pointer?.DOM || { x: 0, y: 0 };
          const nodeId = params.node ?? (params.nodes && params.nodes[0]);
          if (nodeId !== undefined) {
            showHover('node', String(nodeId), pointer);
          }
        });
        network.on('blurNode', hideHover);
        network.on('hoverEdge', (params) => {
          const pointer = params?.event?.pointer?.DOM || { x: 0, y: 0 };
          const edgeId = params.edge ?? (params.edges && params.edges[0]);
          if (edgeId !== undefined) {
            showHover('edge', String(edgeId), pointer);
          }
        });
        network.on('blurEdge', hideHover);
      }
      attachHandlers();
    })();
    </script>
    """.replace("{node_details}", json.dumps(node_details, ensure_ascii=False)).replace("{edge_details}", json.dumps(edge_details, ensure_ascii=False)).replace("{node_tooltips}", json.dumps(node_tooltips, ensure_ascii=False)).replace("{edge_tooltips}", json.dumps(edge_tooltips, ensure_ascii=False))

    return html_str.replace("</body>", panel_css + panel_script + "</body>")


def render_thread_interaction_network(thread: Dict[str, Any], *, height: int = 420) -> None:
    """Render an interactive thread interaction network visualization."""
    if nx is None or Network is None:
        st.info("Install `networkx` and `pyvis` to view the interaction network.")
        return
    graph = _build_thread_graph(thread)
    if graph is None or graph.number_of_nodes() == 0:
        st.info("Thread payload did not include comment details to build a network.")
        return

    html_str = _render_dark_network(graph, height=height)
    if not html_str:
        st.info("Unable to render interaction network.")
        return
    components.html(html_str, height=height + 80)
