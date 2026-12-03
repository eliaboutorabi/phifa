"""Study 5, models: nested feature ladders with LightGBM on a temporal 60/20/20 edge split.

Protocol. Transactions are ordered in time; the first 60% train, the next 20% validate, the last
20% test. Features come from aml_features.py (causal protocol: each block is scored at its end,
seeing the last three blocks). LightGBM with fixed hyper-parameters is trained on all laundering
and a 10% random sample of the other training transactions (same sample for every feature set and
seed), with early stopping on the average precision of all validation laundering and a 10% sample of
the other validation transactions; the decision threshold maximises F1 on the full validation set,
with predictions averaged over seeds. Test predictions are averaged over
SEEDS seeds. Metrics: average precision (AP) and F1 of the laundering class on the test set.

Uncertainty. A stratified cluster bootstrap (1,000 draws) resamples laundering *schemes* (weakly
connected components of the laundering transactions of the test period) and time buckets of
normal transactions (48 buckets over the test period), so that the transactions of one scheme,
which are strongly dependent, enter or leave together.

Experiments per dataset:
  ladder  RAW -> +DEG -> +FLOW -> +CYC (exact cycles, temporal cycles, parallel paths, reciprocity)
          -> +CYC+TOPO; and +TOPO, +HODGE and +SCC in place of CYC, +CYC+HODGE, +CYC+SCC; and
          RAW+CYC, RAW+TOPO (structure without degrees: is it informative on its own?).
  hp      the key sets again with a second hyper-parameter set.
  null    CYC and TOPO recomputed on a degree-preserving rewired graph.
  stress  models trained on the clean graph, tested on a test period in which every laundering
          transaction is routed through a fresh mule account.
  centered the key sets in the transductive protocol (lifetime degrees, centered windows).
  strata  AP and recall on laundering that lies on a directed cycle (endpoints in one strongly
          connected component of the hub-free window graph) and on the rest, each against all
          normal transactions; also for the stress test.
  ens     the headline comparison. With one fixed hyper-parameter set and three seeds, differences
          between feature sets of a few points of AP change sign with the hyper-parameters (on
          AMLworld: -0.06 under A, +0.02 under B for +CYC over +FLOW), so the paired bootstrap,
          which holds the fitted models fixed, understates the uncertainty. For +FLOW, +CYC, +TOPO
          and +CYC+TOPO we therefore fit, under each hyper-parameter set, REPS replicates (each its
          own negative sample of the training period) of SEEDS seeds, keep the hyper-parameter set
          with the higher validation AP of the averaged ensemble, and compare the ensembles. The
          spread of the per-replicate differences is reported as the training variance. The null
          (rewired CYC and TOPO), the stress test and the cycle strata are repeated with the
          ensembles (the null uses the hyper-parameters chosen for the clean set).
  lenfree the topology block split into the features that survive an inserted intermediary (Hodge
          shares, same-component flag) and the two that do not (component size, return distance),
          clean and mule-split test periods (results/aml_lenfree.json; a second external review).
  pair    the same ensemble for +PAIR, the base plus one pairwise feature (2-cycles through the
          pair: did the payee pay the payer back?), to ask whether a gain on cyclic laundering is
          more than reciprocity.
On AMLworld, recall is also broken down by the generator's laundering typology.

Writes data/cache/aml/<dataset>_models.json (results/aml.json is assembled by aml_report.py).
Usage: python3 aml_models.py amlworld|transxion [--only ladder,strata,hp,null,stress,centered,ens,pair,lenfree]
       python3 aml_models.py amlworld|transxion --only overlap   (adds pair_overlap to aml_lenfree.json)
"""
from __future__ import annotations

import argparse
import json
import re
import time
from pathlib import Path

import lightgbm as lgb
import networkx as nx
import numpy as np
import pandas as pd
from sklearn.metrics import average_precision_score, f1_score, precision_recall_curve

from aml_features import CACHE, DATA, GROUPS, blocks_of, cache_name, load, split_hops

ROOT = Path(__file__).resolve().parents[1]
SEEDS = int(__import__("os").environ.get("AML_SEEDS", 5))
REPS = int(__import__("os").environ.get("AML_REPS", 4))
B = 1000
NEG_RATE = 0.1

HODGE = [c for c in GROUPS["TOPO"] if c.startswith("hodge")]
SCC = [c for c in GROUPS["TOPO"] if not c.startswith("hodge")]
BASE = GROUPS["RAW"] + GROUPS["DEG"] + GROUPS["FLOW"]

LADDER = {
    "RAW": GROUPS["RAW"],
    "+DEG": GROUPS["RAW"] + GROUPS["DEG"],
    "+FLOW": BASE,
    "+CYC": BASE + GROUPS["CYC"],
    "+CYC+TOPO": BASE + GROUPS["CYC"] + GROUPS["TOPO"],
    "+TOPO": BASE + GROUPS["TOPO"],
    "+HODGE": BASE + HODGE,
    "+SCC": BASE + SCC,
    "+CYC+HODGE": BASE + GROUPS["CYC"] + HODGE,
    "+CYC+SCC": BASE + GROUPS["CYC"] + SCC,
    "RAW+CYC": GROUPS["RAW"] + GROUPS["CYC"],
    "RAW+TOPO": GROUPS["RAW"] + GROUPS["TOPO"],
    "+PAIR": BASE + ["cyc2"],       # base + one pairwise feature: did the payee pay the payer back?
}
KEY = ["+FLOW", "+CYC", "+TOPO", "+CYC+TOPO"]
PAIRS = [("+DEG", "+FLOW"), ("+FLOW", "+CYC"), ("+FLOW", "+TOPO"), ("+CYC", "+TOPO"),
         ("+CYC", "+CYC+TOPO"), ("+FLOW", "+HODGE"), ("+FLOW", "+SCC"), ("+CYC", "+CYC+HODGE"),
         ("+CYC", "+CYC+SCC"), ("RAW", "+DEG"), ("RAW", "RAW+CYC"), ("RAW", "RAW+TOPO")]

