"""Study 5, verification of the feature code (run before any model is believed).

  A  unit tests on toy graphs with answers known by hand (cycle counts, temporal cycles,
     parallel paths, reciprocity, SCC, return distance, Hodge residual, subdivision invariance,
     hub removal, cumulative degrees);
  B  an independent recount on real windows: for sampled transactions, simple cycles and
     parallel paths are re-counted by brute-force path enumeration (networkx) and the Hodge
     residual is re-solved on the transaction's connected component with a direct sparse solver
     (with Jacobi-preconditioned conjugate gradients for components of more than 50,000 accounts);
  C  a positive control: directed rings of length 2 to 12 are planted among ordinary accounts in
     TransXion, and each feature family is asked whether it sees them.

Writes results/aml_verify.json. Usage: python3 aml_verify.py [A] [B] [C]
"""
from __future__ import annotations

import json
import sys
import time
from pathlib import Path

import networkx as nx
import numpy as np
import pandas as pd
import scipy.sparse as sp
from scipy.sparse.linalg import LinearOperator, cg, spsolve
from sklearn.metrics import roc_auc_score

import aml_features as af
from util import dump_json

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "results" / "aml_verify.json"
T0 = pd.Timestamp("2025-01-01")


def toy(edges, times=None, vals=None):
    """edges: list of (src, dst); times in minutes from T0; vals default 1."""
    n = len(edges)
    times = times if times is not None else list(range(n))
    vals = vals if vals is not None else [1.0] * n
    df = pd.DataFrame({"t": [T0 + pd.Timedelta(minutes=m) for m in times],
                       "src": [str(a) for a, _ in edges], "dst": [str(b) for _, b in edges],
                       "val": vals, "y": 0})
    order = np.argsort(df.t.values, kind="stable")
    return df.iloc[order].reset_index(drop=True)


def wf(df):
    return af.window_features(df, "centered", verbose=False)


def row(df, W, a, b):
    i = np.flatnonzero((df.src == str(a)).values & (df.dst == str(b)).values)[0]
    return W.iloc[i]


def close(x, y, tol=1e-6):
    return abs(float(x) - float(y)) <= tol


