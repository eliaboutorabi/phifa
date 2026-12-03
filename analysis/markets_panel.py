"""Study 1, broadened: the Gidea-Katz landscape norm in ten return universes, against two twins.

Universes: four-index blocks for the US, Europe, Asia-Pacific and the Americas; nine US sector
ETFs; ten US large caps; four cross-asset ETFs (stocks, Treasuries, gold, commodities); four
cryptocurrencies; and single-series delay embeddings (dimension 4, lag 1) of the S&P 500 and of
Bitcoin, the design of Gidea et al. (2020).

For each sliding window of w = 50 points we record the H1 landscape norm ||lambda||_1 and the
window's second moments (trace of the covariance, mean pairwise correlation, top-eigenvalue share)
and Mardia's multivariate kurtosis. Every fifth window we draw twin ensembles of B = 100 and record, for the observed window and each
twin, the landscape norm and a location-sensitive summary, the median birth scale of the H1 bars:

  gauss  n i.i.d. N(mean, S), S the window's covariance (Proposition 2);
  exact  the same Gaussian draws, re-centred and whitened so that their sample mean and
         covariance equal the window's exactly (no Wishart fluctuation);
  ellip  elliptical twins: each whitened point keeps its own Mahalanobis radius but gets a uniform
         random direction, x*_i = mean + L r_i u_i with S = L L'. This matches the window's
         covariance and its radial (tail) law and removes every other kind of structure
         (Proposition 3). For the delay embeddings we also draw
  shuf   the window's returns permuted in time before embedding (keeps the marginal law, destroys
         temporal order).

Usage:  python3 markets_panel.py download   (adjusted closes into data/raw/panel/)
        python3 markets_panel.py            (windows into data/panel_<key>.csv)
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd
from joblib import Parallel, delayed

import tda
from download_data import fetch

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "data" / "raw" / "panel"
OUT = ROOT / "data"
W, B, STRIDE, M_DELAY = 50, 100, 5, 4

UNIVERSES = {
    "us": {"label": "US indices", "tickers": ["^GSPC", "^DJI", "^IXIC", "^RUT"], "start": "1992-01-01"},
    "europe": {"label": "European indices", "tickers": ["^FTSE", "^GDAXI", "^FCHI", "^AEX"], "start": "1992-01-01"},
    "asia": {"label": "Asia-Pacific indices", "tickers": ["^N225", "^HSI", "^AXJO", "^KS11"], "start": "1997-01-01"},
    "americas": {"label": "Americas indices", "tickers": ["^GSPC", "^GSPTSE", "^BVSP", "^MXX"], "start": "1995-01-01"},
    "sectors": {"label": "US sector ETFs",
                "tickers": ["XLB", "XLE", "XLF", "XLI", "XLK", "XLP", "XLU", "XLV", "XLY"], "start": "1999-01-01"},
    "stocks": {"label": "US large caps",
               "tickers": ["AAPL", "MSFT", "JPM", "XOM", "JNJ", "PG", "KO", "IBM", "WMT", "GE"], "start": "1992-01-01"},
    "cross": {"label": "Cross-asset ETFs", "tickers": ["SPY", "TLT", "GLD", "DBC"], "start": "2006-03-01"},
    "crypto": {"label": "Cryptocurrencies", "tickers": ["BTC-USD", "ETH-USD", "XRP-USD", "LTC-USD"],
               "start": "2017-11-10"},
    "spx_delay": {"label": "S&P 500, delay embedding", "tickers": ["^GSPC"], "start": "1992-01-01", "delay": True},
    "btc_delay": {"label": "Bitcoin, delay embedding", "tickers": ["BTC-USD"], "start": "2014-09-18", "delay": True},
}


def fname(sym: str) -> Path:
    return RAW / f"{sym.replace('^', '')}.csv"


def download() -> None:
    RAW.mkdir(parents=True, exist_ok=True)
    syms = sorted({t for u in UNIVERSES.values() for t in u["tickers"]})
    for s in syms:
        url = ("https://query1.finance.yahoo.com/v8/finance/chart/" + s.replace("^", "%5E") +
               "?period1=0&period2=1796000000&interval=1d&events=history")
        r = json.loads(fetch(url))["chart"]["result"][0]
        off = r["meta"].get("gmtoffset", 0)
        close = r["indicators"]["quote"][0]["close"]
        adj = r["indicators"].get("adjclose", [{}])[0].get("adjclose", close)
        d = pd.DataFrame({"date": pd.to_datetime(np.array(r["timestamp"]) + off, unit="s").date,
                          "close": close, "adjclose": adj})
        d.to_csv(fname(s), index=False)
        print(s, len(d))


def clean_prices(p: pd.Series) -> tuple[pd.Series, int]:
    """Drop non-positive prices and isolated bad ticks (a jump of more than 25% that reverses
    within one day to within 2%)."""
    p = p[p > 0].dropna()
    r = np.log(p).diff()
    bad = (r.abs() > 0.25) & ((r + r.shift(-1)).abs() < 0.02)
    p = p[~bad]
    return p, int(bad.sum())


def returns(key: str) -> tuple[pd.DataFrame, dict]:
    u = UNIVERSES[key]
    px, nbad = [], 0
    for t in u["tickers"]:
        d = pd.read_csv(fname(t), parse_dates=["date"]).drop_duplicates("date").set_index("date")
        col = "adjclose" if d["adjclose"].notna().sum() > 0.9 * d["close"].notna().sum() else "close"
        p, k = clean_prices(d[col].astype(float))
        nbad += k
        px.append(p.rename(t))
    P = pd.concat(px, axis=1, join="inner").dropna()
    P = P[P.index >= u["start"]]
    R = np.log(P).diff().dropna()
    R = R[(R != 0).any(axis=1)]  # drop days on which every series is stale
    return R, {"bad_ticks_removed": nbad}


def embed(r: np.ndarray, m: int = M_DELAY) -> np.ndarray:
    n = len(r) - m + 1
    return np.column_stack([r[j:j + n] for j in range(m)])


def whitener(X: np.ndarray):
    mu = X.mean(0)
    S = np.cov(X.T)
    L = np.linalg.cholesky(S + 1e-14 * np.trace(S) * np.eye(len(S)))
    Y = np.linalg.solve(L, (X - mu).T).T
    return mu, S, L, Y


def mardia_ratio(Y: np.ndarray) -> float:
    d = Y.shape[1]
    q = np.sum(Y ** 2, axis=1)
    return float(np.mean(q ** 2) / (d * (d + 2)))


def l1(X: np.ndarray) -> float:
    return tda.landscape_norm(tda.diagrams(X)[1], 1)


def stats2(X: np.ndarray) -> tuple[float, float]:
    """H1 landscape norm and median H1 birth scale (0 if there is no H1 bar)."""
    d1 = tda.diagrams(X)[1]
    return tda.landscape_norm(d1, 1), float(np.median(d1[:, 0])) if len(d1) else 0.0


def window_obs(X: np.ndarray) -> dict:
    mu, S, L, Y = whitener(X)
    ev = np.linalg.eigvalsh(S)
    C = np.corrcoef(X.T)
    L1, bmed = stats2(X)
    return {"L1": L1, "birth_med": bmed, "trace": float(np.trace(S)),
            "mean_corr": float(C[np.triu_indices(len(C), 1)].mean()),
            "top_share": float(ev[-1] / ev.sum()), "kurt_ratio": mardia_ratio(Y)}


def window_twins(X: np.ndarray, r_window: np.ndarray | None, seed: int) -> dict:
    """Percentile of the observed statistics among B twins of each kind. The percentile is the
    share of twins strictly below the observation; under exchangeability the count is uniform on
    0..B, so 'above the 95th' (count >= 96) and 'below the 5th' (count <= 4) each have
    probability 5/101."""
    rng = np.random.default_rng(seed)
    mu, S, L, Y = whitener(X)
    n, d = X.shape
    rad = np.linalg.norm(Y, axis=1)
    kinds = ["gauss", "exact", "ellip"] + (["shuf"] if r_window is not None else [])
    T = {k: np.empty((B, 2)) for k in kinds}
    for b in range(B):
        G = rng.standard_normal((n, d))
        T["gauss"][b] = stats2(mu + G @ L.T)
        _, _, _, Gw = whitener(G)
        T["exact"][b] = stats2(mu + Gw @ L.T)
        U = rng.standard_normal((n, d))
        U /= np.linalg.norm(U, axis=1, keepdims=True)
        T["ellip"][b] = stats2(mu + (rad[:, None] * U) @ L.T)
        if r_window is not None:
            T["shuf"][b] = stats2(embed(rng.permutation(r_window)))
    obs = stats2(X)
    out = {}
    for k in kinds:
        for j, name in enumerate(("", "bm_")):
            v = T[k][:, j]
            out[f"{name}{k}_count"] = int((v < obs[j]).sum())
            out[f"{name}{k}_mean"] = float(v.mean())
            out[f"{name}{k}_draw"] = float(v[0])
        out[f"{k}_q05"] = float(np.quantile(T[k][:, 0], 0.05))
        out[f"{k}_q95"] = float(np.quantile(T[k][:, 0], 0.95))
    return out


def run(key: str) -> pd.DataFrame:
    R, meta = returns(key)
    delay = UNIVERSES[key].get("delay", False)
    v = R.values
    port = v.mean(1)
    span = W + M_DELAY - 1 if delay else W
    idx = list(range(span - 1, len(R)))

    def job(chunk):
        rows = []
        for t in chunk:
            rw = v[t - span + 1:t + 1]
            X = embed(rw[:, 0]) if delay else rw
            row = {"date": R.index[t], "port": port[t], **window_obs(X)}
            if (t - span + 1) % STRIDE == 0:
                row.update(window_twins(X, rw[:, 0] if delay else None, seed=t))
            rows.append(row)
        return rows

    chunks = [idx[i:i + 100] for i in range(0, len(idx), 100)]
    res = Parallel(n_jobs=-1)(delayed(job)(c) for c in chunks)
    df = pd.DataFrame([r for c in res for r in c]).set_index("date")
    df.to_csv(OUT / f"panel_{key}.csv")
    print(key, UNIVERSES[key]["label"], df.shape, R.index[0].date(), R.index[-1].date(), meta, flush=True)
    return df


if __name__ == "__main__":
    if len(sys.argv) > 1 and sys.argv[1] == "download":
        download()
    else:
        keys = sys.argv[1:] or list(UNIVERSES)
        for k in keys:
            run(k)
