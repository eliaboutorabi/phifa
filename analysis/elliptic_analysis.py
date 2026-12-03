"""Study 4, models: does neighbourhood topology help to detect illicit Bitcoin transactions?

Standard temporal split of Weber et al. (2019): train on time steps 1-34, test on 35-49.
Learners: random forest (50 trees, 50 features per split, as in Weber et al.; three seeds) and
histogram gradient boosting (deterministic, one fit), on nested feature sets (see elliptic_features.py); a
two-layer graph convolutional network and a simplified graph convolution (SGC) on the full graph
as graph-learning baselines. Metrics on the test steps: AUC, average precision (AP) and the F1
score of the illicit class at threshold 0.5; differences are assessed by a block bootstrap that
resamples the 15 test time steps (1,000 draws).

Controls for the topo block: the same feature distances summarised without homology (geo), and the
topo block split into its H0 summaries, its H1 summaries and its cycle ranks (which are exact
functions of the graph block's node and edge counts).

A descriptive test: are illicit transactions more (or less) often near a cycle (one in their two-hop
neighbourhood) or on a cycle (of their two-hop ego graph) than licit ones with the same degrees and
neighbourhood size? Labels are permuted within strata of time step, in-degree, out-degree and two-hop
ego size, coarse (as first specified) and exact (sensitivity).

Predictions are cached in data/cache/elliptic, keyed by a hash of their inputs, settings and code and
checked against the test ids on load.

Writes results/elliptic.json, results/elliptic_by_step.csv, paper/figures/elliptic.pdf.
"""
from __future__ import annotations

import hashlib
import inspect
import json
from pathlib import Path

import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
import scipy.sparse as sp
from sklearn.ensemble import HistGradientBoostingClassifier, RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import average_precision_score, f1_score, roc_auc_score
from sklearn.preprocessing import StandardScaler

import style
from elliptic_features import CAP as CAP_NODES, load
from util import dump_json

ROOT = Path(__file__).resolve().parents[1]
RES, FIG, CACHE = ROOT / "results", ROOT / "paper" / "figures", ROOT / "data" / "cache" / "elliptic"
CACHE.mkdir(parents=True, exist_ok=True)
style.setup()
TRAIN_MAX, SHUTDOWN = 34, 43


def _fingerprint(*parts) -> str:
    """Hash of everything a cached prediction depends on: arrays by value, settings and code by repr."""
    h = hashlib.sha1()
    for p in parts:
        if sp.issparse(p):
            p = p.tocsr()
            arrays = (p.indptr, p.indices, p.data)
        elif isinstance(p, np.ndarray):
            arrays = (p,)
        else:
            h.update(repr(p).encode())
            continue
        for a in arrays:
            a = np.ascontiguousarray(a)
            h.update(f"{a.dtype}{a.shape}".encode())
            h.update(a.tobytes())
    return h.hexdigest()[:16]


def cached(stem: str, ids: np.ndarray, compute, *depends) -> np.ndarray:
    """Test-set prediction from the cache if none of its inputs changed and it is aligned with `ids`;
    otherwise compute and store it together with the test ids."""
    f = CACHE / f"{stem}_{_fingerprint(ids, *depends)}.npz"
    if f.exists():
        z = np.load(f)
        if np.array_equal(z["ids"], ids):
            return z["p"]
    p = compute()
    np.savez(f, p=p, ids=ids)
    return p


def blocks():
    Z = np.load(ROOT / "data" / "elliptic_features.npz", allow_pickle=True)
    X = Z["X"]
    lf, af = X[:, 1:94], X[:, 1:]
    g, t, c, a, e = Z["graph"], Z["topo"], Z["cloud"], Z["agg"], Z["geo"]
    tn = list(Z["topo_names"])
    cols = lambda pre: [tn.index(n) for n in tn if n.startswith(pre)]
    sets = {
        "LF": lf, "LF+graph": np.hstack([lf, g]), "LF+graph+topo": np.hstack([lf, g, t]),
        "LF+graph+cloud": np.hstack([lf, g, c]),
        "AF": af, "AF+graph": np.hstack([af, g]), "AF+graph+agg": np.hstack([af, g, a]),
        "AF+graph+agg+topo": np.hstack([af, g, a, t]), "AF+graph+agg+cloud": np.hstack([af, g, a, c]),
        "graph": g, "topo": t, "graph+topo": np.hstack([g, t]),
        # what in the topo block carries its standalone signal: the edge lengths it is built from (geo, no
        # homology), its H0 summaries, its H1 summaries, or the cycle ranks (functions of the graph counts)
        "geo": e, "graph+geo": np.hstack([g, e]), "graph+geo+topo": np.hstack([g, e, t]),
        "topo_h0": t[:, cols("t_h0")], "topo_h1": t[:, cols("t_h1")], "topo_cycle_rank": t[:, cols("t_beta1")],
    }
    return Z, sets


