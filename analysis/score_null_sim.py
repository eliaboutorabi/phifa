"""Methods note: size and power of the linear-score null for Ball Mapper and neighbour statistics.

Question. A Ball Mapper graph coloured by a binary outcome shows concentration. Permuting labels
over all points tests "does the outcome depend on X at all?", which is almost never in doubt. The
linear-score null asks the useful question: is there structure beyond a single linear index?
H0: Y is independent of X given w'X.

Nulls compared (each with B = 200 draws):
  label     labels permuted over all points (the usual Ball Mapper null);
  bin_in    labels permuted within 20 equal-count bins of an in-sample logistic score;
  bin_cf    the same with a cross-fitted (5-fold, out-of-fold) score;
  bin_cf_fine  cross-fitted, bins of about 70 points (as in Study 3);
  bern_in   parametric bootstrap, Y* ~ Bernoulli(p-hat), in-sample logistic p-hat;
  bern_cf   the same with cross-fitted p-hat.

Statistics: Moran's I of outcome rates on the Ball Mapper graph (binary weights), upper tail; and
the neighbour statistic of Study 3 (share of outcome cases among the k = 10 nearest neighbours of
outcome cases).

Designs: five-dimensional percentile-rank coordinates of equicorrelated Gaussians (rho = 0.5),
prevalence 5%, n = 2,000 and 7,000, Ball Mapper radius 0.25.
  H0 logit      logit p = a + b s, with s a fixed linear index of the ranks;
  H0 step       p depends on s through a step (single index, non-logistic link);
  H1 additive   logit p linear in the Gaussian scores Phi^{-1}(ranks): monotone in every
                coordinate but not a single index of the ranks (mild non-linearity);
  H1 pocket     H0 logit plus a pocket of about 1% of points, placed off the score gradient, with
                outcome probability 0.4;
  H1 interact   H0 logit plus an interaction b2 (x1 - 1/2)(x2 - 1/2).

Writes results/score_null_sim.json and paper/figures/score_null_power.pdf.
"""
from __future__ import annotations

import sys
from pathlib import Path

import numpy as np
import scipy.sparse as sp
from joblib import Parallel, delayed
from scipy.optimize import brentq
from scipy.spatial import cKDTree
from scipy.special import expit
from scipy.stats import norm, rankdata
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import StratifiedKFold
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

from fraud_analysis import ball_mapper_fast
from util import dump_json

ROOT = Path(__file__).resolve().parents[1]
D, RHO, PREV, EPS, K_NN, B = 5, 0.5, 0.05, 0.25, 10, 200
W = np.array([1.0, 0.8, 0.6, 0.0, -0.4])
W /= np.linalg.norm(W)
NULLS = ["label", "bin_in", "bin_cf", "bin_cf_fine", "bern_in", "bern_cf"]
SCENARIOS = ["H0 logit", "H0 step", "H1 additive", "H1 pocket", "H1 interact", "H0 curved", "H1 off-index", "H0 U-link"]
# "H0 U-link" (appended last so earlier seeds are unchanged): a single index with a symmetric, non-monotone
# link, which a linear logistic score cannot recover; it shows where binning the fitted score stops being valid.


def design(n: int, rng):
    C = np.full((D, D), RHO) + (1 - RHO) * np.eye(D)
    Z = rng.standard_normal((n, D)) @ np.linalg.cholesky(C).T
    X = np.column_stack([rankdata(Z[:, j]) / n for j in range(D)])
    return X, Z


