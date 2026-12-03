"""Does a Ball Mapper map show anything a linear score cannot see?

Studies 2 and 3 find strong spatial structure of outcomes on Ball Mapper graphs against label
permutations. A linear score on the same coordinates also produces spatial structure, because
nearby points have similar scores. Here we repeat the tests with labels shuffled only among points
with (nearly) the same in-sample logistic score, which keeps the score-risk gradient and destroys
everything else. Taiwan: 100 equal-count score bins. AAER: 20 score bins within each fiscal year.

Taiwan only: the Ball Mapper balls lying mostly inside the linear danger zone (top decile of the
score); we compare the size-weighted SD of their failure rates with (a) labels shuffled inside and
outside the zone separately and (b) labels shuffled within score bins.

Round 2 (prompted by an external review): cross-fitted (out-of-fold) score bins, a parametric
bootstrap Y* ~ Bernoulli(p-hat) with no bins (in-sample and cross-fitted), both tails, the
numerator and denominator of Moran's I, and stability across greedy-order seeds.

Round 3 (a second external review): `--connected taiwan|aaer` repeats Moran's I without the isolated
balls, which add to its denominator but not to its numerator.

Writes results/linear_null.json.
"""
from __future__ import annotations

import json
from pathlib import Path

import numpy as np
import pandas as pd
import scipy.sparse as sp
from scipy.spatial import cKDTree
from scipy.stats import spearmanr
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import GroupKFold, StratifiedKFold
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


def moran_parts(values: np.ndarray, E: np.ndarray) -> tuple[float, float]:
    """Numerator sum over edges of z_j z_k and denominator sum of z_j^2 (z = v - mean v)."""
    z = values - values.mean()
    return float(np.sum(z[E[:, 0]] * z[E[:, 1]])), float(np.sum(z ** 2))


def score_cf(X, y, folds):
    """Cross-fitted (out-of-fold) logistic score."""
    p = np.empty(len(y))
    for tr, te in folds:
        lr = make_pipeline(StandardScaler(), LogisticRegression(max_iter=5000)).fit(X[tr], y[tr])
        p[te] = lr.predict_proba(X[te])[:, 1]
    return p


