"""Study 3: size and power of the linear-score null at the Taiwanese data's own configuration.

The methods-note simulation (score_null_sim.py) uses synthetic covariates, prevalence 5%, radius 0.25
and 20 in-sample bins. The application has 6,819 real firms, 220 failures (3.2%), radii 0.10-0.20 and
100 score bins. Here outcomes are simulated on the real covariates (the five Altman-style ranks):

  H0 linear       y ~ Bernoulli(p0), p0 the logistic fit of the observed failures, recalibrated to 3.2%;
  risky pocket    p0 plus a pocket of the 68 firms (1%) nearest a random firm in the middle of the score
                  distribution (score quantile 0.4-0.6), where the failure probability is 0.4 or 0.2;
  safe pocket     p0 plus a pocket of 68 or 136 firms (1% or 2%) inside the linear danger zone (top decile
                  of the score) where no firm fails, the "opportunity inside the danger zone" of Qiu et al.;

intercepts recalibrated so that the prevalence stays 3.2%. Each design is replicated R times with B null
draws per test. Tests, all against labels permuted within 100 equal-count bins of a logistic score on
the same ranks fitted in sample (as in the paper) or cross-fitted (five folds):

  knn      share of failures among the 10 nearest neighbours of failures (upper tail);
  moran    Moran's I of failure rates on the Ball Mapper graph at radius 0.15 (both tails, 2.5% each);
  scan     the largest and the smallest standardised excess (O - E) / sqrt(V) of failures over balls of at
           least 10 firms, E and V from the bin rates (upper tail for the largest, lower for the smallest;
           a scan statistic that looks for one unusual region);
  zone_sd  the paper's danger-zone test: size-weighted SD of the failure rates of the radius-0.15 balls
           lying mostly in the top decile of the in-sample score (upper tail; the zone is always defined
           by the in-sample score, the permutations by either set of bins).

The per-sample p-values are written to results/taiwan_power_reps.csv, and the JSON also reports
size-adjusted power: rejection rates at the critical p-value that keeps each test's empirical size
under the no-pocket design at most 5% (the cross-fitted kNN share rejects a true null in about 10% of
samples at the nominal level).

Also records the observed failure rate in 20 bins of a cross-fitted score, to check that the link is
monotone (the null is valid only when the fitted linear score orders firms as the true index does), and
the p-values of the same tests on the observed failures (1,000 null draws).

Usage:  python3 taiwan_power.py [reps] [B]   (default 100 and 200; the paper uses 200 and 200)
        python3 taiwan_power.py --observed    (only add the observed p-values to the existing JSON)
Writes results/taiwan_power.json.
"""
from __future__ import annotations

import sys
from pathlib import Path

import numpy as np
import pandas as pd
import scipy.sparse as sp
from joblib import Parallel, delayed
from scipy.optimize import brentq
from scipy.spatial import cKDTree
from scipy.special import expit
from scipy.stats import rankdata
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import StratifiedKFold
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

from bankruptcy import ALTMAN
from fraud_analysis import ball_mapper_fast
from util import dump_json

ROOT = Path(__file__).resolve().parents[1]


def logit():
    return make_pipeline(StandardScaler(), LogisticRegression(max_iter=5000))


def scores(X, y, seed):
    p_in = logit().fit(X, y).predict_proba(X)[:, 1]
    p_cf = np.empty(len(y))
    for tr, te in StratifiedKFold(5, shuffle=True, random_state=seed).split(X, y):
        p_cf[te] = logit().fit(X[tr], y[tr]).predict_proba(X[te])[:, 1]
    return p_in, p_cf


