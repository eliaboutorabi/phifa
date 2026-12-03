"""Study 2: the "top balls" capture of the AAER Ball Mapper map against the linear-score null.

fraud_analysis.py selects the highest-rate balls until they hold a tenth of all ball memberships
and records the share of misstatements they contain, against labels permuted within fiscal year.
Here the same statistic is computed with labels permuted within 20 bins of an in-sample logistic
score in each fiscal year, and within 20 bins of a score cross-fitted with folds by firm, as for
Moran's I in linear_null.py. Adds "top_balls_score_null" to results/linear_null.json.

`--firm` (a second external review): firm-clustered versions of the label and score nulls, which move
each misstating firm's whole run of misstated years at once instead of shuffling firm-years one at a
time (firm_main below). Adds "firm_null" to results/linear_null.json.
"""
from __future__ import annotations

import json
from pathlib import Path

import numpy as np
from sklearn.model_selection import GroupKFold

from fraud_analysis import BM_COLS, ball_mapper_fast, load
from linear_null import bins_of, score_cf, score_of, shuffle_within
from util import dump_json

ROOT = Path(__file__).resolve().parents[1]


def main(B: int = 200) -> None:
    df, _ = load()
    sub = df[df.fyear.between(1991, 2014)].reset_index(drop=True)
    X, y, yr = sub[BM_COLS].values, sub.misstate.values.astype(float), sub.fyear.values
    folds = list(GroupKFold(5).split(X, y, groups=sub.gvkey.values))
    nulls = {"score_null": bins_of(score_of(X, y), 20, strata=yr),
             "score_null_cf": bins_of(score_cf(X, y, folds), 20, strata=yr)}
    out = {}
    for eps in (0.45, 0.55):
        _, members, _ = ball_mapper_fast(X, eps)
        sizes = np.array([len(m) for m in members])

        def capture(lab):
            r = np.array([lab[m].mean() for m in members])
            o = np.argsort(-r)
            k = np.searchsorted(np.cumsum(sizes[o]), 0.10 * sizes.sum())
            pts = np.unique(np.concatenate([members[i] for i in o[:k + 1]]))
            return lab[pts].sum() / lab.sum()

        obs = capture(y)
        ent = {"eps": eps, "capture_obs": float(obs), "draws": B}
        for name, groups in nulls.items():
            rng = np.random.default_rng(21)
            v = np.array([capture(shuffle_within(y, groups, rng)) for _ in range(B)])
            ent[name] = {"mean": float(v.mean()), "q95": float(np.quantile(v, 0.95)),
                         "p": float((1 + (v >= obs).sum()) / (B + 1)),
                         "p_lower": float((1 + (v <= obs).sum()) / (B + 1))}
        out[str(eps)] = ent
        print(eps, json.dumps(ent), flush=True)
    path = ROOT / "results" / "linear_null.json"
    res = json.loads(path.read_text())
    res["aaer"]["top_balls_score_null"] = out
    dump_json(path, res)


def firm_null_draw(cand_pools, streaks, rowmat, rng, n):
    """One draw of the firm-clustered null: every misstating firm's set of misstated fiscal years is
    moved, as a block, to a firm drawn from its pool (firms present in all those years, in the same
    score bin); a firm already drawn is redrawn (up to 50 times), so blocks rarely share a firm. Keeps the number of
    misstatements in each year and the length of every firm's run of misstatements."""
    lab = np.zeros(n)
    used = set()
    for f in rng.permutation(len(streaks)):
        pool = cand_pools[f]
        for _ in range(50):                      # rejection sampling of an unused firm
            g = int(pool[rng.integers(len(pool))])
            if g not in used:
                break
        used.add(g)
        lab[rowmat[g, streaks[f]]] = 1.0
    return lab


