"""Study 4, features: the topology of Bitcoin transaction neighbourhoods (Elliptic data).

The Elliptic data (Weber et al. 2019) is a graph of 203,769 Bitcoin transactions (nodes) and
234,355 payment flows (directed edges) in 49 time steps, each step one connected component. Every
node has 166 features: the time step, 93 local features and 72 features that Elliptic aggregated
over the one-hop neighbourhood. 4,545 nodes are labelled illicit, 42,019 licit, the rest unknown.

For every labelled node we compute four blocks (unsupervised; no labels are used):
  graph  ordinary neighbourhood statistics: in/out degree, size and edge count of the one- and
         two-hop ego networks, their density, the number of triangles at the node and its local
         clustering coefficient;
  topo   topology of the two-hop ego network: cycle ranks (first Betti numbers) of the one- and
         two-hop ego graphs, and the persistent homology of the flag complex of the two-hop ego
         graph filtered by the feature distance between linked transactions (H0 total and maximal
         persistence, mean H0 death, number of H1 classes, number of essential H1 classes, H1 total
         persistence, and the median birth of the H1 classes);
  cloud  the Study 2/3 construction: persistent homology of the transaction and its 20 nearest
         neighbours in feature space (same time step), raw and scale-free;
  geo    the same feature distances without homology (control for the topo block): mean, median,
         maximum, minimum, sum and SD of the edge lengths of the capped two-hop ego graph, and the
         mean and maximum distance from the transaction to its direct neighbours;
  agg    our own neighbour aggregation: means of the 93 local features over in-neighbours,
         out-neighbours and the two-hop neighbourhood (a GraphSAGE-style propagation).

The feature space for all distances is the 20 leading principal components of the standardised local
features, with the scaler and the components fitted on the training steps (1-34) only. Two indicators
for the descriptive cycle test are also stored: whether the two-hop neighbourhood contains a cycle
(near) and whether the transaction itself lies on a cycle of it (on).

Writes data/elliptic_features.npz (git-ignored).
"""
from __future__ import annotations

from collections import deque
from pathlib import Path

import numpy as np
import pandas as pd
import scipy.sparse as sp
from joblib import Parallel, delayed
from ripser import ripser
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree
from scipy.spatial.distance import pdist
from sklearn.decomposition import PCA
from sklearn.preprocessing import StandardScaler

import tda

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "data" / "raw" / "elliptic"
OUT = ROOT / "data" / "elliptic_features.npz"
CAP = 400  # largest two-hop ego network used for persistence (nodes taken in BFS order)


def load():
    F = pd.read_csv(RAW / "elliptic_txs_features.csv", header=None)
    cls = pd.read_csv(RAW / "elliptic_txs_classes.csv").set_index("txId")["class"]
    E = pd.read_csv(RAW / "elliptic_txs_edgelist.csv")
    ids = F[0].values
    idx = pd.Series(np.arange(len(ids)), index=ids)
    s, d = idx[E.txId1].values, idx[E.txId2].values
    n = len(ids)
    A = sp.csr_matrix((np.ones(len(s), np.float32), (s, d)), shape=(n, n))
    y = cls.loc[ids].map({"1": 1, "2": 0, "unknown": -1}).values.astype(int)
    X = F.iloc[:, 1:].values.astype(np.float64)  # column 0 of X is the time step
    return ids, X, y, A


def feature_space(LF: np.ndarray, ts: np.ndarray, train_max: int = 34) -> np.ndarray:
    """Standardise and project onto 20 principal components fitted on time steps <= train_max."""
    fit = ts <= train_max
    sc = StandardScaler().fit(LF[fit])
    return PCA(20, random_state=0).fit(sc.transform(LF[fit])).transform(sc.transform(LF))


def ego(U: sp.csr_matrix, i: int, hops: int, cap: int | None = None) -> np.ndarray:
    seen = {i: 0}
    q = deque([i])
    order = [i]
    while q:
        v = q.popleft()
        if seen[v] == hops:
            continue
        for w in U.indices[U.indptr[v]:U.indptr[v + 1]]:
            if w not in seen:
                seen[w] = seen[v] + 1
                order.append(w)
                q.append(w)
                if cap and len(order) >= cap:
                    return np.array(order)
    return np.array(order)


