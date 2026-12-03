"""Does a Ball Mapper map show anything a linear score cannot see?

Studies 2 and 3 find strong spatial structure of outcomes on Ball Mapper graphs against label
permutations. A linear score on the same coordinates also produces spatial structure, because
nearby points have similar scores. Here we repeat the tests with labels shuffled only among points
with (nearly) the same in-sample logistic score, which keeps the score-risk gradient and destroys
everything else. Taiwan: 100 equal-count score bins. AAER: 20 score bins within each fiscal year.

Taiwan only: the Ball Mapper balls lying mostly inside the linear danger zone (top decile of the
score); we compare the size-weighted SD of their failure rates with (a) labels shuffled inside and
outside the zone separately and (b) labels shuffled within score bins.

Writes results/linear_null.json.
"""
from __future__ import annotations

from pathlib import Path

import numpy as np
import pandas as pd
from scipy.stats import spearmanr
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

from bankruptcy import ALTMAN
from fraud_analysis import BM_COLS, ball_mapper_fast, load, morans_i
from util import dump_json

ROOT = Path(__file__).resolve().parents[1]


def score_of(X, y):
    lr = make_pipeline(StandardScaler(), LogisticRegression(max_iter=5000)).fit(X, y)
    return lr.predict_proba(X)[:, 1]


def bins_of(score, n, strata=None):
    s = pd.Series(score)
    if strata is None:
        b = pd.qcut(s.rank(method="first"), n, labels=False).values
    else:
        b = s.groupby(strata).transform(lambda v: pd.qcut(v.rank(method="first"), n, labels=False)).values
        b = pd.factorize(pd.Series(strata).astype(str) + "_" + pd.Series(b).astype(str))[0]
    return [np.where(b == k)[0] for k in np.unique(b)]


def shuffle_within(y, groups, rng):
    lab = y.copy()
    for g in groups:
        lab[g] = rng.permutation(y[g])
    return lab


def moran_test(X, y, groups, plain, eps, B, seed):
    """Moran's I of outcome rates on the Ball Mapper graph against two nulls: labels shuffled
    within `plain` groups (all points, or fiscal years) and within `groups` (score bins)."""
    _, members, edges = ball_mapper_fast(X, eps, seed=0)
    E = np.array(list(edges.keys()))
    rate = lambda lab: np.array([lab[m].mean() for m in members])
    obs = morans_i(rate(y), E)
    rng = np.random.default_rng(seed)
    out = {"eps": eps, "morans_I": obs, "permutations": B}
    for name, g in (("label_null", plain), ("score_null", groups)):
        null = np.array([morans_i(rate(shuffle_within(y, g, rng)), E) for _ in range(B)])
        out[name] = {"mean": float(null.mean()), "q05": float(np.quantile(null, 0.05)),
                     "q95": float(np.quantile(null, 0.95)), "p": float((1 + (null >= obs).sum()) / (B + 1))}
    return out, members


def wsd(r, w):
    m = np.average(r, weights=w)
    return float(np.sqrt(np.average((r - m) ** 2, weights=w)))


def taiwan() -> dict:
    df = pd.read_csv(ROOT / "data" / "raw" / "taiwan" / "data.csv")
    y = df["Bankrupt?"].values.astype(float)
    A = df[list(ALTMAN.values())].rank(pct=True).values
    score = score_of(A, y)
    groups = bins_of(score, 100)
    out = {"moran_score_null": {}}
    for eps in (0.10, 0.15, 0.20):
        r, members = moran_test(A, y, groups, [np.arange(len(y))], eps, 1000, 5)
        out["moran_score_null"][str(eps)] = r
        if eps == 0.15:
            keep = members
    # neighbour statistic of bankruptcy.py (k = 10) under the score-bin null
    from scipy.spatial import cKDTree
    nn = cKDTree(A).query(A, k=11)[1][:, 1:]
    nb_stat = lambda lab: lab[nn[lab == 1]].mean()
    rng = np.random.default_rng(4)
    obs_nb = nb_stat(y)
    null_nb = np.array([nb_stat(shuffle_within(y, groups, rng)) for _ in range(1000)])
    out["neighbours_score_null"] = {"k": 10, "obs_share": float(obs_nb), "null_mean": float(null_nb.mean()),
                                    "null_q95": float(np.quantile(null_nb, 0.95)),
                                    "p": float((1 + (null_nb >= obs_nb).sum()) / 1001), "permutations": 1000}
    dz = score >= np.quantile(score, 0.9)
    zb = [m for m in keep if dz[m].mean() > 0.5 and len(m) >= 5]
    w = np.array([len(m) for m in zb], float)
    stat = lambda lab: wsd(np.array([lab[m].mean() for m in zb]), w)
    obs = stat(y)
    rng = np.random.default_rng(11)
    zone_groups = [np.where(dz)[0], np.where(~dz)[0]]
    B = 2000
    na = np.array([stat(shuffle_within(y, zone_groups, rng)) for _ in range(B)])
    nb = np.array([stat(shuffle_within(y, groups, rng)) for _ in range(B)])
    rates = np.array([y[m].mean() for m in zb])
    ms = np.array([score[m].mean() for m in zb])
    rho, prho = spearmanr(rates, ms)
    zone_scatter = {"rate": rates.round(4).tolist(), "score": ms.round(4).tolist(), "size": w.astype(int).tolist()}
    out["zone"] = {"eps": 0.15, "n_zone_balls": len(zb), "median_ball_size": float(np.median(w)),
                   "rate_sd_obs": obs,
                   "null_within_zone": {"mean": float(na.mean()), "q95": float(np.quantile(na, 0.95)),
                                        "p": float((1 + (na >= obs).sum()) / (B + 1))},
                   "null_within_score_bins": {"mean": float(nb.mean()), "q95": float(np.quantile(nb, 0.95)),
                                              "p": float((1 + (nb >= obs).sum()) / (B + 1))},
                   "spearman_rate_vs_score": float(rho), "spearman_p": float(prho), "permutations": B}
    out["_zone_scatter"] = zone_scatter
    return out


