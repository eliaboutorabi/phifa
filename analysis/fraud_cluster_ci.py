"""Study 2: firm-clustered bootstrap intervals for differences in AUC and NDCG@1%.

The paired bootstrap of fraud_analysis.py resamples misstating and clean firm-years separately
within each test year. A firm appears in up to six test years, and the reported metric is the mean
over years, so years are not independent. Here we resample firms (gvkey) with replacement; each
drawn firm brings all of its test firm-years, the metric is computed per test year on the
resampled rows and averaged over the six years. NDCG at the top 1% is resampled the same way.

Reads the cached predictions of fraud_analysis.py (no model is refitted) and adds
"cluster_bootstrap" to results/fraud.json. With --firm, the same for the firm-level recode
(raw28, raw28+geo, raw28+geo+tda; 3 + 3 seeds as in fraud_analysis.py), added as
"firm_recode" -> "cluster_bootstrap"; the refitted summary must equal the published one.
"""
from __future__ import annotations

import json
from pathlib import Path

import numpy as np
from sklearn.metrics import roc_auc_score

from fraud_analysis import TEST_YEARS, load, ndcg_at_k, run_models, split, summarise
from util import dump_json

ROOT = Path(__file__).resolve().parents[1]
RES = ROOT / "results"
COMPS = (("raw28+geo", "raw28"), ("raw28+tda", "raw28"), ("raw28+geo+tda", "raw28+geo"),
         ("ratios+geo+tda", "ratios+geo"), ("tda", "geo"))
LEVELS = ("raw28", "raw28+geo", "raw28+geo+tda")


def year_index(df):
    """For each test year: the firm id of every test row, in the order of the cached predictions."""
    out = {}
    for year in TEST_YEARS:
        _, te = split(df, year)
        out[year] = te.gvkey.values
    return out


def cluster_bootstrap(preds, firms_by_year, B=1000, seed=0):
    rng = np.random.default_rng(seed)
    firms = np.unique(np.concatenate(list(firms_by_year.values())))
    pos = {f: i for i, f in enumerate(firms)}
    codes = {y: np.array([pos[f] for f in g]) for y, g in firms_by_year.items()}
    keys = sorted({(m, f) for (m, f, _) in preds})
    draws = {k: {"auc": np.empty(B), "ndcg1": np.empty(B)} for k in keys}
    for b in range(B):
        count = rng.multinomial(len(firms), np.full(len(firms), 1 / len(firms)))
        per_year = {}
        for year in TEST_YEARS:
            rows = np.repeat(np.arange(len(codes[year])), count[codes[year]])
            per_year[year] = rows
        for k in keys:
            a, nd = [], []
            for year in TEST_YEARS:
                v = preds[(k[0], k[1], year)]
                r = per_year[year]
                y, p = v["y"][r], v["p"][r]
                a.append(roc_auc_score(y, p))
                nd.append(ndcg_at_k(y, p, 0.01))
            draws[k]["auc"][b], draws[k]["ndcg1"][b] = np.mean(a), np.mean(nd)
    return draws


def ci(x):
    return {"mean": float(np.mean(x)), "lo": float(np.quantile(x, 0.025)), "hi": float(np.quantile(x, 0.975))}


def main(B: int = 1000) -> None:
    df, sets = load()
    _, preds = summarise(run_models(df, sets))
    fy = year_index(df)
    for year in TEST_YEARS:   # the cached predictions are in the order of split()
        assert len(fy[year]) == len(preds[("hgb", "raw28", year)]["y"])
    draws = cluster_bootstrap(preds, fy, B=B)
    out = {"B": B, "firms": int(len(np.unique(np.concatenate(list(fy.values()))))),
           "firm_years": int(sum(len(v) for v in fy.values())), "levels": {}, "differences": {}}
    for model in ("rusboost", "hgb"):
        for f in LEVELS:
            out["levels"][f"{model}: {f}"] = {m: ci(draws[(model, f)][m]) for m in ("auc", "ndcg1")}
        for a, b in COMPS:
            out["differences"][f"{model}: {a} vs {b}"] = {
                m: ci(draws[(model, a)][m] - draws[(model, b)][m]) for m in ("auc", "ndcg1")}
    path = RES / "fraud.json"
    res = json.loads(path.read_text())
    res["cluster_bootstrap"] = out
    dump_json(path, res)
    print(json.dumps(out["differences"], indent=1))


def main_firm(B: int = 1000) -> None:
    """Firm-clustered intervals for the firm-level recode (a second external review asked for them)."""
    df, sets = load()
    strict = {k: sets[k] for k in LEVELS}
    T, preds = summarise(run_models(df, strict, mode="firm", n_rus=3, n_hgb=3))
    path = RES / "fraud.json"
    res = json.loads(path.read_text())
    agg = T.groupby(["model", "features"])[["auc", "ndcg1"]].mean().reset_index().round(4)
    pub = {(r["model"], r["features"]): r for r in res["firm_recode"]["summary"]}
    for r in agg.to_dict(orient="records"):
        q = pub[(r["model"], r["features"])]
        assert abs(q["auc"] - r["auc"]) < 1e-4 and abs(q["ndcg1"] - r["ndcg1"]) < 1e-4, (r, q)
    fy = year_index(df)
    draws = cluster_bootstrap(preds, fy, B=B)
    out = {"B": B, "differences": {}}
    for model in ("rusboost", "hgb"):
        for a, b in (("raw28+geo", "raw28"), ("raw28+geo+tda", "raw28+geo")):
            out["differences"][f"{model}: {a} vs {b}"] = {
                m: ci(draws[(model, a)][m] - draws[(model, b)][m]) for m in ("auc", "ndcg1")}
    res["firm_recode"]["cluster_bootstrap"] = out
    dump_json(path, res)
    print(json.dumps(out["differences"], indent=1))


if __name__ == "__main__":
    import sys
    main_firm() if "--firm" in sys.argv else main()
