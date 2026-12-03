"""Study 2, step 1: local topology of firm-years in financial-statement space.

Data: Bao, Ke, Li, Yu & Zhang (2020, JAR) public dataset (146,045 Compustat
firm-years 1990-2014, AAER-based `misstate` labels).

Representation ("ratio space"): the 14 Dechow-style ratios shipped with the
dataset plus log total assets, rank-transformed within each fiscal year to
(0, 1]. Missing ratios are set to the median rank 0.5. Ranking within the
cross-section only uses same-year information, so it adds no look-ahead.

For every firm-year i in year y we take its k nearest neighbours among the
other firm-years of year y and compute Vietoris-Rips persistence of the local
cloud {i} U N_k(i). Two versions: raw, and rescaled to unit mean pairwise
distance (removes local density/scale, keeps shape). Geometric controls:
local density, centrality, local anisotropy (PCA), local intrinsic dimension.

Output: data/fraud_features.csv
"""

from __future__ import annotations

from pathlib import Path

import numpy as np
import pandas as pd
from joblib import Parallel, delayed
from scipy.spatial import cKDTree
from scipy.spatial.distance import pdist

import tda

ROOT = Path(__file__).resolve().parents[1]
RATIOS = ["dch_wc", "ch_rsst", "dch_rec", "dch_inv", "soft_assets", "ch_cs", "ch_cm",
          "ch_roa", "issue", "bm", "dpi", "reoa", "EBIT", "ch_fcf"]
K = 40


def ratio_space(df: pd.DataFrame) -> pd.DataFrame:
    Z = df[RATIOS].copy()
    Z["log_at"] = np.log1p(df["at"].clip(lower=0))
    R = Z.groupby(df["fyear"]).rank(pct=True)
    return R.fillna(0.5)


def year_features(Y: np.ndarray, k: int = K) -> pd.DataFrame:
    tree = cKDTree(Y)
    dist, nn = tree.query(Y, k=k + 1)
    centre = np.median(Y, axis=0)
    rows = []
    for i in range(len(Y)):
        cloud = Y[nn[i]]  # includes i itself at position 0
        s = tda.summary(cloud)
        mpd = pdist(cloud).mean()
        sn = tda.summary(cloud / mpd)
        Cc = cloud - cloud.mean(0)
        ev = np.sort(np.linalg.eigvalsh(np.cov(Cc.T)))[::-1]
        ev = np.maximum(ev, 0)
        pr = ev.sum() ** 2 / (ev ** 2).sum()  # participation ratio = local intrinsic dim
        rows.append({
            "geo_knn_mean": dist[i, 1:].mean(),
            "geo_knn_max": dist[i, -1],
            "geo_centrality": np.linalg.norm(Y[i] - centre),
            "geo_pc1_share": ev[0] / ev.sum(),
            "geo_local_dim": pr,
            "geo_mpd": mpd,
            "geo_offset": np.linalg.norm(Y[i] - cloud.mean(0)) / mpd,
            "tda_h0_total": s["h0_total"],
            "tda_h0_max": s["h0_max"],
            "tda_h1_total": s["h1_total"],
            "tda_h1_max": s["h1_max"],
            "tda_h1_L2": s["h1_L2"],
            "tda_h1_count": s["h1_count"],
            "tda_h1_entropy": s["h1_entropy"],
            "tdan_h0_total": sn["h0_total"],
            "tdan_h1_total": sn["h1_total"],
            "tdan_h1_max": sn["h1_max"],
            "tdan_h1_L2": sn["h1_L2"],
            "tdan_h1_entropy": sn["h1_entropy"],
        })
    return pd.DataFrame(rows)


def main() -> None:
    df = pd.read_csv(ROOT / "data" / "raw" / "jar" / "data_FraudDetection_JAR2020.csv")
    R = ratio_space(df)
    years = sorted(df["fyear"].unique())

    def job(y):
        m = (df["fyear"] == y).values
        f = year_features(R.values[m])
        f.index = df.index[m]
        return f

    parts = Parallel(n_jobs=-1)(delayed(job)(y) for y in years)
    F = pd.concat(parts).sort_index()
    out = pd.concat([df[["fyear", "gvkey", "p_aaer", "misstate"]], R.add_prefix("rk_"), F], axis=1)
    out.to_csv(ROOT / "data" / "fraud_features.csv", index=False)
    print(out.shape)


if __name__ == "__main__":
    main()