HP = {
    "A": dict(objective="binary", learning_rate=0.1, num_leaves=63, min_child_samples=50,
              subsample=0.8, subsample_freq=1, colsample_bytree=0.8, reg_lambda=1.0,
              n_estimators=1000, verbose=-1, n_jobs=4),
    "B": dict(objective="binary", learning_rate=0.05, num_leaves=31, min_child_samples=20,
              subsample=0.7, subsample_freq=1, colsample_bytree=0.6, reg_lambda=5.0,
              n_estimators=2000, verbose=-1, n_jobs=4),
}


def split_index(n: int):
    a, b = int(0.6 * n), int(0.8 * n)
    return np.arange(a), np.arange(a, b), np.arange(b, n)


def train_rows(y: np.ndarray, tr: np.ndarray, seed: int = 12345) -> np.ndarray:
    rng = np.random.default_rng(seed)
    neg = tr[y[tr] == 0]
    keep = neg[rng.random(len(neg)) < NEG_RATE]
    return np.sort(np.r_[tr[y[tr] == 1], keep])


def best_threshold(y, p):
    pr, rc, th = precision_recall_curve(y, p)
    f = 2 * pr * rc / np.maximum(pr + rc, 1e-12)
    return float(th[np.nanargmax(f[:-1])])


def fit_set(F: pd.DataFrame, cols: list, trs, va, hp="A"):
    y = F.y.values
    X = F[cols].astype(np.float32)
    vas = train_rows(y, va, seed=54321)       # early stopping: all validation laundering + 10% of the rest
    ms = []
    for s in range(SEEDS):
        m = lgb.LGBMClassifier(**HP[hp], random_state=s)
        m.fit(X.iloc[trs], y[trs], eval_set=[(X.iloc[vas], y[vas])], eval_metric="average_precision",
              callbacks=[lgb.early_stopping(50 if hp == "A" else 100, verbose=False)])
        ms.append(m)
    pv = np.mean([m.predict_proba(X.iloc[va])[:, 1] for m in ms], 0)
    return ms, best_threshold(y[va], pv)


def predict(ms, X):
    return np.mean([m.predict_proba(X.astype(np.float32))[:, 1] for m in ms], 0)


def metrics(y, p, th):
    hit = p >= th
    return {"ap": float(average_precision_score(y, p)), "f1": float(f1_score(y, hit)),
            "recall": float(hit[y == 1].mean()), "precision": float(y[hit].mean()) if hit.any() else 0.0,
            "threshold": th}


# ---------------------------------------------------------------- cluster bootstrap

def clusters(df_te: pd.DataFrame, n_buckets: int = 48):
    """Cluster id per test row: laundering schemes (weak components of the laundering edges) for
    positives, time buckets for the rest. Returns ids and a positive/negative flag per cluster."""
    y = df_te.y.values
    G = nx.Graph()
    pos = np.flatnonzero(y == 1)
    G.add_edges_from(zip(df_te.src.values[pos], df_te.dst.values[pos]))
    comp = {}
    for i, c in enumerate(nx.connected_components(G)):
        for x in c:
            comp[x] = i
    cid = np.empty(len(y), dtype=np.int64)
    cid[pos] = [comp[s] for s in df_te.src.values[pos]]
    npos = len(set(comp.values()))
    tsec = (df_te.t - df_te.t.iloc[0]).dt.total_seconds().values
    bucket = np.minimum((tsec / (tsec.max() + 1) * n_buckets).astype(int), n_buckets - 1)
    neg = y == 0
    cid[neg] = npos + bucket[neg]
    is_pos = np.r_[np.ones(npos, bool), np.zeros(n_buckets, bool)]
    return cid, is_pos


def weighted_ap_sorted(ys, ws):
    """Average precision with row weights; ys, ws already in order of decreasing score."""
    tp = np.cumsum(ws * ys)
    tot = tp[-1]
    if tot <= 0:
        return np.nan
    prec = tp / np.maximum(np.cumsum(ws), 1e-12)
    return float(np.sum(ws * ys * prec) / tot)


def weighted_f1(y, hit, w):
    tp = np.sum(w * y * hit)
    fp = np.sum(w * (1 - y) * hit)
    fn = np.sum(w * y * (1 - hit))
    return float(2 * tp / max(2 * tp + fp + fn, 1e-12))


def _draw_weights(rng, cid, is_pos):
    P, N = np.flatnonzero(is_pos), np.flatnonzero(~is_pos)
    cnt = np.bincount(np.r_[rng.choice(P, len(P)), rng.choice(N, len(N))], minlength=len(is_pos))
    return cnt[cid].astype(float)