def moran_test(X, y, groups, plain, eps, B, seed, extra=None, bm_seed=0):
    """Moran's I of outcome rates on the Ball Mapper graph against two nulls: labels shuffled
    within `plain` groups (all points, or fiscal years) and within `groups` (score bins).
    `extra` adds nulls: ("bins", groups) for another set of bins, ("bern", p) for a parametric
    bootstrap with Y* ~ Bernoulli(p). Every null reports both tails."""
    _, members, edges = ball_mapper_fast(X, eps, seed=bm_seed)
    E = np.array(list(edges.keys()))
    rows = np.concatenate([np.full(len(m), j) for j, m in enumerate(members)])
    M = sp.csr_matrix((np.ones(len(rows)), (rows, np.concatenate(members))), shape=(len(members), len(y)))
    size = np.asarray(M.sum(1)).ravel()
    rate = lambda lab: (M @ lab) / size
    obs = morans_i(rate(y), E)
    num, den = moran_parts(rate(y), E)
    rng = np.random.default_rng(seed)
    out = {"eps": eps, "morans_I": obs, "permutations": B, "balls": len(members), "edges": len(E),
           "isolated_balls": int(len(members) - len(np.unique(E))), "numerator": num, "denominator": den}
    nulls = [("label_null", "bins", plain), ("score_null", "bins", groups)]
    nulls += [(k, *v) for k, v in (extra or {}).items()]
    for name, kind, g in nulls:
        draws, parts = [], []
        for _ in range(B):
            lab = shuffle_within(y, g, rng) if kind == "bins" else (rng.random(len(y)) < g).astype(float)
            r = rate(lab)
            draws.append(morans_i(r, E))
            parts.append(moran_parts(r, E))
        null = np.array(draws)
        parts = np.array(parts)
        out[name] = {"mean": float(null.mean()), "q05": float(np.quantile(null, 0.05)),
                     "q95": float(np.quantile(null, 0.95)), "p": float((1 + (null >= obs).sum()) / (B + 1)),
                     "p_lower": float((1 + (null <= obs).sum()) / (B + 1)),
                     "numerator_mean": float(parts[:, 0].mean()), "denominator_mean": float(parts[:, 1].mean())}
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
    folds = list(StratifiedKFold(5, shuffle=True, random_state=0).split(A, y))
    pcf = score_cf(A, y, folds)
    extra = {"score_null_cf": ("bins", bins_of(pcf, 100)), "score_null_cf20": ("bins", bins_of(pcf, 20)),
             "bern_null": ("bern", score), "bern_null_cf": ("bern", pcf)}
    out = {"moran_score_null": {}}
    for eps in (0.10, 0.15, 0.20):
        r, members = moran_test(A, y, groups, [np.arange(len(y))], eps, 1000, 5, extra=extra)
        out["moran_score_null"][str(eps)] = r
        if eps == 0.15:
            keep = members
    out["seed_stability"] = seed_stability(A, y, groups, [np.arange(len(y))], 0.15)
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
    for name, g in (("neighbours_score_null_cf", bins_of(pcf, 100)),):
        nl = np.array([nb_stat(shuffle_within(y, g, rng)) for _ in range(1000)])
        out[name] = {"k": 10, "obs_share": float(obs_nb), "null_mean": float(nl.mean()),
                     "null_q95": float(np.quantile(nl, 0.95)), "p": float((1 + (nl >= obs_nb).sum()) / 1001)}
    nl = np.array([nb_stat((rng.random(len(y)) < pcf).astype(float)) for _ in range(1000)])
    out["neighbours_bern_null_cf"] = {"k": 10, "obs_share": float(obs_nb), "null_mean": float(nl.mean()),
                                      "null_q95": float(np.quantile(nl, 0.95)), "p": float((1 + (nl >= obs_nb).sum()) / 1001)}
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
    # cross-fitting by firm, so that no firm's other years enter its own score
    folds = list(GroupKFold(5).split(X, y, groups=sub.gvkey.values))
    pcf = score_cf(X, y, folds)
    extra = {"score_null_cf": ("bins", bins_of(pcf, 20, strata=sub.fyear.values)),
             "bern_null": ("bern", score), "bern_null_cf": ("bern", pcf)}
    years = [np.where(sub.fyear.values == t)[0] for t in np.unique(sub.fyear.values)]
    out = {"n": int(len(y)), "cases": int(y.sum()), "firms": int(sub.gvkey.nunique()), "moran_score_null": {}}
    for eps in (0.45, 0.55):
        out["moran_score_null"][str(eps)] = moran_test(X, y, groups, years, eps, 200, 6, extra=extra)[0]
    out["seed_stability"] = seed_stability(X, y, groups, years, 0.55, B=100)
    # neighbour statistic: share of misstating firm-years among the 10 nearest neighbours (same
    # fiscal year) of misstating firm-years; nulls within year, within 20 score bins per year, and
    # within fine cross-fitted bins (about 70 firm-years) per year
    nn = np.full((len(y), 10), -1)
    for t in np.unique(sub.fyear.values):
        idx = np.where(sub.fyear.values == t)[0]
        q = cKDTree(X[idx]).query(X[idx], k=12)[1]
        # drop the query row by identity: with tied (duplicate) points the first neighbour need not be self
        keep = q != np.arange(len(idx))[:, None]
        nn[idx] = idx[np.array([r[k][:10] for r, k in zip(q, keep)])]
    stat = lambda lab: lab[nn[lab == 1]].mean()
    obs = stat(y)
    rng = np.random.default_rng(8)
    fine = bins_of(pcf, 85, strata=sub.fyear.values)
    out["neighbours"] = {"k": 10, "obs_share": float(obs), "base_rate": float(y.mean())}
    for name, g in (("label_null", years), ("score_null", groups), ("score_null_cf_fine", fine)):
        nl = np.array([stat(shuffle_within(y, g, rng)) for _ in range(200)])
        out["neighbours"][name] = {"mean": float(nl.mean()), "q95": float(np.quantile(nl, 0.95)),
                                   "p": float((1 + (nl >= obs).sum()) / 201)}
    return out


