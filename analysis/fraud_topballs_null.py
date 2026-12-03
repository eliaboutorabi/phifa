"""Study 2: the "top balls" capture of the AAER Ball Mapper map against the linear-score null.

fraud_analysis.py selects the highest-rate balls until they hold a tenth of all ball memberships
and records the share of misstatements they contain, against labels permuted within fiscal year.
Here the same statistic is computed with labels permuted within 20 bins of an in-sample logistic
score in each fiscal year, and within 20 bins of a score cross-fitted with folds by firm, as for
Moran's I in linear_null.py. Adds "top_balls_score_null" to results/linear_null.json.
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


if __name__ == "__main__":
    main()