def part_a() -> dict:
    res = {}

    def check(name, cond):
        res[name] = bool(cond)
        print(("  ok   " if cond else "  FAIL ") + name, flush=True)

    # 1. directed triangle with equal flows, in time order
    df = toy([(1, 2), (2, 3), (3, 1)])
    W = wf(df)
    r = row(df, W, 1, 2)
    check("triangle: one 3-cycle, no others", (r.cyc3, r.cyc2, r.cyc4, r.cyc5) == (1, 0, 0, 0))
    check("triangle: temporal cycle", r.tcyc == 1)
    check("triangle: SCC of size 3, return distance 3", r.scc_same == 1 and r.scc_size == 3 and r.ret_dist == 3)
    check("triangle: all flow circulates (Hodge share 1)", all(close(x, 1) for x in W.hodge_edge_share)
          and all(close(x, 1) for x in W.hodge_src_share))
    check("triangle: no parallel paths", W.par2.sum() == 0 and W.par3.sum() == 0)
    df = toy([(1, 2), (2, 1), (1, 1), (1, 3), (3, 2), (2, 1)])
    W = wf(df)
    check("self-transfer: no cycle and no parallel path", (lambda r: (r.cyc2, r.cyc3, r.par2, r.par3, r.scc_same)
                                                           == (0, 0, 0, 0, 0))(row(df, W, 1, 1)))

    # 2. a path has no circulation; a transitive triangle has one third
    df = toy([(1, 2), (2, 3)])
    W = wf(df)
    check("path: no cycle, no circulation", W[["cyc2", "cyc3", "scc_same", "ret_dist"]].values.sum() == 0
          and np.allclose(W.hodge_edge_share, 0, atol=1e-8))
    df = toy([(1, 2), (2, 3), (1, 3)])
    W = wf(df)
    check("transitive triangle: Hodge share 1/3 on every edge", np.allclose(W.hodge_cnt_edge_share, 1 / 3, atol=1e-8))
    check("transitive triangle: one 2-path 1->2->3 parallel to 1->3", row(df, W, 1, 3).par2 == 1)
    check("transitive triangle: no directed cycle", W.cyc3.sum() == 0 and W.scc_same.sum() == 0)

    # 3. reciprocity and balanced pairs
    df = toy([(1, 2), (2, 1), (1, 2), (2, 1), (1, 3), (3, 1), (3, 1)])
    W = wf(df)
    r = row(df, W, 1, 2)
    check("2-cycle counted once per direction", r.cyc2 == 1 and row(df, W, 2, 1).cyc2 == 1)
    check("reciprocity of node 1 = 2/2", close(r.w_src_recip, 1.0))
    check("balanced pairs of node 1 = 1/2 (equal counts with 2, unequal with 3)", close(r.w_src_bal, 0.5))

    # 4. length cap: a 5-cycle is counted, a 6-cycle is not, both are seen by SCC and Hodge
    df = toy([(i, (i + 1) % 5) for i in range(5)] + [(10 + i, 10 + (i + 1) % 6) for i in range(6)])
    W = wf(df)
    r5, r6 = row(df, W, 0, 1), row(df, W, 10, 11)
    check("5-cycle counted (cyc5 = 1)", r5.cyc5 == 1)
    check("6-cycle beyond the cap (all cyc = 0)", r6[["cyc2", "cyc3", "cyc4", "cyc5", "tcyc"]].sum() == 0)
    check("6-cycle seen by SCC and return distance 6", r6.scc_same == 1 and r6.ret_dist == 6)
    check("both cycles fully circulating (Hodge share 1)", close(r5.hodge_edge_share, 1) and close(r6.hodge_edge_share, 1))

    # 5. temporal order
    df = toy([(1, 2), (2, 3), (3, 1)], times=[3, 1, 2])
    check("rotated time order is a temporal cycle", wf(df).tcyc.min() == 1)
    df = toy([(1, 2), (2, 3), (3, 1)], times=[1, 1, 1])
    check("simultaneous edges are not a temporal cycle", wf(df).tcyc.max() == 0)
    df = toy([(1, 2), (2, 3), (3, 1)], times=[1, 3, 2])
    check("reversed order (1->2 at 1, 3->1 at 2, 2->3 at 3) is not a temporal cycle", wf(df).tcyc.max() == 0)

    # 6. a ring carries pure circulation at any length; subdividing it lengthens the return
    #    distance by one and keeps the share at 1. (The L2 projection is NOT invariant under
    #    subdivision for mixed flows: a subdivided edge counts twice in the norm.)
    shares = []
    for L in (3, 4, 6, 8, 12):
        W = wf(toy([(i, (i + 1) % L) for i in range(L)], vals=[5.0] * L))
        shares.append(float(W.hodge_edge_share.min()))
    check("rings of length 3-12: Hodge share 1 on every edge", all(close(x, 1) for x in shares))
    check("ring: gradient share 0; path: gradient share 1",
          np.allclose(wf(toy([(1, 2), (2, 3), (3, 1)])).hodge_grad_share, 0, atol=1e-8)
          and np.allclose(wf(toy([(1, 2), (2, 3)])).hodge_grad_share, 1, atol=1e-8))
    ring = [(i, (i + 1) % 6) for i in range(6)]
    W0 = wf(toy(ring))
    sub = [(0, 99), (99, 1)] + ring[1:]
    dfs = toy(sub)
    W1 = wf(dfs)
    check("subdividing a ring edge: share stays 1, return distance 6 -> 7",
          close(W1.hodge_edge_share.min(), 1) and row(dfs, W1, 2, 3).ret_dist == 7 and W0.ret_dist.max() == 6)
    base = [(1, 2), (2, 3), (3, 4), (4, 1), (1, 3), (2, 5), (5, 4)]
    W0 = wf(toy(base))
    dfs = toy([(1, 2), (2, 99), (99, 3), (3, 4), (4, 1), (1, 3), (2, 5), (5, 4)])
    W1 = wf(dfs)
    check("mixed flow: subdivision changes the residual of the subdivided path (documented)",
          not close(row(dfs, W1, 2, 99).hodge_cnt_edge_share, row(toy(base), W0, 2, 3).hodge_cnt_edge_share, 1e-6))

    # 7. hubs are removed from cycle counts but flagged
    edges = [(0, 100 + i) for i in range(af.HUB_CAP + 5)] + [(0, 1), (1, 2), (2, 0)]
    W = wf(toy(edges))
    df = toy(edges)
    r = row(df, W, 1, 2)
    check("cycle through a hub is not counted, hub flagged", r.cyc3 == 0 and row(df, W, 2, 0).dst_hub == 1)

    # 8. random graphs: exact counts against brute-force path enumeration
    ok = True
    for seed in range(5):
        g = nx.gnp_random_graph(25, 0.12, seed=seed, directed=True)
        E = list(g.edges())
        df = toy(E)
        W = wf(df)
        for j, (a, b) in enumerate(zip(df.src.astype(int), df.dst.astype(int))):
            paths = [len(p) - 1 for p in nx.all_simple_paths(g, b, a, cutoff=4)]
            want = [sum(1 for L in paths if L == k) for k in (1, 2, 3, 4)]
            par = [len(p) - 1 for p in nx.all_simple_paths(g, a, b, cutoff=3)]
            want_par = [sum(1 for L in par if L == k) for k in (2, 3)]
            got = W.iloc[j]
            if [got.cyc2, got.cyc3, got.cyc4, got.cyc5] != want or [got.par2, got.par3] != want_par:
                ok = False
                print("   mismatch", seed, a, b, want, list(got[["cyc2", "cyc3", "cyc4", "cyc5"]]), want_par,
                      list(got[["par2", "par3"]]))
                break
    check("random digraphs: cycle and parallel-path counts equal brute force", ok)

    # 9. cumulative degrees in the causal protocol
    old = af.BLOCK_HOURS
    af.BLOCK_HOURS = 1.0
    df = toy([(1, 2), (1, 3), (1, 2), (4, 1)], times=[0, 10, 70, 130])
    D = af.degree_features(df, "past")
    af.BLOCK_HOURS = old
    check("cumulative out-degree of 1: 2, 2, 3 edges; distinct counterparties 2, 2, 2",
          list(D.src_out_n[:3]) == [2, 2, 3] and list(D.src_out_k[:3]) == [2, 2, 2])
    check("edge 4->1 in block 2: in-degree of 1 is 1, out-degree of 4 is 1, out-degree of 1 is 3",
          D.dst_in_n.iloc[3] == 1 and D.src_out_n.iloc[3] == 1 and D.dst_out_n.iloc[3] == 3)
    check("pair counts are cumulative", list(D.pair_n[:3]) == [1, 1, 2])
    return res