def bootstrap_pairs(y, preds: dict, ths: dict, pairs, cid, is_pos, seed=0):
    rng = np.random.default_rng(seed)
    names = sorted({x for pr in pairs for x in pr})
    order = {k: np.argsort(-preds[k], kind="stable") for k in names}
    ysort = {k: y[order[k]].astype(float) for k in names}
    hits = {k: (preds[k] >= ths[k]).astype(float) for k in names}
    yf = y.astype(float)
    draws = {f"{a} -> {b}": {"ap": [], "f1": []} for a, b in pairs}
    for _ in range(B):
        w = _draw_weights(rng, cid, is_pos)
        val = {k: (weighted_ap_sorted(ysort[k], w[order[k]]), weighted_f1(yf, hits[k], w)) for k in names}
        for a, b in pairs:
            draws[f"{a} -> {b}"]["ap"].append(val[b][0] - val[a][0])
            draws[f"{a} -> {b}"]["f1"].append(val[b][1] - val[a][1])
    out = {}
    for a, b in pairs:
        k = f"{a} -> {b}"
        dap, df1 = np.array(draws[k]["ap"]), np.array(draws[k]["f1"])
        out[k] = {"d_ap": float(average_precision_score(y, preds[b]) - average_precision_score(y, preds[a])),
                  "d_ap_ci": [float(np.nanpercentile(dap, 2.5)), float(np.nanpercentile(dap, 97.5))],
                  "d_f1": float(f1_score(y, preds[b] >= ths[b]) - f1_score(y, preds[a] >= ths[a])),
                  "d_f1_ci": [float(np.nanpercentile(df1, 2.5)), float(np.nanpercentile(df1, 97.5))],
                  "p_ap_le0": float(np.nanmean(dap <= 0))}
    return out


def ap_ci(y, p, cid, is_pos, seed=1, draws=1000):
    rng = np.random.default_rng(seed)
    o = np.argsort(-p, kind="stable")
    ys = y[o].astype(float)
    v = [weighted_ap_sorted(ys, _draw_weights(rng, cid, is_pos)[o]) for _ in range(draws)]
    return [float(np.nanpercentile(v, 2.5)), float(np.nanpercentile(v, 97.5))]


def subset_clusters(cid, is_pos, sel):
    """Cluster ids and flags restricted to the rows in `sel`, renumbered."""
    u, c = np.unique(cid[sel], return_inverse=True)
    return c, is_pos[u]


def strata_report(y, preds, ths, strata, cid, is_pos, pairs):
    """AP and recall of each feature set on the laundering of each stratum against all normal
    transactions, with cluster-bootstrap intervals for the paired differences."""
    out = {}
    for sname, m in strata.items():
        sel = (y == 0) | m
        ys = y[sel]
        c, ip = subset_clusters(cid, is_pos, sel)
        e = {"n_pos": int(ys.sum()), "schemes": int(ip.sum())}
        for k, p in preds.items():
            e[k] = {"ap": float(average_precision_score(ys, p[sel])), "recall": float((p[sel][ys == 1] >= ths[k]).mean()),
                    "ap_ci": ap_ci(ys, p[sel], c, ip)}
        e["pairs"] = bootstrap_pairs(ys, {k: p[sel] for k, p in preds.items()}, ths, pairs, c, ip)
        out[sname] = e
        print(f"  stratum {sname:8s} n_pos {e['n_pos']:5d} " + "  ".join(f"{k} {e[k]['ap']:.3f}" for k in preds)
              + "  | " + "  ".join(f"{k} {v['d_ap']:+.3f} [{v['d_ap_ci'][0]:+.3f}, {v['d_ap_ci'][1]:+.3f}]"
                                   for k, v in e["pairs"].items()), flush=True)
    return out


def fit_replicates(F, cols, y, tr, va, hp, reps=None):
    """REPS replicates x SEEDS seeds of one feature set under one hyper-parameter set; replicate r
    trains on all training laundering and its own 10% sample of the other training rows."""
    reps = REPS if reps is None else reps
    X = F[cols].astype(np.float32)
    vas = train_rows(y, va, seed=54321)
    out = []
    for r in range(reps):
        trs = train_rows(y, tr, seed=1000 + r)
        ms = []
        for s in range(SEEDS):
            m = lgb.LGBMClassifier(**HP[hp], random_state=100 * r + s)
            m.fit(X.iloc[trs], y[trs], eval_set=[(X.iloc[vas], y[vas])], eval_metric="average_precision",
                  callbacks=[lgb.early_stopping(50 if hp == "A" else 100, verbose=False)])
            ms.append(m)
        out.append(ms)
    return out


def rep_predict(reps, X):
    """Per-replicate predictions (mean over seeds), shape (reps, n)."""
    Xf = X.astype(np.float32)
    return np.array([np.mean([m.predict_proba(Xf)[:, 1] for m in ms], 0) for ms in reps])


STRATA_SETS = ["+FLOW", "+CYC", "+TOPO", "+CYC+TOPO"]
STRATA_PAIRS = [("+FLOW", "+CYC"), ("+FLOW", "+TOPO"), ("+FLOW", "+CYC+TOPO")]


# ---------------------------------------------------------------- typology (AMLworld)

def amlworld_typology(df: pd.DataFrame) -> np.ndarray:
    """Typology of each laundering transaction from HI-Small_Patterns.txt ('NONE' otherwise)."""
    txt = (DATA / "amlworld" / "HI-Small_Patterns.txt").read_text()
    rows = []
    for t, body in re.findall(r"BEGIN LAUNDERING ATTEMPT - ([A-Z\-]+)[^\n]*\n(.*?)END LAUNDERING", txt, re.S):
        for line in body.strip().split("\n"):
            p = line.split(",")
            rows.append((pd.Timestamp(p[0]), p[1] + "_" + p[2], p[3] + "_" + p[4], float(p[7]), t))
    pat = pd.DataFrame(rows, columns=["t", "src", "dst", "amt", "typ"]).drop_duplicates(["t", "src", "dst", "amt"])
    key = df[["t", "src", "dst", "amt_paid"]].rename(columns={"amt_paid": "amt"})
    m = key.merge(pat, on=["t", "src", "dst", "amt"], how="left")
    assert len(m) == len(df)
    typ = m.typ.fillna("NONE").values.astype(object)
    typ[df.y.values == 0] = "LICIT"
    return typ