def aaer() -> dict:
    df, _ = load()
    sub = df[df.fyear.between(1991, 2014)].reset_index(drop=True)
    X = sub[BM_COLS].values
    y = sub.misstate.values.astype(float)
    score = score_of(X, y)
    groups = bins_of(score, 20, strata=sub.fyear.values)
    out = {"moran_score_null": {}}
    for eps in (0.45, 0.55):
        years = [np.where(sub.fyear.values == t)[0] for t in np.unique(sub.fyear.values)]
        out["moran_score_null"][str(eps)] = moran_test(X, y, groups, years, eps, 200, 6)[0]
    return out


def figure(res: dict) -> None:
    import matplotlib.pyplot as plt
    import style
    style.setup()
    zs = res["taiwan"].pop("_zone_scatter")
    fig, ax = plt.subplots(1, 2, figsize=(7.0, 2.6), gridspec_kw={"width_ratios": [1, 1.25]})
    sz = np.array(zs["size"], float)
    ax[0].scatter(zs["score"], zs["rate"], s=4 + 3 * sz, color=style.ROSE, alpha=0.6, edgecolor=style.INK, lw=0.3)
    ax[0].set_xlabel("mean linear score of ball")
    ax[0].set_ylabel("failed share in ball")
    ax[0].set_title(f"Balls in the danger zone (Spearman {res['taiwan']['zone']['spearman_rate_vs_score']:.2f})")
    ax[0].grid(alpha=0.3)
    rows = [("Taiwan", k, v) for k, v in res["taiwan"]["moran_score_null"].items()] + \
           [("AAER", k, v) for k, v in res["aaer"]["moran_score_null"].items()]
    for i, (lab, eps, r) in enumerate(rows):
        for j, (key, col) in enumerate((("label_null", style.GREY), ("score_null", style.GOLD))):
            q = r[key]
            ax[1].plot([q["q05"], q["q95"]], [i + 0.13 * (2 * j - 1)] * 2, color=col, lw=4, solid_capstyle="butt",
                       label=("labels shuffled" if j == 0 else "labels shuffled within score bins") if i == 0 else None)
        ax[1].plot(r["morans_I"], i, "o", color=style.INK, ms=4, label="observed" if i == 0 else None)
    ax[1].set_yticks(range(len(rows)))
    ax[1].set_yticklabels([f"{lab}, $\\varepsilon={float(eps):.2f}$" for lab, eps, _ in rows], fontsize=7)
    ax[1].invert_yaxis()
    ax[1].set_xlabel("Moran's $I$ on the Ball Mapper graph (null: 5-95%)")
    ax[1].legend(frameon=False, fontsize=6.5, loc="lower right")
    ax[1].grid(alpha=0.3, axis="x")
    fig.tight_layout()
    fig.savefig(ROOT / "paper" / "figures" / "linear_null.pdf", dpi=300)
    plt.close(fig)


def main() -> None:
    res = {"taiwan": taiwan(), "aaer": aaer()}
    figure(res)
    dump_json(ROOT / "results" / "linear_null.json", res)
    print(res)


if __name__ == "__main__":
    main()