def fit(model: str, Xtr, ytr, Xte, seed: int) -> np.ndarray:
    if model == "rf":
        m = RandomForestClassifier(n_estimators=50, max_features=min(50, Xtr.shape[1]), n_jobs=-1, random_state=seed)
    else:
        m = HistGradientBoostingClassifier(max_iter=400, learning_rate=0.05, max_leaf_nodes=31, l2_regularization=1.0,
                                           early_stopping=False, random_state=seed)
    m.fit(Xtr, ytr)
    return m.predict_proba(Xte)[:, 1]


def metrics(y, p):
    return {"auc": roc_auc_score(y, p), "ap": average_precision_score(y, p), "f1": f1_score(y, p >= 0.5)}


# ---------------------------------------------------------------- graph-learning baselines
def norm_adj(U: sp.csr_matrix) -> sp.csr_matrix:
    A = U + sp.eye(U.shape[0], format="csr")
    d = np.asarray(A.sum(1)).ravel()
    Di = sp.diags(1 / np.sqrt(d))
    return (Di @ A @ Di).tocsr().astype(np.float32)


def gcn(Ahat, X, y, train, seed, hidden=64, epochs=400, lr=0.01, wd=5e-4, pos_weight=None):
    """Two-layer GCN (Kipf and Welling) with weighted logistic loss, trained full-batch with Adam."""
    rng = np.random.default_rng(seed)
    n, d = X.shape
    AX = (Ahat @ X).astype(np.float32)
    W1 = (rng.standard_normal((d, hidden)) * np.sqrt(2 / d)).astype(np.float32)
    b1 = np.zeros(hidden, np.float32)
    w2 = (rng.standard_normal(hidden) * np.sqrt(1 / hidden)).astype(np.float32)
    b2 = np.float32(0)
    params = [W1, b1, w2]
    m_ = [np.zeros_like(p) for p in params] + [0.0]
    v_ = [np.zeros_like(p) for p in params] + [0.0]
    yt = y[train].astype(np.float32)
    pw = pos_weight if pos_weight is not None else (1 - yt.mean()) / yt.mean()
    wt = np.where(yt == 1, pw, 1.0).astype(np.float32)
    wt /= wt.sum()
    b1_, b2_ = 0.9, 0.999
    for it in range(1, epochs + 1):
        P = AX @ W1 + b1
        H = np.maximum(P, 0)
        Q = Ahat @ H
        z = Q @ w2 + b2
        s = 1 / (1 + np.exp(-z[train]))
        dz = np.zeros(n, np.float32)
        dz[train] = wt * (s - yt)
        gw2 = Q.T @ dz + wd * w2
        gb2 = dz.sum()
        dQ = np.outer(dz, w2)
        dH = Ahat.T @ dQ
        dP = dH * (P > 0)
        gW1 = AX.T @ dP + wd * W1
        gb1 = dP.sum(0)
        grads = [gW1, gb1, gw2, gb2]
        for k in range(3):
            m_[k] = b1_ * m_[k] + (1 - b1_) * grads[k]
            v_[k] = b2_ * v_[k] + (1 - b2_) * grads[k] ** 2
            params[k] -= lr * (m_[k] / (1 - b1_ ** it)) / (np.sqrt(v_[k] / (1 - b2_ ** it)) + 1e-8)
        m_[3] = b1_ * m_[3] + (1 - b1_) * gb2
        v_[3] = b2_ * v_[3] + (1 - b2_) * gb2 ** 2
        b2 = b2 - lr * (m_[3] / (1 - b1_ ** it)) / (np.sqrt(v_[3] / (1 - b2_ ** it)) + 1e-8)
        W1, b1, w2 = params
    P = AX @ W1 + b1
    z = (Ahat @ np.maximum(P, 0)) @ w2 + b2
    return 1 / (1 + np.exp(-z))