# ---------------------------------------------------------------- main

def run(dataset: str, only: set):
    t0 = time.time()
    df = load(dataset)
    F = pd.read_parquet(cache_name(dataset, "past", "none"))
    assert len(F) == len(df) and (F.y.values == df.y.values).all()
    y = F.y.values
    tr, va, te = split_index(len(F))
    trs = train_rows(y, tr)
    cid, is_pos = clusters(df.iloc[te].reset_index(drop=True))
    res = {"n": len(F), "n_pos": int(y.sum()), "train_pos": int(y[tr].sum()), "val_pos": int(y[va].sum()),
           "test_pos": int(y[te].sum()), "n_test": int(len(te)), "test_schemes": int(is_pos.sum()),
           "train_rows_used": int(len(trs)), "split_times": [str(F.t.iloc[0]), str(F.t.iloc[tr[-1]]),
                                                              str(F.t.iloc[va[-1]]), str(F.t.iloc[-1])],
           "features": GROUPS, "seeds": SEEDS, "neg_rate": NEG_RATE}
    out_path = CACHE / f"{dataset}_models.json"
    if out_path.exists():
        old = json.loads(out_path.read_text())
        res = old | res
    preds, ths, models = {}, {}, {}

    # where the topology is: share of test transactions with each structure, by class
    Ft = F.iloc[te]
    yt = Ft.y.values == 1
    marks = {"on a cycle of length <= 5": (Ft[["cyc2", "cyc3", "cyc4", "cyc5"]].sum(1) > 0).values,
             "on a temporal cycle": (Ft.tcyc > 0).values,
             "endpoints in one SCC": (Ft.scc_same > 0).values,
             "parallel path of length 2 or 3": ((Ft.par2 + Ft.par3) > 0).values,
             "Hodge circulation share > 0.5": (Ft.hodge_edge_share > 0.5).values,
             "touches a hub": ((Ft.src_hub + Ft.dst_hub) > 0).values}
    res["coverage"] = {k: {"laundering": float(v[yt].mean()), "normal": float(v[~yt].mean())}
                       for k, v in marks.items()}
    print(json.dumps(res["coverage"]), flush=True)

    if "ladder" in only:
        res["ladder"] = {}
        for name, cols in LADDER.items():
            models[name], ths[name] = fit_set(F, cols, trs, va)
            preds[name] = predict(models[name], F[cols].iloc[te])
            res["ladder"][name] = metrics(y[te], preds[name], ths[name]) | {
                "n_features": len(cols), "ap_ci": ap_ci(y[te], preds[name], cid, is_pos)}
            print(f"{dataset:10s} {name:12s} AP {res['ladder'][name]['ap']:.3f} {res['ladder'][name]['ap_ci']} "
                  f"F1 {res['ladder'][name]['f1']:.3f}  ({time.time() - t0:.0f}s)", flush=True)
        res["pairs"] = bootstrap_pairs(y[te], preds, ths, PAIRS, cid, is_pos)
        for k, v in res["pairs"].items():
            print(f"  {k:22s} dAP {v['d_ap']:+.3f} [{v['d_ap_ci'][0]:+.3f}, {v['d_ap_ci'][1]:+.3f}]  "
                  f"dF1 {v['d_f1']:+.3f} [{v['d_f1_ci'][0]:+.3f}, {v['d_f1_ci'][1]:+.3f}]", flush=True)
        m = models["+CYC+TOPO"][0]
        gain = pd.Series(m.booster_.feature_importance("gain"), index=LADDER["+CYC+TOPO"])
        res["gain_share"] = {g: float(gain[GROUPS[g]].sum() / gain.sum()) for g in GROUPS}
        res["gain_top"] = {k: float(v / gain.sum()) for k, v in gain.sort_values(ascending=False).head(15).items()}
        np.savez_compressed(CACHE / f"{dataset}_preds.npz", **preds)
        out_path.write_text(json.dumps(res, indent=1))
        if dataset == "amlworld":
            typ = amlworld_typology(df)[te]
            res["typology"] = {}
            for name in KEY:
                hit = preds[name] >= ths[name]
                res["typology"][name] = {t: {"n": int((typ == t).sum()), "recall": float(hit[typ == t].mean())}
                                         for t in sorted(set(typ) - {"LICIT"})}
            print(json.dumps(res["typology"]), flush=True)

    if "hp" in only:
        res["hp_B"] = {}
        pb, tb = {}, {}
        for name in KEY:
            ms, tb[name] = fit_set(F, LADDER[name], trs, va, hp="B")
            pb[name] = predict(ms, F[LADDER[name]].iloc[te])
            res["hp_B"][name] = metrics(y[te], pb[name], tb[name])
            print(f"  hp B {name:12s} {res['hp_B'][name]}", flush=True)
        res["hp_B_pairs"] = bootstrap_pairs(y[te], pb, tb, [("+FLOW", "+CYC"), ("+FLOW", "+TOPO"),
                                                             ("+CYC", "+CYC+TOPO")], cid, is_pos)
        print(f"  hp B pairs {res['hp_B_pairs']}", flush=True)

    if "null" in only:
        R = pd.read_parquet(cache_name(dataset, "past", "rewire"))
        res["null"] = {}
        pn, tn = {}, {}
        for name in ["+FLOW", "+CYC", "+TOPO", "+CYC+TOPO"]:
            if name == "+FLOW" and name in preds:           # unchanged by rewiring: reuse
                pn[name], tn[name] = preds[name], ths[name]
            else:
                src = F if name == "+FLOW" else R
                ms, tn[name] = fit_set(src, LADDER[name], trs, va)
                pn[name] = predict(ms, src[LADDER[name]].iloc[te])
            res["null"][name] = metrics(y[te], pn[name], tn[name])
            print(f"  null {name:12s} {res['null'][name]}", flush=True)
        res["null_pairs"] = bootstrap_pairs(y[te], pn, tn, [("+FLOW", "+CYC"), ("+FLOW", "+TOPO"),
                                                             ("+FLOW", "+CYC+TOPO")], cid, is_pos)
        print(f"  null pairs {res['null_pairs']}", flush=True)

    if "stress" in only:
        S = pd.read_parquet(cache_name(dataset, "past", "split"))
        St = S[S.is_test.values]
        ys = St.y.values
        df2 = split_hops(df, te[0])
        assert (df2.y.values == S.y.values).all()
        cid2, is_pos2 = clusters(df2[S.is_test.values].reset_index(drop=True))
        res["stress"] = {"test_pos": int(ys.sum()), "n_test": int(len(St))}
        ps = {}
        for name in KEY:
            if name not in models:
                models[name], ths[name] = fit_set(F, LADDER[name], trs, va)
            ps[name] = predict(models[name], St[LADDER[name]])
            res["stress"][name] = metrics(ys, ps[name], ths[name]) | {"ap_ci": ap_ci(ys, ps[name], cid2, is_pos2)}
            print(f"  stress {name:12s} {res['stress'][name]}", flush=True)
        cyc_s = (St.scc_same.values > 0) & (ys == 1)
        res["stress_strata"] = strata_report(ys, {k: ps[k] for k in STRATA_SETS}, ths,
                                             {"cyclic": cyc_s, "acyclic": (ys == 1) & ~cyc_s},
                                             cid2, is_pos2, STRATA_PAIRS)
        res["stress_coverage"] = {"endpoints in one SCC": float((St.scc_same.values[ys == 1] > 0).mean()),
                                  "on a cycle of length <= 5": float((St[["cyc2", "cyc3", "cyc4", "cyc5"]].values[ys == 1].sum(1) > 0).mean())}
        print(f"  stress coverage {res['stress_coverage']}", flush=True)

    if "strata" in only:
        # laundering on a directed cycle (its endpoints in one strongly connected component of the
        # hub-free window graph, any length) against the rest; label-free, defined before fitting
        P = np.load(CACHE / f"{dataset}_preds.npz")
        Ft = F.iloc[te]
        cyc = (Ft.scc_same.values > 0) & (y[te] == 1)
        res["strata"] = strata_report(y[te], {k: P[k] for k in STRATA_SETS},
                                      {k: res["ladder"][k]["threshold"] for k in STRATA_SETS},
                                      {"cyclic": cyc, "acyclic": (y[te] == 1) & ~cyc}, cid, is_pos, STRATA_PAIRS)

    if "centered" in only:
        C = pd.read_parquet(cache_name(dataset, "centered", "none"))
        res["centered"] = {}
        pc, tc = {}, {}
        for name in KEY:
            ms, tc[name] = fit_set(C, LADDER[name], trs, va)
            pc[name] = predict(ms, C[LADDER[name]].iloc[te])
            res["centered"][name] = metrics(y[te], pc[name], tc[name])
            print(f"  centered {name:12s} {res['centered'][name]}", flush=True)
        res["centered_pairs"] = bootstrap_pairs(y[te], pc, tc, [("+FLOW", "+CYC"), ("+FLOW", "+TOPO"),
                                                                 ("+CYC", "+CYC+TOPO")], cid, is_pos)
        print(f"  centered pairs {res['centered_pairs']}", flush=True)

    if "ens" in only:
        E = {"reps": REPS, "seeds": SEEDS, "ladder": {}}
        pe, te_rep, th_e, chosen, fits = {}, {}, {}, {}, {}
        for name in STRATA_SETS:
            cols = LADDER[name]
            best = None
            for hp in HP:
                reps_ = fit_replicates(F, cols, y, tr, va, hp)
                pv = rep_predict(reps_, F[cols].iloc[va]).mean(0)
                vap = float(average_precision_score(y[va], pv))
                E.setdefault("val_ap", {}).setdefault(name, {})[hp] = vap
                if best is None or vap > best[0]:
                    best = (vap, hp, reps_, pv)
            _, chosen[name], fits[name], pv = best
            th_e[name] = best_threshold(y[va], pv)
            te_rep[name] = rep_predict(fits[name], F[cols].iloc[te])
            pe[name] = te_rep[name].mean(0)
            E["ladder"][name] = metrics(y[te], pe[name], th_e[name]) | {
                "hp": chosen[name], "ap_ci": ap_ci(y[te], pe[name], cid, is_pos),
                "rep_ap": [float(average_precision_score(y[te], q)) for q in te_rep[name]]}
            print(f"  ens {name:10s} hp {chosen[name]} val AP {E['val_ap'][name]}  test AP {E['ladder'][name]['ap']:.3f} "
                  f"{E['ladder'][name]['ap_ci']}  F1 {E['ladder'][name]['f1']:.3f}  replicates "
                  f"{np.round(E['ladder'][name]['rep_ap'], 3)}  ({time.time() - t0:.0f}s)", flush=True)
        ens_pairs = [("+FLOW", "+CYC"), ("+FLOW", "+TOPO"), ("+FLOW", "+CYC+TOPO"), ("+CYC", "+CYC+TOPO")]
        E["pairs"] = bootstrap_pairs(y[te], pe, th_e, ens_pairs, cid, is_pos)
        for a, b in ens_pairs:
            d = np.array(E["ladder"][b]["rep_ap"]) - np.array(E["ladder"][a]["rep_ap"])
            E["pairs"][f"{a} -> {b}"] |= {"rep_d_ap": d.tolist(), "rep_d_ap_sd": float(d.std(ddof=1))}
            v = E["pairs"][f"{a} -> {b}"]
            print(f"  ens {a} -> {b}: dAP {v['d_ap']:+.3f} [{v['d_ap_ci'][0]:+.3f}, {v['d_ap_ci'][1]:+.3f}]  "
                  f"dF1 {v['d_f1']:+.3f} [{v['d_f1_ci'][0]:+.3f}, {v['d_f1_ci'][1]:+.3f}]  replicate dAP "
                  f"{np.round(d, 3)}", flush=True)
        # cycle strata on the clean test period
        cyc = (F.scc_same.values[te] > 0) & (y[te] == 1)
        E["strata"] = strata_report(y[te], pe, th_e, {"cyclic": cyc, "acyclic": (y[te] == 1) & ~cyc},
                                    cid, is_pos, STRATA_PAIRS)
        # null: CYC and TOPO from the rewired graph, hyper-parameters as chosen for the clean set
        R = pd.read_parquet(cache_name(dataset, "past", "rewire"))
        pn, thn = {"+FLOW": pe["+FLOW"]}, {"+FLOW": th_e["+FLOW"]}
        E["null"] = {}
        for name in ["+CYC", "+TOPO", "+CYC+TOPO"]:
            reps_ = fit_replicates(R, LADDER[name], y, tr, va, chosen[name])
            thn[name] = best_threshold(y[va], rep_predict(reps_, R[LADDER[name]].iloc[va]).mean(0))
            pn[name] = rep_predict(reps_, R[LADDER[name]].iloc[te]).mean(0)
            E["null"][name] = metrics(y[te], pn[name], thn[name]) | {"ap_ci": ap_ci(y[te], pn[name], cid, is_pos)}
            print(f"  ens null {name:10s} AP {E['null'][name]['ap']:.3f}", flush=True)
        E["null_pairs"] = bootstrap_pairs(y[te], pn, thn, STRATA_PAIRS, cid, is_pos)
        print(f"  ens null pairs " + "  ".join(f"{k} {v['d_ap']:+.3f} [{v['d_ap_ci'][0]:+.3f}, {v['d_ap_ci'][1]:+.3f}]"
                                                 for k, v in E["null_pairs"].items()), flush=True)
        del R
        # stress: the clean ensembles on the mule-split test period
        S = pd.read_parquet(cache_name(dataset, "past", "split"))
        St = S[S.is_test.values]
        ys = St.y.values
        df2 = split_hops(df, te[0])
        assert (df2.y.values == S.y.values).all()
        cid2, is_pos2 = clusters(df2[S.is_test.values].reset_index(drop=True))
        ps = {name: rep_predict(fits[name], St[LADDER[name]]).mean(0) for name in STRATA_SETS}
        E["stress"] = {"test_pos": int(ys.sum()), "n_test": int(len(St))}
        for name in STRATA_SETS:
            E["stress"][name] = metrics(ys, ps[name], th_e[name]) | {"ap_ci": ap_ci(ys, ps[name], cid2, is_pos2)}
            print(f"  ens stress {name:10s} AP {E['stress'][name]['ap']:.3f} {E['stress'][name]['ap_ci']}", flush=True)
        E["stress_pairs"] = bootstrap_pairs(ys, ps, th_e, STRATA_PAIRS, cid2, is_pos2)
        cyc_s = (St.scc_same.values > 0) & (ys == 1)
        E["stress_strata"] = strata_report(ys, ps, th_e, {"cyclic": cyc_s, "acyclic": (ys == 1) & ~cyc_s},
                                           cid2, is_pos2, STRATA_PAIRS)
        E["stress_coverage"] = {"endpoints in one SCC": float((St.scc_same.values[ys == 1] > 0).mean()),
                                "on a cycle of length <= 5": float((St[["cyc2", "cyc3", "cyc4", "cyc5"]].values[ys == 1].sum(1) > 0).mean())}
        if dataset == "amlworld":
            typ = amlworld_typology(df)[te]
            E["typology"] = {name: {t: {"n": int((typ == t).sum()), "recall": float((pe[name] >= th_e[name])[typ == t].mean())}
                                    for t in sorted(set(typ) - {"LICIT"})} for name in STRATA_SETS}
        np.savez_compressed(CACHE / f"{dataset}_ens_preds.npz", **{k.replace("+", "p"): v for k, v in pe.items()})
        res["ens"] = E

    if "pair" in only:
        # Is the gain on cyclic laundering more than reciprocity? +PAIR adds to the base a single
        # pairwise feature, the number of 2-cycles through the pair (whether the payee paid the payer
        # back in the window); same ensemble protocol as "ens", compared with its stored predictions.
        E = res["ens"]
        P = np.load(CACHE / f"{dataset}_ens_preds.npz")
        pe = {k: P[k.replace("+", "p")] for k in STRATA_SETS}
        th_e = {k: E["ladder"][k]["threshold"] for k in STRATA_SETS}
        cols = LADDER["+PAIR"]
        best = None
        for hp in HP:
            reps_ = fit_replicates(F, cols, y, tr, va, hp)
            pv = rep_predict(reps_, F[cols].iloc[va]).mean(0)
            vap = float(average_precision_score(y[va], pv))
            E["val_ap"]["+PAIR"] = E["val_ap"].get("+PAIR", {}) | {hp: vap}
            if best is None or vap > best[0]:
                best = (vap, hp, reps_, pv)
        _, hp_, reps_, pv = best
        th_e["+PAIR"] = best_threshold(y[va], pv)
        rp = rep_predict(reps_, F[cols].iloc[te])
        pe["+PAIR"] = rp.mean(0)
        E["ladder"]["+PAIR"] = metrics(y[te], pe["+PAIR"], th_e["+PAIR"]) | {
            "hp": hp_, "ap_ci": ap_ci(y[te], pe["+PAIR"], cid, is_pos),
            "rep_ap": [float(average_precision_score(y[te], q)) for q in rp]}
        print(f"  ens +PAIR hp {hp_} test AP {E['ladder']['+PAIR']['ap']:.3f} {E['ladder']['+PAIR']['ap_ci']}", flush=True)
        pp = [("+FLOW", "+PAIR"), ("+PAIR", "+CYC"), ("+PAIR", "+TOPO"), ("+PAIR", "+CYC+TOPO")]
        E["pair_pairs"] = bootstrap_pairs(y[te], pe, th_e, pp, cid, is_pos)
        cyc = (F.scc_same.values[te] > 0) & (y[te] == 1)
        E["pair_strata"] = strata_report(y[te], pe, th_e, {"cyclic": cyc, "acyclic": (y[te] == 1) & ~cyc},
                                         cid, is_pos, pp)
        np.savez_compressed(CACHE / f"{dataset}_ens_preds.npz", **{k.replace("+", "p"): v for k, v in pe.items()})
        res["ens"] = E

    if "lenfree" in only:
        lenfree(dataset, df, F, y, tr, va, te, cid, is_pos, t0)
        return

    out_path.write_text(json.dumps(res, indent=1))
    print(f"done {time.time() - t0:.0f}s", flush=True)


