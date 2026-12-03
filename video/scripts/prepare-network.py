"""Data for clip 5, "Payment networks" (Study 4): from results/ and static/data, never typed.

    cd video && python3 scripts/prepare-network.py

Writes src/data/network.json:
  - the Elliptic graph's counts and the temporal split (results/elliptic.json);
  - one illicit transaction's two-hop neighbourhood from static/data/elliptic_egos.json, with the
    direction of each payment, and the
    persistence of its flag complex filtered by feature distance (ripser), with the edge at which
    each H0 class dies and each H1 class is born;
  - the change in average precision from adding the topology block, with block-bootstrap intervals;
  - the blocks on their own, the graph neural networks, the F1 by test step, and the cycle test.
"""

from __future__ import annotations

import json
from pathlib import Path

import networkx as nx
import numpy as np
import pandas as pd
from ripser import ripser
from scipy.sparse import coo_matrix

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "video" / "src" / "data" / "network.json"
EGO = 12673136  # an illicit transaction of step 41 whose neighbourhood holds two split-and-merge cycles


def load(p: str):
    return json.loads((ROOT / p).read_text())


res = load("results/elliptic.json")
egos = load("static/data/elliptic_egos.json")["egos"]
by_step = pd.read_csv(ROOT / "results" / "elliptic_by_step.csv")

# ---------------------------------------------------------------- 1. the neighbourhood
g = next(e for e in egos if e["tx"] == EGO)
n = len(g["hop"])
D = nx.DiGraph()
D.add_nodes_from(range(n))
for a, b, w, d in g["edges"]:
    if d & 1:
        D.add_edge(a, b, w=w)
    if d & 2:
        D.add_edge(b, a, w=w)
assert nx.is_directed_acyclic_graph(D), "Bitcoin payments only flow forward"
U = D.to_undirected()
assert U.number_of_edges() - n + 1 == g["cycle_rank"]
# laid out by Kamada-Kawai on the undirected graph (deterministic); arrows give each payment's direction
P = nx.kamada_kawai_layout(U)
xy = np.array([P[v] for v in range(n)])
xy = (xy - xy.min(0)) / (xy.max(0) - xy.min(0)).max()
xy = xy.round(4).tolist()

# persistence of the flag complex, edges weighted by feature distance (as in the paper)
r = [a for a, b, w, d in g["edges"]]
c = [b for a, b, w, d in g["edges"]]
w = [max(w, 1e-9) for a, b, w, d in g["edges"]]
dg = ripser(coo_matrix((w, (r, c)), shape=(n, n)), distance_matrix=True, maxdim=1)["dgms"]
# which edge kills each H0 class (Kruskal) and which edges open the cycles
parent = list(range(n))


def find(v):
    while parent[v] != v:
        parent[v] = parent[parent[v]]
        v = parent[v]
    return v


edges = sorted(range(len(g["edges"])), key=lambda k: g["edges"][k][2])
deaths, births = [], []
for k in edges:
    a, b, wk, _ = g["edges"][k]
    ra, rb = find(a), find(b)
    if ra != rb:
        parent[ra] = rb
        deaths.append(k)
    else:
        births.append(k)
h0 = sorted(float(d) for d in dg[0][:, 1] if np.isfinite(d))
assert np.allclose(h0, sorted(g["edges"][k][2] for k in deaths), atol=1e-3), "H0 deaths are the tree's edge lengths"
h1 = dg[1]
assert len(h1) == len(births) and np.all(np.isinf(h1[:, 1])), "no triangle fills these cycles"
cyc = []
for k in births:
    a, b, _, _ = g["edges"][k]
    # the cycle the edge closes, through the edges already present when it appears
    sub = nx.Graph([(x, y) for x, y, _, _ in (g["edges"][j] for j in edges[: edges.index(k)])])
    cyc.append(nx.shortest_path(sub, a, b))
ego = {
    "tx": g["tx"], "step": g["step"], "label": g["label"], "cls": g["cls"], "hop": g["hop"], "xy": xy,
    "edges": [[a, b, wk, d] for a, b, wk, d in g["edges"]],
    "order": edges, "deaths": deaths, "births": births, "cycles": cyc,
}