def graph_baselines(ids_lab):
    ids, X, y, A = load()
    U = ((A + A.T) > 0).astype(np.float32).tocsr()
    Ahat = norm_adj(U)
    ts = X[:, 0].astype(int)
    feats = StandardScaler().fit(X[ts <= TRAIN_MAX, 1:]).transform(X[:, 1:]).astype(np.float32)  # train steps only
    lab = y >= 0
    train = np.where(lab & (ts <= TRAIN_MAX))[0]
    pos = pd.Series(np.arange(len(ids)), index=ids)[ids_lab].values
    out = {}
    for seed in range(3):
        out.setdefault("GCN", []).append(cached(f"gcn_{seed}", ids_lab, lambda: gcn(Ahat, feats, y, train, seed)[pos],
                                                Ahat, feats, y[train], train, pos, seed, inspect.getsource(gcn)))

    def sgc():
        S2 = Ahat @ (Ahat @ feats)
        lr = LogisticRegression(max_iter=3000, class_weight="balanced", C=1.0).fit(S2[train], y[train])
        return lr.predict_proba(S2[pos])[:, 1]
    out["SGC"] = [cached("sgc", ids_lab, sgc, Ahat, feats, y[train], train, pos, inspect.getsource(graph_baselines))]
    return out


# ---------------------------------------------------------------- inference
def block_boot(y, ts, pa, pb=None, B=1000, seed=0):
    """Resample test time steps with replacement; metric of a (or a minus b)."""
    rng = np.random.default_rng(seed)
    steps = np.unique(ts)
    by = {s: np.where(ts == s)[0] for s in steps}
    out = {k: [] for k in ("auc", "ap", "f1")}
    for _ in range(B):
        idx = np.concatenate([by[s] for s in rng.choice(steps, len(steps))])
        if y[idx].min() == y[idx].max():
            continue
        ma = metrics(y[idx], pa[idx])
        mb = metrics(y[idx], pb[idx]) if pb is not None else {k: 0 for k in ma}
        for k in out:
            out[k].append(ma[k] - mb[k])
    return {k: [float(np.quantile(v, 0.025)), float(np.quantile(v, 0.975))] for k, v in out.items()}


def cycle_test(Z, B=2000, seed=1, where="near", strata_kind="coarse"):
    """Illicit transactions near a cycle (the two-hop neighbourhood contains one) or on a cycle (the
    transaction lies on a cycle of its two-hop ego graph), against labels permuted within strata of time
    step x in-degree x out-degree x two-hop neighbourhood size: degrees capped at 5 and size deciles
    ("coarse", the original specification) or exact degrees and sizes ("exact", a sensitivity check;
    strata with a single transaction drop out)."""
    names = list(Z["graph_names"])
    G = Z["graph"]
    y = Z["y"]
    gin, gout = G[:, names.index("g_in")], G[:, names.index("g_out")]
    e2 = G[:, names.index("g_ego2_n")]
    cyc = Z["cyc"][:, list(Z["cyc_names"]).index(f"x_{where}_cycle")] > 0
    if strata_kind == "coarse":
        strata = pd.Series(list(zip(Z["ts"], np.minimum(gin, 5), np.minimum(gout, 5),
                                    pd.qcut(e2, 10, labels=False, duplicates="drop"))))
    else:
        strata = pd.Series(list(zip(Z["ts"], gin, gout, e2)))
    codes = pd.factorize(strata)[0]
    groups = [np.where(codes == k)[0] for k in np.unique(codes)]
    obs = y[cyc].sum()
    rng = np.random.default_rng(seed)
    null = []
    for _ in range(B):
        yy = y.copy()
        for g in groups:
            yy[g] = rng.permutation(y[g])
        null.append(yy[cyc].sum())
    null = np.array(null)
    return {"share_labelled_in_cycle": float(cyc.mean()), "illicit_rate_cyclic": float(y[cyc].mean()),
            "illicit_rate_acyclic": float(y[~cyc].mean()), "illicit_in_cyclic_obs": int(obs),
            "illicit_in_cyclic_null_mean": float(null.mean()), "ratio_obs_to_null": float(obs / null.mean()),
            "p_low": float((1 + (null <= obs).sum()) / (B + 1)), "p_high": float((1 + (null >= obs).sum()) / (B + 1)),
            "n_strata": len(groups), "n_cyclic": int(cyc.sum())}