def window_of(df: pd.DataFrame, b: int, mode: str):
    lo_off, hi_off = af.WINDOWS[mode]
    block = af.blocks_of(df)
    return df[(block >= b + lo_off) & (block <= b + hi_off)], block


def part_b(dataset: str, n_sample: int = 300, seed: int = 0) -> dict:
    """Independent recount on real windows (causal protocol)."""
    rng = np.random.default_rng(seed)
    df = af.load(dataset)
    F = pd.read_parquet(af.cache_name(dataset, "past", "none"))
    block = af.blocks_of(df)
    nb = block.max() + 1
    out = {"cycles_checked": 0, "cycles_mismatch": 0, "par_mismatch": 0, "hodge_checked": 0,
           "hodge_max_abs_diff_share": 0.0, "scc_mismatch": 0}
    for b in rng.choice(np.arange(2, nb), size=min(3, nb - 2), replace=False):
        w, _ = window_of(df, b, "past")
        codes, uniq = pd.factorize(pd.concat([w.src, w.dst]))
        s, d = codes[: len(w)], codes[len(w):]
        n = len(uniq)
        und = nx.Graph()
        und.add_edges_from((a, c) for a, c in zip(s, d) if a != c)
        k = np.zeros(n)
        for x, deg in und.degree():
            k[x] = deg
        hub = k > af.HUB_CAP
        G = nx.DiGraph()
        G.add_edges_from((a, c) for a, c in set(zip(s, d)) if a != c and not hub[a] and not hub[c])
        tg = np.flatnonzero(block == b)
        pos_rows = tg[df.y.values[tg] == 1]
        pick = np.r_[rng.choice(pos_rows, size=min(len(pos_rows), n_sample // 2), replace=False),
                     rng.choice(tg, size=n_sample // 2, replace=False)]
        index_in_w = {i: j for j, i in enumerate(w.index)}
        for i in pick:
            j = index_in_w[i]
            a, c = s[j], d[j]
            got = F.iloc[i]
            if a == c or hub[a] or hub[c]:
                want, want_par, scc = [0, 0, 0, 0], [0, 0], 0
            else:
                paths = [len(p) - 1 for p in nx.all_simple_paths(G, c, a, cutoff=4)]
                want = [sum(1 for L in paths if L == q) for q in (1, 2, 3, 4)]
                par = [len(p) - 1 for p in nx.all_simple_paths(G, a, c, cutoff=3)]
                want_par = [sum(1 for L in par if L == q) for q in (2, 3)]
                scc = int(nx.has_path(G, c, a))
            out["cycles_checked"] += 1
            out["cycles_mismatch"] += int([got.cyc2, got.cyc3, got.cyc4, got.cyc5] != want)
            out["par_mismatch"] += int([got.par2, got.par3] != want_par)
            out["scc_mismatch"] += int(int(got.scc_same) != scc)
        # Hodge: direct sparse solve of the grounded Laplacian on each sampled edge's component
        comp_of = {}
        for ci, comp in enumerate(nx.connected_components(und)):
            for x in comp:
                comp_of[x] = ci
        wv = np.log1p(w.val.values)
        r, f, gross, pidx, pa, pb = af.hodge_residual(n, s, d, wv)
        m = len(f)
        Bm = sp.csr_matrix((np.r_[np.ones(m), -np.ones(m)], (np.r_[np.arange(m), np.arange(m)],
                            np.r_[pb, pa])), shape=(m, n))
        L = (Bm.T @ Bm).tocsc()
        rhs = Bm.T @ f
        comps = {comp_of[s[index_in_w[i]]] for i in pick if s[index_in_w[i]] != d[index_in_w[i]]}
        phi = np.zeros(n)
        for ci in comps:
            nodes = np.array(sorted(x for x, cc in comp_of.items() if cc == ci))
            if len(nodes) < 2:
                continue
            sub = L[nodes][:, nodes][1:, 1:]          # ground the first node
            if len(nodes) <= 50000:                   # direct sparse LU
                phi[nodes[1:]] = spsolve(sub.tocsc(), rhs[nodes[1:]])
            else:                                     # too large for LU: Jacobi-preconditioned CG
                dg = sub.diagonal()
                M = LinearOperator(sub.shape, matvec=lambda v, dg=dg: v / dg)
                phi[nodes[1:]], info = cg(sub.tocsr(), rhs[nodes[1:]], rtol=1e-14, atol=0, maxiter=50000, M=M)
                out["hodge_cg_components"] = out.get("hodge_cg_components", 0) + 1
                assert info == 0, "Jacobi CG did not converge"
            phi[nodes[0]] = 0.0
        r_direct = f - Bm @ phi
        for i in pick:
            j = index_in_w[i]
            if s[j] == d[j]:
                continue
            e = pidx[j]
            share_d = abs(r_direct[e]) / gross[e]
            out["hodge_checked"] += 1
            out["hodge_max_abs_diff_share"] = max(out["hodge_max_abs_diff_share"],
                                                  abs(share_d - F.hodge_edge_share.iloc[i]))
        print(f"  {dataset} block {b}: {out}", flush=True)
    return out


def part_c(n_rings: int = 40, lengths=(2, 3, 4, 5, 6, 8, 10, 12), seed: int = 1) -> dict:
    """Plant directed rings among ordinary (non-hub) TransXion accounts in one test block."""
    rng = np.random.default_rng(seed)
    df = af.load("transxion")
    block = af.blocks_of(df)
    b = int(block.max() * 0.9)
    w, _ = window_of(df, b, "past")
    w = w.copy()
    w["planted"] = 0
    w["ring_len"] = 0
    tb = w.t[block[w.index] == b]
    t_lo, t_hi = tb.min(), tb.max()
    accounts = pd.concat([w.src, w.dst]).value_counts()
    ordinary = accounts[(accounts >= 2) & (accounts <= 20)].index.values   # active, not hubs
    rows = []
    for L in lengths:
        for _ in range(n_rings):
            acc = rng.choice(ordinary, size=L, replace=False)
            amt = float(np.exp(rng.normal(4, 1)))
            start = t_lo + (t_hi - t_lo) * rng.uniform(0, 0.5)
            for i in range(L):
                rows.append({"t": start + pd.Timedelta(minutes=30 * (i + 1)), "src": acc[i],
                             "dst": acc[(i + 1) % L], "val": amt * (0.99 ** i), "y": 0,
                             "planted": 1, "ring_len": L})
    P = pd.DataFrame(rows)
    X = pd.concat([w[["t", "src", "dst", "val", "y", "planted", "ring_len"]], P]) \
        .sort_values("t", kind="stable").reset_index(drop=True)
    # recompute block numbers relative to the window start, as in the full pipeline
    W = af.window_features(X, "past", verbose=False)
    bx = af.blocks_of(X)
    last = bx == bx.max()
    X = X[last]
    W = W[last]
    normal = X.planted.values == 0
    q95 = {c: float(np.quantile(W[c].values[normal], 0.95)) for c in ("hodge_edge_share", "hodge_cnt_edge_share")}
    q05g = float(np.quantile(W.hodge_grad_share.values[normal], 0.05))
    out = {"block": b, "n_rings": n_rings, "lengths": list(lengths), "normal_edges": int(normal.sum()),
           "hodge_share_q95_normal": q95, "hodge_grad_share_q05_normal": q05g, "detect": {}}
    for L in lengths:
        m = (X.planted.values == 1) & (X.ring_len.values == L)
        Z = W[m]
        out["detect"][str(L)] = {
            "n_edges": int(m.sum()),
            "exact_cycle_le5": float((Z[["cyc2", "cyc3", "cyc4", "cyc5"]].sum(1) > 0).mean()),
            "temporal_cycle_le5": float((Z.tcyc > 0).mean()),
            "scc_same": float(Z.scc_same.mean()),
            "return_distance_found": float((Z.ret_dist != 0).mean()),
            "hodge_share_above_q95": float((Z.hodge_edge_share > q95["hodge_edge_share"]).mean()),
            "hodge_share_median": float(Z.hodge_edge_share.median()),
            "hodge_grad_share_below_q05": float((Z.hodge_grad_share < q05g).mean()),
            "hodge_grad_share_median": float(Z.hodge_grad_share.median()),
            "hodge_grad_share_auc": float(roc_auc_score(
                np.r_[np.ones(len(Z)), np.zeros(int(normal.sum()))],
                -np.r_[Z.hodge_grad_share.values, W.hodge_grad_share.values[normal]])),
        }
        print(f"  ring length {L}: {out['detect'][str(L)]}", flush=True)
    out["normal_rates"] = {
        "exact_cycle_le5": float((W[["cyc2", "cyc3", "cyc4", "cyc5"]].values[normal].sum(1) > 0).mean()),
        "scc_same": float(W.scc_same.values[normal].mean()),
        "hodge_share_median": float(np.median(W.hodge_edge_share.values[normal])),
        "hodge_grad_share_median": float(np.median(W.hodge_grad_share.values[normal])),
    }
    print(f"  normal edges: {out['normal_rates']}", flush=True)
    return out


if __name__ == "__main__":
    parts = sys.argv[1:] or ["A", "B", "C"]
    res = json.loads(OUT.read_text()) if OUT.exists() else {}
    if "A" in parts:
        print("A: unit tests", flush=True)
        a = part_a()
        res["unit_tests"] = {"passed": sum(a.values()), "total": len(a), "tests": a}
    if "B" in parts:
        print("B: independent recount", flush=True)
        res["recount"] = {ds: part_b(ds) for ds in ("transxion", "amlworld")}
    if "C" in parts:
        print("C: planted rings", flush=True)
        res["planted_rings"] = part_c()
    res["hodge_max_rel_divergence"] = max(af.HODGE_LOG) if af.HODGE_LOG else None
    dump_json(OUT, res)