def seed_stability(X, y, groups, plain, eps, B=200, seeds=range(1, 6)):
    """Ball Mapper's greedy cover depends on the order in which points are visited; repeat the
    observed Moran's I and the score-null p-value for other seeded orders."""
    rows = []
    for sd in seeds:
        r, _ = moran_test(X, y, groups, plain, eps, B, 100 + sd, bm_seed=sd)
        rows.append({"seed": sd, "balls": r["balls"], "morans_I": r["morans_I"], "label_null_q95": r["label_null"]["q95"],
                     "score_null_mean": r["score_null"]["mean"], "score_null_p": r["score_null"]["p"]})
    return rows


def zone_scatter() -> dict:
    """The danger-zone balls of the Taiwanese graph (eps = 0.15, seed 0) with their failure rates and
    mean scores, recomputed without any permutations, for the figure."""
    df = pd.read_csv(ROOT / "data" / "raw" / "taiwan" / "data.csv")
    y = df["Bankrupt?"].values.astype(float)
    A = df[list(ALTMAN.values())].rank(pct=True).values
    score = score_of(A, y)
    _, members, _ = ball_mapper_fast(A, 0.15, seed=0)
    dz = score >= np.quantile(score, 0.9)
    zb = [m for m in members if dz[m].mean() > 0.5 and len(m) >= 5]
    return {"rate": [float(y[m].mean()) for m in zb], "score": [float(score[m].mean()) for m in zb],
            "size": [len(m) for m in zb]}


def figure(res: dict | None = None) -> None:
    """One column: (a) the danger-zone balls, (b) Moran's I against the two nulls. Redraw alone with
    python3 linear_null.py --figure (reads results/linear_null.json and the Taiwanese data)."""
    import matplotlib.pyplot as plt
    import style
    style.setup()
    if res is None:
        res = json.loads((ROOT / "results" / "linear_null.json").read_text())
    zs = res["taiwan"].pop("_zone_scatter", None) or zone_scatter()
    rho = spearmanr(zs["rate"], zs["score"])[0]
    assert len(zs["rate"]) == res["taiwan"]["zone"]["n_zone_balls"]
    assert abs(rho - res["taiwan"]["zone"]["spearman_rate_vs_score"]) < 1e-9
    fig, ax = plt.subplots(2, 1, figsize=(style.COL_W, 3.85), gridspec_kw={"height_ratios": [1, 1.0]})
    sz = np.array(zs["size"], float)
    a = ax[0]
    a.scatter(zs["score"], np.array(zs["rate"]) * 100, s=3 + 1.6 * sz, color=style.ROSE, alpha=0.55,
              edgecolor=style.INK, lw=0.3, zorder=3)
    a.set_xlabel("mean logistic score of the ball")
    a.set_ylabel("failed firms in the ball (%)")
    style.label(a, "a", f"Taiwan: balls in the danger zone (Spearman {rho:.2f})")
    a.grid(alpha=0.6)
    a.set_axisbelow(True)
    rows = [("Taiwan", k, v) for k, v in res["taiwan"]["moran_score_null"].items()] + \
           [("AAER", k, v) for k, v in res["aaer"]["moran_score_null"].items()]
    a = ax[1]
    for i, (lab, eps, r) in enumerate(rows):
        for j, (key, col, name) in enumerate((("label_null", style.GREY, "labels shuffled"),
                                              ("score_null", style.GOLD, "shuffled within score bins"))):
            q = r[key]
            yy = i + 0.17 * (2 * j - 1)
            a.plot([q["q05"], q["q95"]], [yy, yy], color=col, lw=3.2, solid_capstyle="butt", zorder=2,
                   label=name if i == 0 else None)
        a.plot(r["morans_I"], i, "o", color=style.INK, ms=3.5, zorder=3, label="observed" if i == 0 else None)
    a.set_yticks(range(len(rows)))
    a.set_yticklabels([f"{lab}, $\\varepsilon={float(eps):.2f}$" for lab, eps, _ in rows])
    a.tick_params(axis="y", length=0)
    a.set_ylim(len(rows) - 0.4, -0.6)
    a.set_xlabel("Moran's $I$ of the outcome rate on the graph")
    style.label(a, "b", "Moran's $I$ against the two nulls")
    a.legend(loc="lower right", ncol=1, borderaxespad=0.2)
    a.grid(alpha=0.6, axis="x")
    a.set_axisbelow(True)
    fig.savefig(ROOT / "paper" / "figures" / "linear_null.pdf")
    plt.close(fig)