def node_features(i: int, U, Z, tri, deg_in, deg_out):
    e1 = ego(U, i, 1)
    e2 = ego(U, i, 2)
    S1 = U[e1][:, e1]
    S2 = U[e2][:, e2]
    E1, E2 = S1.nnz // 2, S2.nnz // 2
    V1, V2 = len(e1), len(e2)
    d = deg_in[i] + deg_out[i]
    g = {"g_in": deg_in[i], "g_out": deg_out[i], "g_ego1_n": V1, "g_ego1_e": E1, "g_ego2_n": V2, "g_ego2_e": E2,
         "g_ego2_density": 2 * E2 / (V2 * (V2 - 1)) if V2 > 1 else 0.0, "g_triangles": tri[i],
         "g_clustering": 2 * tri[i] / (d * (d - 1)) if d > 1 else 0.0}
    t = {"t_beta1_ego1": E1 - V1 + 1, "t_beta1_ego2": E2 - V2 + 1}
    # flag complex of the (capped) two-hop ego graph, edges filtered by feature distance
    ec = ego(U, i, 2, CAP)
    S = sp.triu(U[ec][:, ec], k=1).tocoo()
    w = np.linalg.norm(Z[ec[S.row]] - Z[ec[S.col]], axis=1) + 1e-9
    m = len(ec)
    D = sp.coo_matrix((w, (S.row, S.col)), shape=(m, m)).tocsr()
    dg = ripser(D, distance_matrix=True, maxdim=1)["dgms"]
    h0 = dg[0][np.isfinite(dg[0][:, 1]), 1]
    h1 = dg[1]
    fin = np.isfinite(h1[:, 1]) if len(h1) else np.array([], bool)
    # the same filtration values without homology: edge-length statistics of the capped ego graph and the
    # distances from the transaction to its direct neighbours (a geometric control for the topo block)
    nb = U.indices[U.indptr[i]:U.indptr[i + 1]]
    dc = np.linalg.norm(Z[nb] - Z[i], axis=1) if len(nb) else np.zeros(1)
    ww = w - 1e-9
    geo = {"e_w_mean": ww.mean() if len(ww) else 0.0, "e_w_median": float(np.median(ww)) if len(ww) else 0.0,
           "e_w_max": ww.max() if len(ww) else 0.0, "e_w_min": ww.min() if len(ww) else 0.0,
           "e_w_sum": ww.sum(), "e_w_std": ww.std() if len(ww) else 0.0, "e_dc_mean": dc.mean(), "e_dc_max": dc.max()}
    # does the two-hop neighbourhood contain a cycle ("near"), and does the transaction itself lie on a cycle
    # of its two-hop ego graph ("on": two of its neighbours are joined by a path that avoids it)?
    rest = e2[1:]
    nbpos = np.isin(rest, nb)
    on = False
    if nbpos.sum() > 1:
        _, comp = connected_components(U[rest][:, rest], directed=False)
        on = bool(len(np.unique(comp[nbpos])) < nbpos.sum())
    cyc = {"x_near_cycle": float(E2 - V2 + 1 > 0), "x_on_cycle": float(on)}
    t.update({"t_h0_total": h0.sum(), "t_h0_max": h0.max() if len(h0) else 0.0,
              "t_h0_mean": h0.mean() if len(h0) else 0.0,
              "t_h1_count": float(len(h1)), "t_h1_essential": float((~fin).sum()),
              "t_h1_total_finite": float((h1[fin, 1] - h1[fin, 0]).sum()) if fin.any() else 0.0,
              "t_h1_birth_median": float(np.median(h1[:, 0])) if len(h1) else 0.0})
    return g, t, geo, cyc