def outcome(kind: str, X, Z, rng):
    s = ((X - 0.5) * np.sqrt(12)) @ W
    s = s / s.std()
    b = 1.6
    if kind == "H0 logit":
        eta = lambda a: a + b * s
    elif kind == "H0 step":
        cut = np.quantile(s, 0.85)
        eta = lambda a: a + 4.0 * (s > cut)
    elif kind == "H0 U-link":
        eta = lambda a: a + 3.0 * np.abs(s)
    elif kind == "H1 additive":
        g = norm.ppf(np.clip(X, 0.5 / len(X), 1 - 0.5 / len(X))) @ W
        g = g / g.std()
        eta = lambda a: a + b * g
    elif kind == "H1 pocket":
        u = np.array([0.0, 0.0, 0.0, 1.0, 0.0])  # orthogonal to W in index space (W[3] = 0)
        c = 0.5 + 0.28 * u
        dist = np.linalg.norm(X - c, axis=1)
        r = np.quantile(dist, 0.01)
        pocket = dist <= r
        a = brentq(lambda a: expit(a + b * s[~pocket]).sum() + 0.4 * pocket.sum() - PREV * len(s), -15, 5)
        p = np.where(pocket, 0.4, expit(a + b * s))
        return (rng.random(len(s)) < p).astype(float)
    elif kind in ("H1 interact", "H0 curved", "H1 off-index"):
        q = 12 * (X[:, 0] - 0.5) * (X[:, 1] - 0.5)
        q = q / q.std()
        # x1 and x2 are correlated and carry the largest weights, so about two thirds of the variance
        # of q is a function of the index s. Split q into that part (a curved link, which H0 allows)
        # and the rest (off the index), and use each as a design of its own.
        m = np.polyval(np.polyfit(s, q, 4), s)
        r = (q - m) / (q - m).std()
        term = {"H1 interact": q, "H0 curved": m, "H1 off-index": r}[kind]
        eta = lambda a: a + b * s + 1.6 * term
    a = brentq(lambda a: expit(eta(a)).mean() - PREV, -15, 5)
    return (rng.random(len(s)) < expit(eta(a))).astype(float)


def scores(X, y, seed):
    model = lambda: make_pipeline(StandardScaler(), LogisticRegression(max_iter=2000))
    p_in = model().fit(X, y).predict_proba(X)[:, 1]
    p_cf = np.empty(len(y))
    for tr, te in StratifiedKFold(5, shuffle=True, random_state=seed).split(X, y):
        p_cf[te] = model().fit(X[tr], y[tr]).predict_proba(X[te])[:, 1]
    return p_in, p_cf


