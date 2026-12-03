"""Study 5, models: nested feature ladders with LightGBM on a temporal 60/20/20 edge split.

Protocol. Transactions are ordered in time; the first 60% train, the next 20% validate, the last
20% test. Features come from aml_features.py (causal protocol: each block is scored at its end,
seeing the last three blocks). LightGBM with fixed hyper-parameters is trained on all laundering
and a 25% random sample of the other training transactions (same sample for every feature set and
seed), with early stopping on the full validation set's average precision; the decision threshold
maximises F1 on the validation predictions averaged over seeds. Test predictions are averaged over
SEEDS seeds. Metrics: average precision (AP) and F1 of the laundering class on the test set.

Uncertainty. A stratified cluster bootstrap (1,000 draws) resamples laundering *schemes* (weakly
connected components of the laundering transactions of the test period) and time buckets of
normal transactions (48 buckets over the test period), so that the transactions of one scheme,
which are strongly dependent, enter or leave together.

Experiments per dataset:
  ladder  RAW -> +DEG -> +FLOW -> +CYC (exact cycles, temporal cycles, parallel paths, reciprocity)
          -> +CYC+TOPO; and +TOPO, +HODGE and +SCC in place of CYC, +CYC+HODGE, +CYC+SCC.
  hp      the key sets again with a second hyper-parameter set.
  null    CYC and TOPO recomputed on a degree-preserving rewired graph.
  stress  models trained on the clean graph, tested on a test period in which every laundering
          transaction is routed through a fresh mule account.
  centered the key sets in the transductive protocol (lifetime degrees, centered windows).
On AMLworld, recall is also broken down by the generator's laundering typology.

Writes data/cache/aml/<dataset>_models.json (results/aml.json is assembled by aml_report.py).
Usage: python3 aml_models.py amlworld|transxion [--only ladder,hp,null,stress,centered]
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

from aml_features import CACHE, DATA, GROUPS, cache_name, load

ROOT = Path(__file__).resolve().parents[1]
SEEDS = int(__import__("os").environ.get("AML_SEEDS", 5))
B = 1000
NEG_RATE = 0.25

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
}
KEY = ["+FLOW", "+CYC", "+TOPO", "+CYC+TOPO"]
PAIRS = [("+DEG", "+FLOW"), ("+FLOW", "+CYC"), ("+FLOW", "+TOPO"), ("+CYC", "+TOPO"),
         ("+CYC", "+CYC+TOPO"), ("+FLOW", "+HODGE"), ("+FLOW", "+SCC"), ("+CYC", "+CYC+HODGE"),
         ("+CYC", "+CYC+SCC")]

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
    ms = []
    for s in range(SEEDS):
        m = lgb.LGBMClassifier(**HP[hp], random_state=s)
        m.fit(X.iloc[trs], y[trs], eval_set=[(X.iloc[va], y[va])], eval_metric="average_precision",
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
        res["stress"] = {"test_pos": int(ys.sum()), "n_test": int(len(St))}
        for name in KEY:
            if name not in models:
                models[name], ths[name] = fit_set(F, LADDER[name], trs, va)
            p = predict(models[name], St[LADDER[name]])
            res["stress"][name] = metrics(ys, p, ths[name])
            print(f"  stress {name:12s} {res['stress'][name]}", flush=True)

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

    out_path.write_text(json.dumps(res, indent=1))
    print(f"done {time.time() - t0:.0f}s", flush=True)


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("dataset")
    ap.add_argument("--only", default="ladder,hp,null,stress,centered")
    a = ap.parse_args()
    run(a.dataset, set(a.only.split(",")))