def moran_connected(X, y, groups, plain, eps, B, seed, bern=None) -> dict:
    """Moran's I on the graph without its isolated balls. Isolated balls add to N, to the mean and to
    the denominator of I but not to its numerator, so at fine radii, where many balls are isolated,
    where the cases fall relative to them moves I. Here N, the mean rate and the denominator are
    taken over the balls that share a point with another ball, under the data and under both nulls
    (and, if `bern` gives fitted probabilities, a Bernoulli bootstrap drawn after them)."""
    _, members, edges = ball_mapper_fast(X, eps, seed=0)
    E = np.array(list(edges.keys()))
    keep = np.unique(E)
    pos = np.full(len(members), -1)
    pos[keep] = np.arange(len(keep))
    Ec = pos[E]
    rows = np.concatenate([np.full(len(members[j]), i) for i, j in enumerate(keep)])
    M = sp.csr_matrix((np.ones(len(rows)), (rows, np.concatenate([members[j] for j in keep]))),
                      shape=(len(keep), len(y)))
    size = np.asarray(M.sum(1)).ravel()
    rate = lambda lab: (M @ lab) / size
    obs = morans_i(rate(y), Ec)
    rng = np.random.default_rng(seed)
    out = {"eps": eps, "balls": len(members), "connected_balls": int(len(keep)), "morans_I": obs, "permutations": B}
    nulls = [("label_null", plain), ("score_null", groups)] + ([("bern_null_cf", bern)] if bern is not None else [])
    for name, g in nulls:
        draw = (lambda: shuffle_within(y, g, rng)) if name != "bern_null_cf" else (lambda: (rng.random(len(y)) < g).astype(float))
        null = np.array([morans_i(rate(draw()), Ec) for _ in range(B)])
        out[name] = {"mean": float(null.mean()), "q05": float(np.quantile(null, 0.05)),
                     "q95": float(np.quantile(null, 0.95)), "p": float((1 + (null >= obs).sum()) / (B + 1)),
                     "p_lower": float((1 + (null <= obs).sum()) / (B + 1))}
    return out


def connected(which: str) -> None:
    """Add "moran_connected" (Moran's I without isolated balls) to results/linear_null.json."""
    path = ROOT / "results" / "linear_null.json"
    res = json.loads(path.read_text())
    if which == "taiwan":
        df = pd.read_csv(ROOT / "data" / "raw" / "taiwan" / "data.csv")
        y = df["Bankrupt?"].values.astype(float)
        A = df[list(ALTMAN.values())].rank(pct=True).values
        groups = bins_of(score_of(A, y), 100)
        folds = list(StratifiedKFold(5, shuffle=True, random_state=0).split(A, y))
        pcf = score_cf(A, y, folds)   # as in taiwan()
        out = {str(e): moran_connected(A, y, groups, [np.arange(len(y))], e, 1000, 31, bern=pcf)
               for e in (0.10, 0.15, 0.20)}
    else:
        df, _ = load()
        sub = df[df.fyear.between(1991, 2014)].reset_index(drop=True)
        X, y = sub[BM_COLS].values, sub.misstate.values.astype(float)
        groups = bins_of(score_of(X, y), 20, strata=sub.fyear.values)
        years = [np.where(sub.fyear.values == t)[0] for t in np.unique(sub.fyear.values)]
        out = {str(e): moran_connected(X, y, groups, years, e, 200, 32) for e in (0.45, 0.55)}
    for k, v in out.items():
        print(which, k, json.dumps(v), flush=True)
    res[which]["moran_connected"] = out
    dump_json(path, res)


def main() -> None:
    res = {"taiwan": taiwan(), "aaer": aaer()}
    figure(res)
    dump_json(ROOT / "results" / "linear_null.json", res)
    print(res)


if __name__ == "__main__":
    import sys
    if "--figure" in sys.argv:
        figure()
    elif "--connected" in sys.argv:
        connected(sys.argv[sys.argv.index("--connected") + 1])
    else:
        main()