def cloud_features(i: int, Zt: np.ndarray, members: np.ndarray, tree: cKDTree, k: int = 20):
    _, nn = tree.query(Zt[i], k=min(k + 1, len(members)))
    cloud = Zt[np.atleast_1d(nn)]
    s = tda.summary(cloud)
    mpd = pdist(cloud).mean() if len(cloud) > 2 else 1.0
    sn = tda.summary(cloud / (mpd or 1.0))
    return {"c_h0_total": s["h0_total"], "c_h0_max": s["h0_max"], "c_h1_total": s["h1_total"],
            "c_h1_max": s["h1_max"], "c_h1_L2": s["h1_L2"], "c_h1_count": s["h1_count"],
            "c_h1_entropy": s["h1_entropy"], "cn_h0_total": sn["h0_total"], "cn_h1_total": sn["h1_total"],
            "cn_h1_max": sn["h1_max"], "cn_h1_entropy": sn["h1_entropy"]}


def chunk(rows, U, Z, tri, deg_in, deg_out):
    out = []
    for i in rows:
        g, t, geo, cyc = node_features(i, U, Z, tri, deg_in, deg_out)
        out.append({**g, **t, **geo, **cyc})
    return out


def cloud_chunk(step, rows, Z, ts):
    members = np.where(ts == step)[0]
    Zt = Z[members]
    tree = cKDTree(Zt)
    pos = {v: j for j, v in enumerate(members)}
    return [cloud_features(pos[i], Zt, members, tree) for i in rows]


def main() -> None:
    ids, X, y, A = load()
    ts = X[:, 0].astype(int)
    LF = X[:, 1:94]
    U = ((A + A.T) > 0).astype(np.float32).tocsr()
    deg_in = np.asarray(A.sum(0)).ravel()
    deg_out = np.asarray(A.sum(1)).ravel()
    tri = np.asarray((U @ U).multiply(U).sum(1)).ravel() / 2
    # feature space for distances: standardised local features reduced to 20 principal components,
    # fitted on the transactions of the training steps only (inductive: no test-period covariates)
    Z = feature_space(LF, ts)
    lab = np.where(y >= 0)[0]
    parts = np.array_split(lab, 64)
    res = Parallel(n_jobs=-1, verbose=0)(delayed(chunk)(p, U, Z, tri, deg_in, deg_out) for p in parts)
    GT = pd.DataFrame([r for part in res for r in part])
    res = Parallel(n_jobs=-1)(delayed(cloud_chunk)(t, lab[ts[lab] == t], Z, ts) for t in np.unique(ts[lab]))
    C = pd.DataFrame([r for part in res for r in part])
    # cloud rows come grouped by time step; restore the order of `lab`
    order = np.concatenate([lab[ts[lab] == t] for t in np.unique(ts[lab])])
    C.index = order
    C = C.loc[lab].reset_index(drop=True)
    # neighbour aggregation (all nodes, then restricted to labelled ones)
    def rownorm(M):
        r = np.asarray(M.sum(1)).ravel()
        r[r == 0] = 1
        return sp.diags(1 / r) @ M
    Ain, Aout = rownorm(A.T.tocsr()), rownorm(A)
    U2 = ((U @ U + U) > 0).astype(np.float32)
    U2.setdiag(0)
    U2.eliminate_zeros()
    AGG = np.hstack([Ain @ LF, Aout @ LF, rownorm(U2.tocsr()) @ LF])
    np.savez_compressed(OUT, ids=ids[lab], ts=ts[lab], y=y[lab], X=X[lab], agg=AGG[lab].astype(np.float32),
                        graph=GT[[c for c in GT if c.startswith("g_")]].values,
                        graph_names=np.array([c for c in GT if c.startswith("g_")]),
                        topo=GT[[c for c in GT if c.startswith("t_")]].values,
                        topo_names=np.array([c for c in GT if c.startswith("t_")]),
                        geo=GT[[c for c in GT if c.startswith("e_")]].values,
                        geo_names=np.array([c for c in GT if c.startswith("e_")]),
                        cyc=GT[[c for c in GT if c.startswith("x_")]].values,
                        cyc_names=np.array([c for c in GT if c.startswith("x_")]),
                        cloud=C.values, cloud_names=np.array(C.columns))
    print(GT.describe().T.round(3).to_string())
    print(C.describe().T.round(3).to_string())


if __name__ == "__main__":
    main()