def bins(score, k):
    r = rankdata(score, method="ordinal") - 1
    return np.minimum(k - 1, (r * k) // len(score))


def permute_within(y, groups, Bn, rng):
    n = len(y)
    out = np.empty((n, Bn))
    keys = rng.random((n, Bn))
    for g in np.unique(groups):
        idx = np.where(groups == g)[0]
        order = np.argsort(keys[idx], axis=0)
        out[idx] = y[idx][order]
    return out


def graph(X):
    _, members, edges = ball_mapper_fast(X, EPS, seed=0)
    rows = np.concatenate([np.full(len(m), j) for j, m in enumerate(members)])
    M = sp.csr_matrix((np.ones(len(rows)), (rows, np.concatenate(members))), shape=(len(members), len(X)))
    return M, np.asarray(M.sum(1)).ravel(), np.array(list(edges.keys()))


def moran(Y, M, size, E):
    R = (M @ Y) / size[:, None]
    Zc = R - R.mean(0)
    num = 2 * np.sum(Zc[E[:, 0]] * Zc[E[:, 1]], axis=0)
    den = np.sum(Zc ** 2, axis=0)
    return len(size) / (2 * len(E)) * num / np.where(den > 0, den, np.nan)


def knn_stat(Y, nn):
    return (Y[nn].mean(1) * Y).sum(0) / np.maximum(Y.sum(0), 1)


def one(kind: str, n: int, rep: int) -> dict:
    rng = np.random.default_rng(1000 * n + 17 * rep + SCENARIOS.index(kind))
    X, Z = design(n, rng)
    y = outcome(kind, X, Z, rng)
    M, size, E = graph(X)
    nn = cKDTree(X).query(X, k=K_NN + 1)[1][:, 1:]
    p_in, p_cf = scores(X, y, rep)
    draws = {
        "label": permute_within(y, np.zeros(n, int), B, rng),
        "bin_in": permute_within(y, bins(p_in, 20), B, rng),
        "bin_cf": permute_within(y, bins(p_cf, 20), B, rng),
        "bin_cf_fine": permute_within(y, bins(p_cf, max(10, n // 70)), B, rng),
        "bern_in": (rng.random((n, B)) < p_in[:, None]).astype(float),
        "bern_cf": (rng.random((n, B)) < p_cf[:, None]).astype(float),
    }
    obs_m = moran(y[:, None], M, size, E)[0]
    obs_k = knn_stat(y[:, None], nn)[0]
    out = {"kind": kind, "n": n, "rep": rep, "balls": len(size), "edges": len(E), "cases": int(y.sum())}
    for k, Yb in draws.items():
        nm, nk = moran(Yb, M, size, E), knn_stat(Yb, nn)
        nm = nm[np.isfinite(nm)]
        out[f"moran_{k}_p"] = float((1 + (nm >= obs_m).sum()) / (len(nm) + 1))
        out[f"moran_{k}_plow"] = float((1 + (nm <= obs_m).sum()) / (len(nm) + 1))
        out[f"knn_{k}_p"] = float((1 + (nk >= obs_k).sum()) / (B + 1))
    return out


def main(reps: int, only: list[str] | None = None, n_jobs: int = -1) -> None:
    """Run the designs in `only` (default: all) and merge them into data/score_null_sim.csv."""
    import pandas as pd
    todo = only or SCENARIOS
    jobs = [(k, n, r) for k in todo for n in (2000, 7000) for r in range(reps)]
    res = Parallel(n_jobs=n_jobs, verbose=0)(delayed(one)(*j) for j in jobs)
    df = pd.DataFrame(res)
    path = ROOT / "data" / "score_null_sim.csv"
    if only and path.exists():
        old = pd.read_csv(path)
        df = pd.concat([old[~old.kind.isin(todo)], df], ignore_index=True)
    df.to_csv(path, index=False)
    summarise(df)


def design_checks(n: int = 50_000, seed: int = 99) -> dict:
    """Facts about the designs quoted in the methods note, on one large sample."""
    from sklearn.metrics import roc_auc_score
    rng = np.random.default_rng(seed)
    X, Z = design(n, rng)
    s = ((X - 0.5) * np.sqrt(12)) @ W
    s = s / s.std()
    q = 12 * (X[:, 0] - 0.5) * (X[:, 1] - 0.5)
    q = q / q.std()
    m = np.polyval(np.polyfit(s, q, 4), s)
    g = norm.ppf(np.clip(X, 0.5 / n, 1 - 0.5 / n)) @ W
    g = g / g.std()
    b = bins(s, n // 70).astype(int)
    within = lambda v: 1 - np.var(v - np.bincount(b, v)[b] / np.bincount(b)[b]) / np.var(v)
    a = brentq(lambda a: expit(a + 1.6 * s).mean() - PREV, -15, 5)
    p = expit(a + 1.6 * s)
    y = (rng.random(n) < p).astype(int)
    return {"n": n, "auc_true_prob_logit": float(roc_auc_score(y, p)),
            "r2_interaction_on_index_quartic": float(np.var(m) / np.var(q)),
            "r2_offindex_on_fine_index_bins": float(within((q - m) / (q - m).std())),
            "r2_additive_on_fine_index_bins": float(within(g)),
            "corr_additive_index": float(np.corrcoef(g, s)[0, 1])}


def add_designs(reps: int, kinds: list[str], n_jobs: int = -1) -> None:
    """Run extra designs and merge their rows into results/score_null_sim.json without rerunning the others
    (each replication has its own seed, so the result is the same as a full rerun)."""
    import json

    import pandas as pd
    jobs = [(k, n, r) for k in kinds for n in (2000, 7000) for r in range(reps)]
    df = pd.DataFrame(Parallel(n_jobs=n_jobs, verbose=0)(delayed(one)(*j) for j in jobs))
    df.to_csv(ROOT / "data" / "score_null_sim_extra.csv", index=False)
    path = ROOT / "results" / "score_null_sim.json"
    R = json.loads(path.read_text())
    R["results"].update(rejection_table(df))
    dump_json(path, R)


def rejection_table(df) -> dict:
    table = {}
    for (k, n), g in df.groupby(["kind", "n"]):
        ent = {"reps": len(g), "balls_median": float(g.balls.median()), "cases_median": float(g.cases.median())}
        for stat in ("moran", "knn"):
            for nl in NULLS:
                p = g[f"{stat}_{nl}_p"].values
                r5, r1 = (p <= 0.05).mean(), (p <= 0.01).mean()
                ent[f"{stat}_{nl}"] = {"reject_05": float(r5), "reject_01": float(r1),
                                       "mc_se": float(np.sqrt(r5 * (1 - r5) / len(p)))}
                if stat == "moran":
                    lo = g[f"moran_{nl}_plow"].values
                    ent[f"moran_{nl}"]["reject_05_twosided"] = float(((p <= 0.025) | (lo <= 0.025)).mean())
                    ent[f"moran_{nl}"]["reject_05_lower"] = float((lo <= 0.05).mean())
        table.setdefault(k, {})[str(n)] = ent
    return table


def summarise(df=None) -> None:
    """Rejection rates at 5% and 1% from data/score_null_sim.csv -> results/score_null_sim.json."""
    import pandas as pd
    if df is None:
        df = pd.read_csv(ROOT / "data" / "score_null_sim.csv")
    table = rejection_table(df)
    dump_json(ROOT / "results" / "score_null_sim.json",
              {"design": {"d": D, "rho": RHO, "prevalence": PREV, "eps": EPS, "k": K_NN, "draws": B,
                          "reps": int(df.groupby(["kind", "n"]).size().min()), "alpha": 0.05},
               "design_checks": design_checks(), "results": table})
    for k in [k for k in SCENARIOS if k in table]:
        for n in ("2000", "7000"):
            e = table[k][n]
            print(k, n, " ".join(f"{nl}:{e['moran_' + nl]['reject_05_twosided']:.2f}/{e['knn_' + nl]['reject_05']:.2f}"
                                 for nl in NULLS), flush=True)


def figure() -> None:
    """Rejection rates at the 5% level by design and sample size, for Moran's I and the neighbour
    statistic, drawn at the paper's text width from results/score_null_sim.json."""
    import json

    import matplotlib.pyplot as plt

    import style
    style.setup()
    R = json.loads((ROOT / "results" / "score_null_sim.json").read_text())["results"]
    order = ["H0 logit", "H0 step", "H0 curved", "H0 U-link", "H1 additive", "H1 pocket", "H1 interact",
             "H1 off-index"]
    order = [k for k in order if k in R]
    rows = [(k, n) for k in order for n in ("2000", "7000")]
    gap = 0.45                                         # extra space between designs
    y = -np.array([i + gap * (i // 2) for i in range(len(rows))], float)
    n_h0 = 2 * sum(k.startswith("H0") for k in order)
    show = [("label", style.GREY, "o", "labels shuffled"), ("bin_cf", style.BLUE, "s", "20 score bins"),
            ("bin_cf_fine", style.GOLD, "D", "fine score bins"),
            ("bern_cf", style.VIOLET, "^", "Bernoulli bootstrap")]
    fig, ax = plt.subplots(1, 2, figsize=(style.TEXT_W, 3.35), sharey=True)
    for m, (a, (stat, key, title)) in enumerate(zip(ax, (("moran", "reject_05_twosided", "Moran's $I$ on the graph, two-sided"),
                                                         ("knn", "reject_05", "neighbour statistic, upper tail")))):
        a.axhspan(y[n_h0 - 1] - 0.5 - gap / 2, y[0] + 0.5, color=style.LIGHT, alpha=0.45, lw=0, zorder=0)
        for j, (nl, c, mk, lab) in enumerate(show):
            v = [R[k][n][f"{stat}_{nl}"][key] * 100 for k, n in rows]
            a.scatter(v, y + 0.27 - 0.18 * j, color=c, marker=mk, s=9, lw=0, label=lab, zorder=3)
        a.axvline(5, color=style.INK, lw=0.6, ls=(0, (3, 1.5)), zorder=2)
        a.set_xlim(-2, 102)
        a.set_ylim(y[-1] - 0.6, y[0] + 0.6)
        a.set_xticks([0, 25, 50, 75, 100])
        a.grid(axis="x", zorder=0)
        a.set_xlabel("rejection rate at the 5% level (%)")
        style.label(a, "ab"[m], title)
    names = {"H0 logit": "logistic link", "H0 step": "step link", "H0 curved": "curved link",
             "H0 U-link": "U-shaped link", "H1 additive": "additive", "H1 pocket": "pocket",
             "H1 interact": "interaction", "H1 off-index": "off-index"}
    ax[0].set_yticks(y)
    ax[0].set_yticklabels([f"{'$H_0$' if k.startswith('H0') else '$H_1$'} {names[k]}, $n$ = {int(n):,}"
                           for k, n in rows])
    ax[1].tick_params(axis="y", length=0)
    h, l = ax[0].get_legend_handles_labels()
    fig.legend(h, l, loc="outside lower center", ncol=4, fontsize=7, markerscale=1.3)
    fig.savefig(ROOT / "paper" / "figures" / "score_null_power.pdf")
    plt.close(fig)


if __name__ == "__main__":
    if "--figure" in sys.argv:
        figure()
    else:
        main(int(sys.argv[1]) if len(sys.argv) > 1 else 200)
