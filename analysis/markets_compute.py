"""Study 1, step 1: sliding-window persistent homology of US equity-index returns.

Gidea & Katz (2018) design: 4-D point cloud of daily log returns of the S&P 500,
DJIA, NASDAQ Composite and Russell 2000, sliding window of w trading days,
Vietoris-Rips persistence, H1 persistence-landscape norms.

Extensions computed here, per window:
  * raw, scale-normalised and covariance-whitened clouds;
  * two null ensembles: Gaussian with the window's mean and covariance,
    and an independent-permutation null (each index shuffled in time on its own);
  * second-moment controls (realised variance, mean pairwise correlation).

Output: data/markets_windows_w{w}.csv
"""

from __future__ import annotations

import sys
from pathlib import Path

import numpy as np
import pandas as pd
from joblib import Parallel, delayed

import tda

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "data" / "raw" / "indices"
OUT = ROOT / "data"
TICKERS = ["GSPC", "DJI", "IXIC", "RUT"]


def load_returns() -> tuple[pd.DataFrame, pd.Series]:
    px = []
    for t in TICKERS:
        d = pd.read_csv(RAW / f"{t}.csv", parse_dates=["date"]).set_index("date")["close"]
        px.append(d.rename(t))
    P = pd.concat(px, axis=1, join="inner").dropna()
    P = P[P.index >= "1992-01-01"]
    R = np.log(P).diff().dropna()
    vix = pd.read_csv(RAW / "VIX.csv", parse_dates=["date"]).set_index("date")["close"]
    return R, vix.reindex(R.index).ffill()


def whiten(X: np.ndarray) -> np.ndarray:
    Xc = X - X.mean(0)
    C = np.cov(Xc.T)
    vals, vecs = np.linalg.eigh(C)
    vals = np.maximum(vals, 1e-12)
    W = vecs @ np.diag(vals ** -0.5) @ vecs.T
    return Xc @ W


def window_stats(X: np.ndarray, B: int, seed: int) -> dict[str, float]:
    rng = np.random.default_rng(seed)
    out: dict[str, float] = {}
    Xc = X - X.mean(0)
    C = np.cov(Xc.T)
    scale = np.sqrt(np.trace(C))
    out["rv"] = float(np.mean(np.sum(X ** 2, axis=1)))  # mean squared return norm
    out["scale"] = float(scale)
    corr = np.corrcoef(X.T)
    out["mean_corr"] = float(corr[np.triu_indices(X.shape[1], 1)].mean())
    out["top_eig_share"] = float(np.linalg.eigvalsh(C)[-1] / np.trace(C))

    s_raw = tda.summary(X)
    for k, v in s_raw.items():
        out[f"raw_{k}"] = v
    s_norm = tda.summary(Xc / scale)
    for k in ("h1_L1", "h1_L2", "h1_max", "h1_count", "h0_total"):
        out[f"norm_{k}"] = s_norm[k]
    s_wh = tda.summary(whiten(X))
    for k in ("h1_L1", "h1_L2", "h1_max", "h1_count", "h0_total"):
        out[f"white_{k}"] = s_wh[k]

    if B > 0:
        mu = X.mean(0)
        g = np.empty(B)
        perm = np.empty(B)
        for b in range(B):
            Z = rng.multivariate_normal(mu, C, size=len(X))
            g[b] = tda.landscape_norm(tda.diagrams(Z)[1], 1)
            P = np.column_stack([rng.permutation(X[:, j]) for j in range(X.shape[1])])
            perm[b] = tda.landscape_norm(tda.diagrams(P)[1], 1)
        obs = out["raw_h1_L1"]
        out["gauss_mean"] = float(g.mean())
        out["gauss_sd"] = float(g.std(ddof=1))
        out["gauss_q05"] = float(np.quantile(g, 0.05))
        out["gauss_q95"] = float(np.quantile(g, 0.95))
        out["gauss_pctl"] = float((g < obs).mean())
        out["perm_mean"] = float(perm.mean())
        out["perm_sd"] = float(perm.std(ddof=1))
        out["perm_q05"] = float(np.quantile(perm, 0.05))
        out["perm_q95"] = float(np.quantile(perm, 0.95))
        out["perm_pctl"] = float((perm < obs).mean())
    return out


def run(w: int, B: int) -> pd.DataFrame:
    R, vix = load_returns()
    X = R.values
    idx = list(range(w - 1, len(R)))

    def job(chunk):
        rows = []
        for t in chunk:
            st = window_stats(X[t - w + 1 : t + 1], B, seed=t)
            st["date"] = R.index[t]
            rows.append(st)
        return rows

    chunks = [idx[i : i + 200] for i in range(0, len(idx), 200)]
    res = Parallel(n_jobs=-1, verbose=0)(delayed(job)(c) for c in chunks)
    df = pd.DataFrame([r for c in res for r in c]).set_index("date")
    df["vix"] = vix.reindex(df.index).values
    df.to_csv(OUT / f"markets_windows_w{w}.csv")
    return df


if __name__ == "__main__":
    w = int(sys.argv[1]) if len(sys.argv) > 1 else 50
    B = int(sys.argv[2]) if len(sys.argv) > 2 else 40
    df = run(w, B)
    print(w, B, df.shape)
