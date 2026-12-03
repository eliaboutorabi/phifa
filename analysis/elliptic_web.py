"""Compact JSON of example transaction neighbourhoods for the companion site (Study 4).

For 48 illicit and 48 licit test-period transactions (time steps 35-49) we export the two-hop ego
network (at most 120 nodes, breadth-first order), the class of every node (illicit, licit,
unknown), its hop distance from the centre, and every undirected edge with its direction and its
filtration value, the distance between the two transactions' standardised local features
(20 principal components), as in elliptic_features.py. Half of each group are chosen among
neighbourhoods that contain a cycle. The browser recomputes the flag-complex persistence.

Writes static/data/elliptic_egos.json.
"""
from __future__ import annotations

import json
from pathlib import Path

import numpy as np
from sklearn.decomposition import PCA
from sklearn.preprocessing import StandardScaler

from elliptic_features import ego, load

ROOT = Path(__file__).resolve().parents[1]
CAP = 120


def main() -> None:
    ids, X, y, A = load()
    ts = X[:, 0].astype(int)
    U = ((A + A.T) > 0).astype(np.float32).tocsr()
    Z = PCA(20, random_state=0).fit_transform(StandardScaler().fit_transform(X[:, 1:94]))
    F = np.load(ROOT / "data" / "elliptic_features.npz", allow_pickle=True)
    pos = {v: i for i, v in enumerate(ids)}
    names = list(F["topo_names"])
    beta2 = F["topo"][:, names.index("t_beta1_ego2")]
    n2 = F["graph"][:, list(F["graph_names"]).index("g_ego2_n")]
    rng = np.random.default_rng(0)
    chosen = []
    for cls in (1, 0):
        ok = (F["y"] == cls) & (F["ts"] >= 35) & (n2 >= 8) & (n2 <= CAP)
        for cyc in (True, False):
            cand = np.where(ok & ((beta2 > 0) == cyc))[0]
            chosen += list(rng.choice(cand, size=min(24, len(cand)), replace=False))
    egos = []
    for k in chosen:
        i = pos[F["ids"][k]]
        nodes = ego(U, i, 2, CAP)
        hop = {nodes[0]: 0}
        for v in nodes[1:]:
            nb = U.indices[U.indptr[v]:U.indptr[v + 1]]
            hop[v] = min([hop[w] + 1 for w in nb if w in hop] or [2])
        loc = {v: j for j, v in enumerate(nodes)}
        S = A[nodes][:, nodes].tocoo()
        edges = {}
        for a, b in zip(S.row, S.col):
            key = (min(a, b), max(a, b))
            d = edges.get(key, 0)
            edges[key] = d | (1 if a < b else 2)  # 1: low -> high index, 2: high -> low, 3: both
        out_edges = [[int(a), int(b), round(float(np.linalg.norm(Z[nodes[a]] - Z[nodes[b]])), 3), int(d)]
                     for (a, b), d in sorted(edges.items())]
        egos.append({"tx": int(ids[i]), "step": int(ts[i]), "label": int(y[i]),
                     "cls": [int(y[v]) for v in nodes], "hop": [int(hop[v]) for v in nodes],
                     "edges": out_edges, "cycle_rank": int(len(out_edges) - len(nodes) + 1)})
    egos.sort(key=lambda e: (-e["label"], -e["cycle_rank"], len(e["cls"])))
    out = ROOT / "static" / "data" / "elliptic_egos.json"
    out.write_text(json.dumps({"cap": CAP, "egos": egos}, separators=(",", ":")))
    print(len(egos), "egos,", out.stat().st_size // 1024, "KB")


if __name__ == "__main__":
    main()