def graph_facts() -> dict:
    """Facts about the raw graph that the paper states: size, and that it is a directed acyclic graph
    (a transaction can only spend outputs of earlier transactions), so every cycle is undirected."""
    from scipy.sparse.csgraph import connected_components
    _, X, _, A = load()
    ts = X[:, 0].astype(int)
    r, c = A.nonzero()
    _, strong = connected_components(A, directed=True, connection="strong")
    n_weak, _ = connected_components(A, directed=False)
    return {"nodes": int(A.shape[0]), "edges": int(A.nnz), "self_loops": int(A.diagonal().sum()),
            "strong_components_larger_than_one": int((np.bincount(strong) > 1).sum()),
            "edges_across_time_steps": int((ts[r] != ts[c]).sum()), "weak_components": int(n_weak)}


def main() -> None:
    Z, sets = blocks()
    y, ts = Z["y"], Z["ts"]
    tr, te = ts <= TRAIN_MAX, ts > TRAIN_MAX
    preds: dict[str, dict[str, np.ndarray]] = {}
    for name, M in sets.items():
        # histogram boosting without subsampling or early stopping is deterministic: one seed
        for model, seeds in (("rf", 3), ("hgb", 1)):
            ps = []
            for seed in range(seeds):
                ps.append(cached(f"{model}_{name.replace('+', '-')}_{seed}", Z["ids"][te],
                                 lambda: fit(model, M[tr], y[tr], M[te], seed),
                                 M[tr], y[tr], M[te], model, seed, inspect.getsource(fit)))
            preds.setdefault(model, {})[name] = np.mean(ps, 0)
        print(name, {m: round(metrics(y[te], preds[m][name])["ap"], 4) for m in preds}, flush=True)
    gb = graph_baselines(Z["ids"][te])
    preds["graph"] = {k: np.mean(v, 0) for k, v in gb.items()}

    yt, tt = y[te], ts[te]
    cyc = {f"{w}_{k}": cycle_test(Z, where=w, strata_kind=k) for w in ("near", "on") for k in ("coarse", "exact")}
    summary = {m: {k: {**metrics(yt, p),
                       "ap_pre_shutdown": average_precision_score(yt[tt < SHUTDOWN], p[tt < SHUTDOWN]),
                       "ap_post_shutdown": average_precision_score(yt[tt >= SHUTDOWN], p[tt >= SHUTDOWN]),
                       "f1_pre_shutdown": f1_score(yt[tt < SHUTDOWN], p[tt < SHUTDOWN] >= 0.5),
                       "f1_post_shutdown": f1_score(yt[tt >= SHUTDOWN], p[tt >= SHUTDOWN] >= 0.5)}
                   for k, p in d.items()} for m, d in preds.items()}
    comps = {}
    for m in ("rf", "hgb"):
        for a, b in (("LF+graph+topo", "LF+graph"), ("LF+graph+cloud", "LF+graph"), ("LF+graph", "LF"),
                     ("AF+graph+agg+topo", "AF+graph+agg"), ("AF+graph+agg+cloud", "AF+graph+agg"),
                     ("AF+graph+agg", "AF"), ("AF+graph+agg", "AF+graph"), ("AF", "LF"), ("topo", "graph"),
                     ("graph+topo", "graph"), ("geo", "topo"), ("graph+geo", "graph+topo"),
                     ("graph+geo+topo", "graph+geo")):
            pa, pb = preds[m][a], preds[m][b]
            d = {k: metrics(yt, pa)[k] - metrics(yt, pb)[k] for k in ("auc", "ap", "f1")}
            ci = block_boot(yt, tt, pa, pb)
            comps[f"{m}: {a} vs {b}"] = {k: {"mean": d[k], "lo": ci[k][0], "hi": ci[k][1]} for k in d}
    rows = []
    for m, d in preds.items():
        for k, p in d.items():
            for s in np.unique(tt):
                mm = tt == s
                rows.append({"model": m, "features": k, "step": int(s), "n": int(mm.sum()), "n_illicit": int(yt[mm].sum()),
                             "ap": average_precision_score(yt[mm], p[mm]) if yt[mm].sum() else np.nan,
                             "f1": f1_score(yt[mm], p[mm] >= 0.5) if yt[mm].sum() else np.nan})
    bystep = pd.DataFrame(rows)
    bystep.to_csv(RES / "elliptic_by_step.csv", index=False)
    res = {"n_labelled": int(len(y)), "n_illicit": int(y.sum()), "n_train": int(tr.sum()), "n_test": int(te.sum()),
           "n_test_illicit": int(yt.sum()), "summary": summary, "paired_block_bootstrap": comps,
           "test_base_rate_pre_shutdown": float(yt[tt < SHUTDOWN].mean()),
           "test_base_rate_post_shutdown": float(yt[tt >= SHUTDOWN].mean()),
           "test_n_post_shutdown": int((tt >= SHUTDOWN).sum()), "test_illicit_post_shutdown": int(yt[tt >= SHUTDOWN].sum()),
           "graph": graph_facts(), "cycle_test": cyc["near_coarse"], "cycle_test_variants": cyc,
           "feature_counts": {k: int(v.shape[1]) for k, v in sets.items()},
           "gcn_ap_by_seed": [float(average_precision_score(yt, p)) for p in gb["GCN"]]}
    dump_json(RES / "elliptic.json", res)
    print(json.dumps(res["cycle_test"], indent=1))
    print(json.dumps({k: {kk: round(vv["mean"], 4) for kk, vv in v.items()} for k, v in comps.items()}, indent=1))
    figure(bystep, summary)