# the topology block split by what an inserted intermediary does to each feature: the Hodge shares
# and the same-component flag do not depend on the length of a ring; the size of the component and
# the return distance double when every transfer of a ring is routed through a pass-through account
LENFREE = {"+FLOW": BASE, "+TOPO": BASE + GROUPS["TOPO"], "+HODGE": BASE + HODGE,
           "+HODGE+SCC1": BASE + HODGE + ["scc_same"]}


def lenfree(dataset, df, F, y, tr, va, te, cid, is_pos, t0):
    """A second external review: the length-free block T bundles features that survive subdivision
    (Hodge shares, same strongly connected component) with two that do not (component size, return
    distance). Same ensemble protocol as "ens" (both hyper-parameter sets, REPS x SEEDS, the set with
    the higher validation AP), for the base, T, the Hodge shares alone, and the Hodge shares with the
    same-component flag, on the clean and on the mule-split test period. Also: how the Hodge features
    see round trips, whose opposite flows cancel in the net pair flow. Writes results/aml_lenfree.json
    (one entry per data set; +FLOW and +TOPO repeat the published ensembles as a check)."""
    from sklearn.metrics import roc_auc_score
    out = {"reps": REPS, "seeds": SEEDS, "sets": {k: len(v) for k, v in LENFREE.items()}, "ladder": {}, "val_ap": {}}
    fits, th, pe = {}, {}, {}
    for name, cols in LENFREE.items():
        best = None
        for hp in HP:
            reps_ = fit_replicates(F, cols, y, tr, va, hp)
            pv = rep_predict(reps_, F[cols].iloc[va]).mean(0)
            vap = float(average_precision_score(y[va], pv))
            out["val_ap"].setdefault(name, {})[hp] = vap
            if best is None or vap > best[0]:
                best = (vap, hp, reps_, pv)
        _, hp_, fits[name], pv = best
        th[name] = best_threshold(y[va], pv)
        pe[name] = rep_predict(fits[name], F[cols].iloc[te]).mean(0)
        out["ladder"][name] = metrics(y[te], pe[name], th[name]) | {"hp": hp_, "ap_ci": ap_ci(y[te], pe[name], cid, is_pos)}
        print(f"  lenfree {name:12s} hp {hp_} AP {out['ladder'][name]['ap']:.3f}  ({time.time() - t0:.0f}s)", flush=True)
    pairs = [("+FLOW", "+TOPO"), ("+FLOW", "+HODGE"), ("+FLOW", "+HODGE+SCC1"), ("+TOPO", "+HODGE+SCC1")]
    out["pairs"] = bootstrap_pairs(y[te], pe, th, pairs, cid, is_pos)
    cyc = (F.scc_same.values[te] > 0) & (y[te] == 1)
    out["strata"] = strata_report(y[te], pe, th, {"cyclic": cyc, "acyclic": (y[te] == 1) & ~cyc}, cid, is_pos, pairs[:3])
    S = pd.read_parquet(cache_name(dataset, "past", "split"))
    St = S[S.is_test.values]
    ys = St.y.values
    df2 = split_hops(df, te[0])
    assert (df2.y.values == S.y.values).all()
    cid2, is_pos2 = clusters(df2[S.is_test.values].reset_index(drop=True))
    ps = {name: rep_predict(fits[name], St[LENFREE[name]]).mean(0) for name in LENFREE}
    out["stress"] = {"test_pos": int(ys.sum()), "n_test": int(len(St))}
    for name in LENFREE:
        out["stress"][name] = metrics(ys, ps[name], th[name]) | {"ap_ci": ap_ci(ys, ps[name], cid2, is_pos2)}
        print(f"  lenfree stress {name:12s} AP {out['stress'][name]['ap']:.3f}", flush=True)
    out["stress_pairs"] = bootstrap_pairs(ys, ps, th, pairs, cid2, is_pos2)
    cyc_s = (St.scc_same.values > 0) & (ys == 1)
    out["stress_strata"] = strata_report(ys, ps, th, {"cyclic": cyc_s, "acyclic": (ys == 1) & ~cyc_s},
                                         cid2, is_pos2, pairs[:3])
    # what the intermediaries do to each topology feature, on laundering of the clean and stressed test
    Lc, Ls = F.iloc[te][y[te] == 1], St[ys == 1]
    out["laundering_feature_medians"] = {
        c: {"clean": float(Lc[c].median()), "stressed": float(Ls[c].median()),
            "clean_cyclic": float(Lc[Lc.scc_same > 0][c].median()) if (Lc.scc_same > 0).any() else None,
            "stressed_cyclic": float(Ls[Ls.scc_same > 0][c].median()) if (Ls.scc_same > 0).any() else None}
        for c in GROUPS["TOPO"]}
    # round trips: opposite flows cancel in the net pair flow, so a balanced round trip has circulating
    # and gradient share near 0; low gradient share is how the Hodge block sees it
    Ft = F.iloc[te]
    rt = (y[te] == 1) & (Ft.ret_dist.values == 2)
    longer = (y[te] == 1) & (Ft.ret_dist.values >= 3)
    nrm = y[te] == 0
    rtb = {}
    for c in ("hodge_edge_share", "hodge_grad_share", "hodge_cnt_edge_share", "hodge_cnt_grad_share"):
        e = {"laundering_round_trip": float(np.median(Ft[c].values[rt])) if rt.any() else None,
             "laundering_longer_cycle": float(np.median(Ft[c].values[longer])) if longer.any() else None,
             "normal": float(np.median(Ft[c].values[nrm]))}
        if rt.any():
            sel = rt | nrm
            e["auc_round_trip_vs_normal_low_is_laundering"] = float(roc_auc_score(rt[sel], -Ft[c].values[sel]))
        rtb[c] = e
    out["round_trips"] = {"n": int(rt.sum()), "n_longer": int(longer.sum()), "features": rtb}
    out["pair_overlap"] = pair_overlap(df, te)
    path = ROOT / "results" / "aml_lenfree.json"
    allres = json.loads(path.read_text()) if path.exists() else {}
    allres[dataset] = out
    path.write_text(json.dumps(allres, indent=1))
    print(f"lenfree done {time.time() - t0:.0f}s", flush=True)