def firm_main(B: int = 200, nbins: int = 20) -> None:
    """Firm-clustered versions of the two nulls for the top-ball capture and Moran's I (both radii):
    `firm_label_null` moves each misstating firm's block of misstated years to any firm present in
    those years; `firm_score_null` only to a firm in the same one of `nbins` equal-count bins of the
    mean in-sample score over those years. The firm-year nulls shuffle firm-years one at a time and so
    break up the multi-year runs of serial misstatement. Adds "firm_null" to results/linear_null.json."""
    import scipy.sparse as sp
    from fraud_analysis import morans_i
    df, _ = load()
    sub = df[df.fyear.between(1991, 2014)].reset_index(drop=True)
    X, y, yr = sub[BM_COLS].values, sub.misstate.values.astype(float), sub.fyear.values
    score = score_of(X, y)
    firm_codes = np.unique(sub.gvkey.values, return_inverse=True)[1]
    years = np.unique(yr)
    yi = np.searchsorted(years, yr)
    nf = firm_codes.max() + 1
    rowmat = np.full((nf, len(years)), -1)
    rowmat[firm_codes, yi] = np.arange(len(sub))
    scmat = np.where(rowmat >= 0, score[np.maximum(rowmat, 0)], np.nan)
    ffirms = np.unique(firm_codes[y == 1])
    streaks = [np.unique(yi[(firm_codes == f) & (y == 1)]) for f in ffirms]
    pools = {"firm_label_null": [], "firm_score_null": []}
    for f, S in zip(ffirms, streaks):
        cand = np.flatnonzero((rowmat[:, S] >= 0).all(1))
        ms = scmat[cand][:, S].mean(1)
        r = np.argsort(np.argsort(ms, kind="stable"), kind="stable")
        b = (r * nbins) // len(cand)
        bf = b[np.searchsorted(cand, f)]
        pools["firm_label_null"].append(cand)
        pools["firm_score_null"].append(cand[b == bf])
    runs = np.array([len(S) for S in streaks])
    out = {"misstating_firms": int(len(ffirms)), "misstated_years_per_firm_mean": float(runs.mean()),
           "share_firms_with_runs_of_2_or_more": float((runs >= 2).mean()),
           "score_pool_median": float(np.median([len(c) for c in pools["firm_score_null"]])), "draws": B}
    draws = {}
    for name, pl in pools.items():
        rng = np.random.default_rng(41)
        draws[name] = [firm_null_draw(pl, streaks, rowmat, rng, len(y)) for _ in range(B)]
        out[name + "_cases_mean"] = float(np.mean([d.sum() for d in draws[name]]))
    for eps in (0.45, 0.55):
        _, members, edges = ball_mapper_fast(X, eps)
        sizes = np.array([len(m) for m in members])
        E = np.array(list(edges.keys()))
        rows = np.concatenate([np.full(len(m), j) for j, m in enumerate(members)])
        M = sp.csr_matrix((np.ones(len(rows)), (rows, np.concatenate(members))), shape=(len(members), len(y)))

        def capture(lab):
            r = (M @ lab) / sizes
            o = np.argsort(-r)
            k = np.searchsorted(np.cumsum(sizes[o]), 0.10 * sizes.sum())
            pts = np.unique(np.concatenate([members[i] for i in o[:k + 1]]))
            return lab[pts].sum() / lab.sum()

        stats = {"capture": capture, "morans_I": lambda lab: morans_i((M @ lab) / sizes, E)}
        ent = {"eps": eps, **{f"{k}_obs": float(f(y)) for k, f in stats.items()}}
        for name in pools:
            ent[name] = {}
            for k, f in stats.items():
                v = np.array([f(d) for d in draws[name]])
                o = ent[f"{k}_obs"]
                ent[name][k] = {"mean": float(v.mean()), "q05": float(np.quantile(v, 0.05)),
                                "q95": float(np.quantile(v, 0.95)), "p": float((1 + (v >= o).sum()) / (B + 1)),
                                "p_lower": float((1 + (v <= o).sum()) / (B + 1))}
        out[str(eps)] = ent
        print(eps, json.dumps(ent), flush=True)
    path = ROOT / "results" / "linear_null.json"
    res = json.loads(path.read_text())
    res["aaer"]["firm_null"] = out
    dump_json(path, res)


if __name__ == "__main__":
    import sys
    if "--firm" in sys.argv:
        firm_main()
    else:
        main()