def matched() -> None:
    """A second external review: the edge-length block (8 features, two of them distances to the direct
    neighbours) is not a like-for-like control for the 3 H0 summaries. Here the H0 summaries (sum,
    maximum and mean of the minimum-spanning-tree edge lengths) are compared with the same three
    summaries of all edge lengths of the same capped ego graph, and the edge-length block is split into
    its all-edge and direct-neighbour parts. Also: how often the 400-node cap binds, and how often the
    capped ego graph is a tree. Adds "matched_h0" to results/elliptic.json."""
    Z, _ = blocks()
    y, ts = Z["y"], Z["ts"]
    tr, te = ts <= TRAIN_MAX, ts > TRAIN_MAX
    t, e, g = Z["topo"], Z["geo"], Z["graph"]
    tn, en, gn = list(Z["topo_names"]), list(Z["geo_names"]), list(Z["graph_names"])
    T = lambda *n: t[:, [tn.index(k) for k in n]]
    G = lambda *n: e[:, [en.index(k) for k in n]]
    sets = {"topo_h0": T("t_h0_total", "t_h0_max", "t_h0_mean"),
            "geo_matched": G("e_w_sum", "e_w_max", "e_w_mean"),
            "geo_all_edges": G("e_w_mean", "e_w_median", "e_w_max", "e_w_min", "e_w_sum", "e_w_std"),
            "geo_direct": G("e_dc_mean", "e_dc_max"), "geo": e}
    yt, tt = y[te], ts[te]
    out = {"ap": {}, "pairs": {}}
    preds = {}
    for name, M in sets.items():
        for model, seeds in (("rf", 3), ("hgb", 1)):
            ps = [cached(f"{model}_{name.replace('+', '-')}_{seed}", Z["ids"][te],
                         lambda: fit(model, M[tr], y[tr], M[te], seed), M[tr], y[tr], M[te], model, seed,
                         inspect.getsource(fit)) for seed in range(seeds)]
            preds[(model, name)] = np.mean(ps, 0)
            out["ap"][f"{model}: {name}"] = float(average_precision_score(yt, preds[(model, name)]))
    for model in ("rf", "hgb"):
        for a, b in (("geo_matched", "topo_h0"), ("geo_all_edges", "topo_h0"), ("geo", "geo_all_edges"),
                     ("geo", "geo_matched")):
            pa, pb = preds[(model, a)], preds[(model, b)]
            ci = block_boot(yt, tt, pa, pb)
            out["pairs"][f"{model}: {a} vs {b}"] = {
                "ap": float(average_precision_score(yt, pa) - average_precision_score(yt, pb)),
                "lo": ci["ap"][0], "hi": ci["ap"][1]}
    v2 = g[:, gn.index("g_ego2_n")]
    vc = np.minimum(v2, CAP_NODES)
    ecap = np.where(G("e_w_mean")[:, 0] > 0, G("e_w_sum")[:, 0] / np.maximum(G("e_w_mean")[:, 0], 1e-12), 0)
    out["cap"] = {"nodes": CAP_NODES, "share_capped": float((v2 > CAP_NODES).mean()),
                  "share_capped_test": float((v2[te] > CAP_NODES).mean()),
                  "share_capped_tree": float((np.abs(ecap - (vc - 1)) < 0.5).mean())}
    print(json.dumps(out, indent=1))
    res = json.loads((RES / "elliptic.json").read_text())
    res["matched_h0"] = out
    dump_json(RES / "elliptic.json", res)