# ---------------------------------------------------------------- 2. results
S, BB = res["summary"], res["paired_block_bootstrap"]
ap = lambda m, f: S[m][f]["ap"]
delta = lambda key: {k: BB[key]["ap"][k] for k in ("mean", "lo", "hi")}
adds = [
    {"label": "local features + graph statistics", "rf": delta("rf: LF+graph+topo vs LF+graph"), "hgb": delta("hgb: LF+graph+topo vs LF+graph")},
    {"label": "all features + graph + neighbour means", "rf": delta("rf: AF+graph+agg+topo vs AF+graph+agg"), "hgb": delta("hgb: AF+graph+agg+topo vs AF+graph+agg")},
]
assert max(abs(r[m]["mean"]) for r in adds for m in ("rf", "hgb")) < 0.005, "the narration says: a few thousandths at most"
assert max(r[m]["hi"] for r in adds for m in ("rf", "hgb")) <= 0.0101, "the narration says: no gain above a hundredth"
blocks = [
    {"key": k, "label": lab, "rf": ap("rf", k), "hgb": ap("hgb", k)}
    for k, lab in (("graph", "Graph statistics"), ("topo", "Topology block"), ("topo_h0", "its H₀ summaries"), ("topo_h1", "its H₁ summaries"),
                   ("topo_cycle_rank", "its cycle ranks"), ("geo", "Edge lengths, no homology"))
]
geoVsTopo = {m: delta(f"{m}: geo vs topo") for m in ("rf", "hgb")}
assert geoVsTopo["rf"]["lo"] > 0 and geoVsTopo["hgb"]["lo"] > 0, "the narration says: edge lengths do better"
models = [
    {"label": "Random forest", "ap": ap("rf", "AF")},
    {"label": "Gradient boosting", "ap": ap("hgb", "AF")},
    {"label": "Graph convolutional network", "ap": S["graph"]["GCN"]["ap"], "seeds": res["gcn_ap_by_seed"]},
    {"label": "Simplified graph convolution", "ap": S["graph"]["SGC"]["ap"]},
]
steps = sorted(by_step.step.unique().tolist())
f1 = lambda m, f: by_step[(by_step.model == m) & (by_step.features == f)].sort_values("step").f1.round(4).tolist()
shutdown = {
    "steps": steps,
    "n": by_step[(by_step.model == "rf") & (by_step.features == "AF")].sort_values("step").n.tolist(),
    "illicit": by_step[(by_step.model == "rf") & (by_step.features == "AF")].sort_values("step").n_illicit.tolist(),
    "rfAF": f1("rf", "AF"),
    "rfTopo": f1("rf", "AF+graph+agg+topo"),
    "gcn": f1("graph", "GCN"),
    "apPost": {"AF": S["rf"]["AF+graph+agg"]["ap_post_shutdown"], "topo": S["rf"]["AF+graph+agg+topo"]["ap_post_shutdown"]},
    "f1Pre": S["rf"]["AF"]["f1_pre_shutdown"], "apPre": S["rf"]["AF"]["ap_pre_shutdown"],
    "postN": res["test_n_post_shutdown"], "postIllicit": res["test_illicit_post_shutdown"],
}
cv = res["cycle_test_variants"]
cycleTest = {k: {f: cv[k][f] for f in ("illicit_in_cyclic_obs", "illicit_in_cyclic_null_mean", "ratio_obs_to_null", "p_low", "share_labelled_in_cycle")} for k in cv}
cycleTest["rates"] = {"near": res["cycle_test"]["illicit_rate_cyclic"], "far": res["cycle_test"]["illicit_rate_acyclic"]}

out = {
    "graph": res["graph"],
    "counts": {"labelled": res["n_labelled"], "illicit": res["n_illicit"], "licit": res["n_labelled"] - res["n_illicit"],
               "test": res["n_test"], "testIllicit": res["n_test_illicit"], "train": res["n_train"],
               "base": res["n_test_illicit"] / res["n_test"]},
    "ego": ego,
    "adds": adds,
    "allAP": {"rf": ap("rf", "AF"), "hgb": ap("hgb", "AF")},
    "blocks": blocks,
    "geoVsTopo": geoVsTopo,
    "models": models,
    # illicit F1 on the same temporal split, as Weber et al. (2019) report them (quoted in sec_network.tex;
    # EvolveGCN is Pareja et al. 2020): published numbers, not ours
    "weber": [["random forest", 0.788], ["EvolveGCN", 0.720], ["Skip-GCN", 0.705], ["GCN", 0.628]],
    "shutdown": shutdown,
    "cycles": cycleTest,
}
OUT.write_text(json.dumps(out, separators=(",", ":")))
print(f"wrote {OUT.relative_to(ROOT)} ({OUT.stat().st_size / 1e3:.0f} kB); ego {EGO}: {n} transactions, {len(deaths)} H0 deaths, {len(births)} cycles")
