"""Study 2, protocol check: what the learners and the serial-fraud rules actually do.

Records, for each test year 2003-2008:
  * how many training misstatements each serial-fraud rule recodes to clean: the AAER-case rule of
    Bao et al.'s public code (p_aaer shared with a misstating test-year firm) and the firm-level rule
    (any training year of a firm that misstates in the test year);
  * the fitted size of the learners on the raw items, seeds 0-2: the number of trees RUSBoost keeps
    (imbalanced-learn stops boosting early) and the number of iterations gradient boosting runs before
    early stopping.

Usage:  python3 fraud_protocol_check.py      Writes results/fraud_protocol_check.json.
"""
from __future__ import annotations

from pathlib import Path

import numpy as np
from joblib import Parallel, delayed

import fraud_analysis as fa
from util import dump_json

ROOT = Path(__file__).resolve().parents[1]


def recodes(df, year: int) -> dict:
    base = df[(df.fyear >= 1991) & (df.fyear <= year - 2)]
    out = {"train_misstatements": int(base.misstate.sum())}
    for mode in ("paaer", "firm"):
        tr, _ = fa.split(df, year, mode)
        out[mode] = int(base.misstate.sum() - tr.misstate.sum())
    return out


def size(df, cols, model: str, year: int, seed: int) -> dict:
    tr, _ = fa.split(df, year, "paaer")
    m = fa.fit(model, tr[cols].values, tr.misstate.values, seed)
    n = len(m.estimators_) if model == "rusboost" else int(m.n_iter_)
    leaves = [e.get_n_leaves() for e in m.estimators_] if model == "rusboost" else []
    return {"model": model, "year": year, "seed": seed, "size": n,
            "median_leaves": float(np.median(leaves)) if leaves else None}


def main() -> None:
    df, sets = fa.load()
    rec = {str(y): recodes(df, y) for y in fa.TEST_YEARS}
    jobs = [(m, y, s) for m in ("rusboost", "hgb") for y in fa.TEST_YEARS for s in range(3)]
    fits = Parallel(n_jobs=-1)(delayed(size)(df, sets["raw28"], m, y, s) for m, y, s in jobs)
    res = {"recoded_training_misstatements": rec}
    for m in ("rusboost", "hgb"):
        n = np.array([f["size"] for f in fits if f["model"] == m])
        res[m] = {"fits": [f for f in fits if f["model"] == m], "min": int(n.min()), "max": int(n.max()),
                  "mean": float(n.mean())}
    lv = [f["median_leaves"] for f in fits if f["model"] == "rusboost"]
    res["rusboost"]["median_leaves_per_tree"] = float(np.median(lv))
    dump_json(ROOT / "results" / "fraud_protocol_check.json", res)
    print(rec)
    print({m: {k: res[m][k] for k in ("min", "max", "mean")} for m in ("rusboost", "hgb")})


if __name__ == "__main__":
    main()