def figure(bystep: pd.DataFrame | None = None, summary: dict | None = None) -> None:
    """Redraw alone with python3 elliptic_analysis.py --figure (reads the result files)."""
    if bystep is None:
        bystep = pd.read_csv(RES / "elliptic_by_step.csv")
    if summary is None:
        summary = json.loads((RES / "elliptic.json").read_text())["summary"]
    fig, ax = plt.subplots(1, 2, figsize=(style.TEXT_W, 2.55), gridspec_kw={"width_ratios": [1.0, 1.05]})
    show = [("rf", "AF", style.GOLD, "o", "forest: AF"),
            ("rf", "AF+graph+agg", style.TEAL, "s", "forest: + graph, agg."),
            ("rf", "AF+graph+agg+topo", style.BLUE, "^", "forest: + topology"),
            ("graph", "GCN", style.ROSE, "D", "GCN")]
    a = ax[0]
    a.axvspan(SHUTDOWN - 0.5, 49.5, color=style.LIGHT, alpha=0.45, lw=0, zorder=0)
    for m, k, c, mk, lab in show:
        d = bystep[(bystep.model == m) & (bystep.features == k)]
        a.plot(d.step, d.f1, "-", marker=mk, ms=2.6, lw=0.9, color=c, label=lab, zorder=3)
    a.text(SHUTDOWN, 0.97, "after the dark-market\nshutdown (step 43)", fontsize=7, color=style.INK, va="top")
    a.set_xlabel("test time step")
    a.set_ylabel("illicit F1")
    a.set_ylim(-0.02, 1.02)
    a.set_xlim(34.5, 49.5)
    a.set_xticks(range(35, 50, 2))
    style.label(a, "a", "illicit F1 by test time step")
    a.legend(loc="center right", bbox_to_anchor=(1.0, 0.58), borderaxespad=0.3, handlelength=1.4)
    a.grid(alpha=0.6)
    a.set_axisbelow(True)
    names = [("LF", "local features (LF)"), ("LF+graph", "LF + graph"), ("LF+graph+topo", "LF + graph + topology"),
             ("AF", "all features (AF)"), ("AF+graph+agg", "AF + graph + aggregation"),
             ("AF+graph+agg+topo", "AF + graph + agg. + topology"), ("AF+graph+agg+cloud", "AF + graph + agg. + cloud"),
             ("graph", "graph only"), ("topo", "topology only"), ("geo", "edge lengths only"),
             ("graph+topo", "graph + topology"), ("graph+geo", "graph + edge lengths")]
    y, pos = [], 0.0
    for n, _ in names:
        if n == "graph":
            pos += 0.8
        y.append(pos)
        pos += 1
    y = -np.array(y)
    a = ax[1]
    for extra, ls, lab in (("GCN", "--", "GCN (AF, full graph)"), ("SGC", ":", "SGC (AF, full graph)")):
        a.axvline(summary["graph"][extra]["ap"], color=style.ROSE, lw=0.8, ls=ls, label=lab, zorder=1)
    for model, off, mk, lab in (("rf", 0.15, "o", "random forest"), ("hgb", -0.15, "D", "gradient boosting")):
        for (n, _), yy in zip(names, y):
            col = style.BLUE if ("topo" in n or "cloud" in n) else (style.TEAL if "geo" in n else style.GOLD)
            a.scatter(summary[model][n]["ap"], yy + off, color=col, marker=mk, s=16 if mk == "o" else 11, lw=0,
                      zorder=3)
        a.scatter([], [], color=style.INK, marker=mk, s=16 if mk == "o" else 11, lw=0, label=lab)
    a.set_yticks(y)
    a.set_yticklabels([l for _, l in names])
    a.tick_params(axis="y", length=0)
    a.set_xlim(0, 0.85)
    a.set_xlabel("average precision, test steps 35--49".replace("--", "\u2013"))
    style.label(a, "b", "average precision by feature set")
    a.legend(loc="lower right", borderaxespad=0.2)
    a.grid(alpha=0.6, axis="x")
    a.set_axisbelow(True)
    fig.savefig(FIG / "elliptic.pdf")
    plt.close(fig)


if __name__ == "__main__":
    import sys
    if "--figure" in sys.argv:
        figure()
    elif "--matched" in sys.argv:
        matched()
    else:
        main()