def bins(score, k):
    r = rankdata(score, method="ordinal") - 1
    return np.minimum(k - 1, (r * k) // len(score)).astype(int)


def permute_within(y, groups, B, rng):
    out = np.empty((len(y), B))
    keys = rng.random((len(y), B))
    for g in np.unique(groups):
        idx = np.where(groups == g)[0]
        out[idx] = y[idx][np.argsort(keys[idx], axis=0)]
    return out


def p_up(o, null):
    null = null[np.isfinite(null)]
    return (1 + (null >= o).sum()) / (len(null) + 1)


def p_lo(o, null):
    null = null[np.isfinite(null)]
    return (1 + (null <= o).sum()) / (len(null) + 1)


class Setup:
    def __init__(self):
        df = pd.read_csv(ROOT / "data" / "raw" / "taiwan" / "data.csv")
        self.y = df["Bankrupt?"].values.astype(float)
        self.A = df[list(ALTMAN.values())].rank(pct=True).values
        self.n = len(self.y)
        self.prev = self.y.mean()
        self.nn = cKDTree(self.A).query(self.A, k=11)[1][:, 1:]
        self.tree = cKDTree(self.A)
        _, members, edges = ball_mapper_fast(self.A, 0.15, seed=0)
        rows = np.concatenate([np.full(len(m), j) for j, m in enumerate(members)])
        self.M = sp.csr_matrix((np.ones(len(rows)), (rows, np.concatenate(members))),
                               shape=(len(members), self.n))
        self.size = np.asarray(self.M.sum(1)).ravel()
        self.E = np.array(list(edges.keys()))
        self.eta0 = logit().fit(self.A, self.y).decision_function(self.A)
        self.q = rankdata(self.eta0) / self.n

    def calib(self, mask=None, val=None):
        def p(a):
            pp = expit(self.eta0 + a)
            return np.where(mask, val, pp) if mask is not None else pp
        return p(brentq(lambda a: p(a).mean() - self.prev, -20, 20))

    def pocket(self, rng, lo, hi, m):
        c = rng.choice(np.where((self.q >= lo) & (self.q <= hi))[0])
        return np.isin(np.arange(self.n), self.tree.query(self.A[c], k=m)[1])

    # statistics, vectorised over the columns of Y (n x B)
    def knn(self, Y):
        return (Y[self.nn].mean(1) * Y).sum(0) / np.maximum(Y.sum(0), 1)

    def moran(self, Y):
        R = (self.M @ Y) / self.size[:, None]
        Z = R - R.mean(0)
        den = np.sum(Z ** 2, axis=0)
        num = 2 * np.sum(Z[self.E[:, 0]] * Z[self.E[:, 1]], axis=0)
        return len(self.size) / (2 * len(self.E)) * num / np.where(den > 0, den, np.nan)

    def scan(self, Y, pexp):
        keep = self.size >= 10
        Mk = self.M[keep]
        Z = ((Mk @ Y) - (Mk @ pexp)[:, None]) / np.sqrt(np.maximum(Mk @ (pexp * (1 - pexp)), 1e-12))[:, None]
        return Z.max(0), Z.min(0)

    def zone_sd(self, Y, p_in):
        dz = p_in >= np.quantile(p_in, 0.9)
        idx = np.where(self.size >= 5)[0]
        share = (self.M[idx] @ dz.astype(float)) / self.size[idx]
        zb = idx[share > 0.5]
        w = self.size[zb]
        R = (self.M[zb] @ Y) / w[:, None]
        m = (R * w[:, None]).sum(0) / w.sum()
        return np.sqrt(((R - m) ** 2 * w[:, None]).sum(0) / w.sum())


DESIGNS = {
    "H0 linear": lambda s, rng: s.calib(),
    "risky pocket 1%, rate 0.4": lambda s, rng: s.calib(s.pocket(rng, 0.4, 0.6, 68), 0.4),
    "risky pocket 1%, rate 0.2": lambda s, rng: s.calib(s.pocket(rng, 0.4, 0.6, 68), 0.2),
    "safe pocket 1% in danger zone": lambda s, rng: s.calib(s.pocket(rng, 0.9, 1.0, 68), 0.0),
    "safe pocket 2% in danger zone": lambda s, rng: s.calib(s.pocket(rng, 0.9, 1.0, 136), 0.0),
}

_S: Setup | None = None


def tests(s: Setup, yv: np.ndarray, B: int, rng, seed: int) -> dict:
    """p-values of every test for one outcome vector, against in-sample and cross-fitted score bins."""
    p_in, p_cf = scores(s.A, yv, seed)
    out = {}
    for name, sc in (("in", p_in), ("cf", p_cf)):
        g = bins(sc, 100)
        pexp = (np.bincount(g, yv) / np.bincount(g))[g]
        Ys = permute_within(yv, g, B, rng)
        Y1 = yv[:, None]
        out[f"{name}_knn"] = p_up(s.knn(Y1)[0], s.knn(Ys))
        mo, mn = s.moran(Y1)[0], s.moran(Ys)
        out[f"{name}_moran_up"], out[f"{name}_moran_lo"] = p_up(mo, mn), p_lo(mo, mn)
        (smx, smn), (nmx, nmn) = s.scan(Y1, pexp), s.scan(Ys, pexp)
        out[f"{name}_scan_max"], out[f"{name}_scan_min"] = p_up(smx[0], nmx), p_lo(smn[0], nmn)
        # the danger zone is always the top decile of the in-sample score; with cross-fitted bins only
        # the permutations change (same draws as the other cross-fitted tests, so no extra randomness)
        out[f"{name}_zone_sd"] = p_up(s.zone_sd(Y1, p_in)[0], s.zone_sd(Ys, p_in))
    return out


def one(design: str, rep: int, B: int) -> dict:
    global _S
    if _S is None:
        _S = Setup()
    s = _S
    rng = np.random.default_rng([10_000 + rep, list(DESIGNS).index(design)])
    yv = (rng.random(s.n) < DESIGNS[design](s, rng)).astype(float)
    return {"design": design, "rep": rep, "cases": int(yv.sum()), **tests(s, yv, B, rng, rep)}


def observed(B: int = 1000) -> dict:
    """The same tests on the observed failures (the real-data counterpart of the power table)."""
    s = Setup()
    return {k: float(v) for k, v in tests(s, s.y, B, np.random.default_rng(7), 0).items()}


TESTS = ["knn", "moran", "scan_max", "scan_min", "zone_sd"]


def pvals(g: pd.DataFrame, nl: str, k: str) -> np.ndarray:
    """p-values of one test in one simulated design; Moran's I is two-sided (twice the smaller tail)."""
    if k == "moran":
        return np.minimum(1.0, 2 * np.minimum(g[f"{nl}_moran_up"], g[f"{nl}_moran_lo"])).values
    return g[f"{nl}_{k}"].values


def size_adjusted(df: pd.DataFrame, alpha: float = 0.05) -> dict:
    """Power at a critical value that keeps the empirical size of each test at most alpha: the largest
    p-value c with P(p <= c | no pocket) <= alpha, estimated from the no-pocket design."""
    h0 = df[df.design == "H0 linear"]
    out = {"alpha": alpha, "critical_p": {}, "size": {}, "designs": {}}
    for nl in ("in", "cf"):
        for k in TESTS:
            p0 = np.sort(pvals(h0, nl, k))
            ok = [c for c in np.unique(p0) if (p0 <= c).mean() <= alpha]
            c = float(max(ok)) if ok else 0.0
            out["critical_p"][f"{nl}_{k}"] = c
            out["size"][f"{nl}_{k}"] = float((p0 <= c).mean())
    for d, g in df.groupby("design", sort=False):
        out["designs"][d] = {f"{nl}_{k}": float((pvals(g, nl, k) <= out["critical_p"][f"{nl}_{k}"]).mean())
                             for nl in ("in", "cf") for k in TESTS}
    return out


def main(reps: int = 100, B: int = 200, n_jobs: int = 1) -> None:
    jobs = [(d, r) for d in DESIGNS for r in range(reps)]
    df = pd.DataFrame(Parallel(n_jobs=n_jobs, verbose=0)(delayed(one)(d, r, B) for d, r in jobs))
    # the per-sample p-values are kept, so that rejection rates at other critical values can be checked
    df.round(6).to_csv(ROOT / "results" / "taiwan_power_reps.csv", index=False)
    # is the observed link monotone? failure rate in 20 equal-count bins of a cross-fitted score
    s = Setup()
    _, p_cf = scores(s.A, s.y, 0)
    g = bins(p_cf, 20)
    rate = np.bincount(g, s.y) / np.bincount(g)
    from scipy.stats import spearmanr
    res = {"reps": reps, "draws": B, "alpha": 0.05,
           "link_check": {"failure_rate_by_cf_score_bin": rate.round(4).tolist(),
                          "spearman_bin_vs_rate": float(spearmanr(np.arange(20), rate)[0])},
           "designs": {}}
    res["observed"] = observed()
    print("observed", res["observed"], flush=True)
    for d, g in df.groupby("design", sort=False):
        e = {"cases_median": float(g.cases.median())}
        for nl in ("in", "cf"):
            e[f"{nl}_knn"] = float((g[f"{nl}_knn"] <= 0.05).mean())
            e[f"{nl}_moran_twosided"] = float(((g[f"{nl}_moran_up"] <= 0.025) | (g[f"{nl}_moran_lo"] <= 0.025)).mean())
            e[f"{nl}_scan_max"] = float((g[f"{nl}_scan_max"] <= 0.05).mean())
            e[f"{nl}_scan_min"] = float((g[f"{nl}_scan_min"] <= 0.05).mean())
            e[f"{nl}_zone_sd"] = float((g[f"{nl}_zone_sd"] <= 0.05).mean())
        res["designs"][d] = e
        print(d, e, flush=True)
    res["size_adjusted"] = size_adjusted(df)
    print("size-adjusted", res["size_adjusted"], flush=True)
    dump_json(ROOT / "results" / "taiwan_power.json", res)


def add_observed() -> None:
    """Add the observed-data p-values to an existing results/taiwan_power.json without rerunning the simulation."""
    import json
    f = ROOT / "results" / "taiwan_power.json"
    res = json.loads(f.read_text())
    res["observed"] = observed()
    dump_json(f, res)
    print(res["observed"])


if __name__ == "__main__":
    if sys.argv[1:] == ["--observed"]:
        add_observed()
    else:
        import os
        main(int(sys.argv[1]) if len(sys.argv) > 1 else 100, int(sys.argv[2]) if len(sys.argv) > 2 else 200,
             n_jobs=int(os.environ.get("N_JOBS", 1)))