def pair_overlap(df: pd.DataFrame, te: np.ndarray) -> dict:
    """Share of the test period's laundering transfers whose two accounts exchange another transfer in
    the same window (blocks b-2 to b), by direction and by label. In the stress test the laundering
    transfer u -> v becomes u -> m -> v while that other traffic stays on the direct pair, so the two
    legs close a triangle with it and part of their flow becomes circulation in the Hodge
    decomposition (with unit weights, a third of each leg)."""
    b = blocks_of(df)
    s, d, lab = df.src.values, df.dst.values, df.y.values
    pa = np.where(s < d, s + "|" + d, d + "|" + s)
    idx = pd.Series(np.arange(len(df))).groupby(pa).indices
    bad = te[lab[te] == 1]
    keys = ["any_other", "same_direction_normal", "reverse_normal", "same_direction_laundering", "reverse_laundering"]
    cnt = dict.fromkeys(keys, 0)
    for i in bad:
        js = idx[pa[i]]
        js = js[(js != i) & (b[js] >= b[i] - 2) & (b[js] <= b[i])]
        if len(js) == 0:
            continue
        same = s[js] == s[i]
        cnt["any_other"] += 1
        cnt["same_direction_normal"] += bool(((lab[js] == 0) & same).any())
        cnt["reverse_normal"] += bool(((lab[js] == 0) & ~same).any())
        cnt["same_direction_laundering"] += bool(((lab[js] == 1) & same).any())
        cnt["reverse_laundering"] += bool(((lab[js] == 1) & ~same).any())
    return {"n": int(len(bad))} | {k: v / len(bad) for k, v in cnt.items()}


def overlap_only(dataset: str):
    """--only overlap: add pair_overlap to an existing results/aml_lenfree.json entry."""
    df = load(dataset)
    _, _, te = split_index(len(df))
    path = ROOT / "results" / "aml_lenfree.json"
    allres = json.loads(path.read_text())
    allres[dataset]["pair_overlap"] = pair_overlap(df, te)
    path.write_text(json.dumps(allres, indent=1))
    print(dataset, allres[dataset]["pair_overlap"], flush=True)


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("dataset")
    ap.add_argument("--only", default="ladder,strata,hp,null,stress,centered")
    a = ap.parse_args()
    if a.only == "overlap":
        overlap_only(a.dataset)
    else:
        run(a.dataset, set(a.only.split(",")))
