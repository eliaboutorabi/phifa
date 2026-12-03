"""Study 1: how often does the elliptical-twin test flag a window that really is elliptical?

The elliptical twins of markets_panel.py whiten a window with its own sample covariance and give
each point its own Mahalanobis radius and a fresh uniform direction. The observed window is not
exactly exchangeable with its twins, because the sample covariance is estimated from the same
points. In four dimensions with moderate tails this barely matters; in nine or ten dimensions with
heavy tails the observed norm falls below its twins far more often than 5/101 even when the window
is truly elliptical (an audit found 12 to 18 per cent for multivariate t windows in ten dimensions).

This script calibrates the test universe by universe with a parametric bootstrap. For a sample of
the twin windows of each universe it builds a truly elliptical surrogate window, iid points
x_i = mean + L r_i u_i with the window's mean and Cholesky factor L, radii r_i resampled from the
window's own Mahalanobis radii and u_i uniform on the sphere, and runs the same elliptical-twin
test (B = 100 twins) on the surrogate. The shares of surrogate windows above the 95th and below the
5th percentile are the procedure's own rejection rates under an elliptical null matched to the
universe's dimension, correlation and radial law; the observed shares should be read against them,
not against 5/101.

Usage:  python3 markets_twin_calibration.py [n_windows]   (default 150; the results use 400 per universe)
        python3 markets_twin_calibration.py --compare      (after markets_panel_analysis.py: observed vs null)
Writes results/markets_twin_calibration.json.
"""
from __future__ import annotations

import sys
from pathlib import Path

import numpy as np
from joblib import Parallel, delayed

import markets_panel as mp
from util import dump_json

ROOT = Path(__file__).resolve().parents[1]
B = mp.B


def ellip_count(X: np.ndarray, rng: np.random.Generator) -> int:
    """Number of the B elliptical twins of X whose landscape norm is strictly below that of X."""
    mu, S, L, Y = mp.whitener(X)
    n, d = X.shape
    rad = np.linalg.norm(Y, axis=1)
    obs = mp.l1(X)
    t = np.empty(B)
    for b in range(B):
        U = rng.standard_normal((n, d))
        U /= np.linalg.norm(U, axis=1, keepdims=True)
        t[b] = mp.l1(mu + (rad[:, None] * U) @ L.T)
    return int((t < obs).sum())


def surrogate(X: np.ndarray, rng: np.random.Generator) -> np.ndarray:
    """A truly elliptical iid window with X's mean, covariance factor and radial law."""
    mu, S, L, Y = mp.whitener(X)
    n, d = X.shape
    rad = np.linalg.norm(Y, axis=1)[rng.integers(0, n, n)]
    U = rng.standard_normal((n, d))
    U /= np.linalg.norm(U, axis=1, keepdims=True)
    return mu + (rad[:, None] * U) @ L.T


def windows(key: str) -> list[np.ndarray]:
    R, _ = mp.returns(key)
    delay = mp.UNIVERSES[key].get("delay", False)
    v = R.values
    span = mp.W + mp.M_DELAY - 1 if delay else mp.W
    out = []
    for t in range(span - 1, len(R)):
        if (t - span + 1) % mp.STRIDE == 0:
            rw = v[t - span + 1:t + 1]
            out.append(mp.embed(rw[:, 0]) if delay else rw)
    return out


def job(key: str, i: int, X: np.ndarray) -> tuple[str, int]:
    rng = np.random.default_rng([list(mp.UNIVERSES).index(key), i])
    return key, ellip_count(surrogate(X, rng), rng)


def main(n_win: int = 150, n_jobs: int = 1) -> None:
    jobs = []
    meta = {}
    for key in mp.UNIVERSES:
        W = windows(key)
        pick = np.unique(np.linspace(0, len(W) - 1, min(n_win, len(W))).round().astype(int))
        meta[key] = {"label": mp.UNIVERSES[key]["label"], "dim": int(W[0].shape[1]), "twin_windows": len(W),
                     "surrogate_windows": int(len(pick))}
        jobs += [(key, int(i), W[i]) for i in pick]
    res = Parallel(n_jobs=n_jobs, verbose=0)(delayed(job)(*j) for j in jobs)
    out = {"B": B, "nominal": 5 / (B + 1), "universes": {}}
    for key in mp.UNIVERSES:
        c = np.array([k for kk, k in res if kk == key])
        n = len(c)
        lo, hi = (c <= 4).mean(), (c >= B - 4).mean()
        out["universes"][key] = {**meta[key],
                                 "null_below": float(lo), "null_below_se": float(np.sqrt(lo * (1 - lo) / n)),
                                 "null_above": float(hi), "null_above_se": float(np.sqrt(hi * (1 - hi) / n)),
                                 "null_mean_pct": float((c / B).mean())}
        print(key, out["universes"][key], flush=True)
    dump_json(ROOT / "results" / "markets_twin_calibration.json", out)


def compare() -> None:
    """Compare the observed elliptical-twin shares of markets_panel_analysis.py with the calibrated null.

    For each universe and tail: the observed share and its block-bootstrap interval, the calibrated
    null share and its binomial standard error, and the excess (observed minus null) with an approximate
    95% interval, sqrt(se_obs^2 + se_null^2) with se_obs read off the observed interval. Run after
    markets_panel_analysis.py; adds "comparison" to results/markets_twin_calibration.json.
    """
    import json
    f = ROOT / "results" / "markets_twin_calibration.json"
    cal = json.loads(f.read_text())
    P = json.loads((ROOT / "results" / "markets_panel.json").read_text())["universes"]
    comp = {}
    for key, c in cal["universes"].items():
        e = P[key]["calibration"]["norm_ellip"]
        comp[key] = {}
        for side in ("below", "above"):
            obs, (lo, hi) = e[side], e[f"{side}_ci"]
            se = np.hypot((hi - lo) / 3.92, c[f"null_{side}_se"])
            ex = obs - c[f"null_{side}"]
            comp[key][side] = {"observed": obs, "observed_ci": [lo, hi], "null": c[f"null_{side}"],
                               "null_se": c[f"null_{side}_se"], "excess": float(ex),
                               "excess_ci": [float(ex - 1.96 * se), float(ex + 1.96 * se)]}
        comp[key]["departs_below"] = bool(comp[key]["below"]["excess_ci"][0] > 0)
        comp[key]["departs_above"] = bool(comp[key]["above"]["excess_ci"][0] > 0)
        print(key, {s: (round(100 * comp[key][s]["excess"], 1), [round(100 * v, 1) for v in comp[key][s]["excess_ci"]])
                    for s in ("below", "above")}, flush=True)
    cal["comparison"] = comp
    cal["departs_below"] = [k for k, v in comp.items() if v["departs_below"]]
    cal["departs_above"] = [k for k, v in comp.items() if v["departs_above"]]
    dump_json(f, cal)


if __name__ == "__main__":
    if sys.argv[1:] == ["--compare"]:
        compare()
    else:
        main(int(sys.argv[1]) if len(sys.argv) > 1 else 150)
