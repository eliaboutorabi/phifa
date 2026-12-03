"""Study 3: the shape of corporate failure (UCI Taiwanese bankruptcy data).

6,819 Taiwanese listed firms, 1999-2009, 220 bankrupt (Liang et al. 2016).
We place firms in an Altman-style five-dimensional ratio space (rank-transformed)
  X1 working capital / total assets
  X2 retained earnings / total assets
  X3 ROA before interest (EBIT/TA analogue)
  X4 equity / liabilities
  X5 total asset turnover
and ask (i) how bankrupt firms sit in that space (Ball Mapper, neighbourhood
statistics, Moran's I) and (ii) whether local persistent homology adds
predictive information beyond the ratios and ordinary local geometry.
"""

from __future__ import annotations

import json
import warnings
from pathlib import Path

import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
from joblib import Parallel, delayed
from scipy.spatial import cKDTree
from scipy.spatial.distance import pdist
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import average_precision_score, roc_auc_score
from sklearn.model_selection import RepeatedStratifiedKFold
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

import style
from util import dump_json
import tda
from fraud_analysis import ball_mapper_fast, morans_i

warnings.filterwarnings("ignore")
ROOT = Path(__file__).resolve().parents[1]
FIG, RES, WEB = ROOT / "paper" / "figures", ROOT / "results", ROOT / "static" / "data"
style.setup()

ALTMAN = {
    "X1 WC/TA": " Working Capital to Total Assets",
    "X2 RE/TA": " Retained Earnings to Total Assets",
    "X3 ROA": " ROA(A) before interest and % after tax",
    "X4 Equity/Liab": " Equity to Liability",
    "X5 Asset turnover": " Total Asset Turnover",
}
K = 30


def local_features(Y: np.ndarray, k: int = K) -> pd.DataFrame:
    tree = cKDTree(Y)
    dist, nn = tree.query(Y, k=k + 1)
    centre = np.median(Y, 0)
    rows = []
    for i in range(len(Y)):
        cloud = Y[nn[i]]
        s = tda.summary(cloud)
        mpd = pdist(cloud).mean()
        sn = tda.summary(cloud / mpd)
        ev = np.sort(np.maximum(np.linalg.eigvalsh(np.cov((cloud - cloud.mean(0)).T)), 0))[::-1]
        rows.append({
            "geo_knn_mean": dist[i, 1:].mean(), "geo_knn_max": dist[i, -1],
            "geo_centrality": np.linalg.norm(Y[i] - centre), "geo_pc1_share": ev[0] / ev.sum(),
            "geo_local_dim": ev.sum() ** 2 / (ev ** 2).sum(),
            "geo_offset": np.linalg.norm(Y[i] - cloud.mean(0)) / mpd,
            "tda_h0_total": s["h0_total"], "tda_h0_max": s["h0_max"], "tda_h1_total": s["h1_total"],
            "tda_h1_max": s["h1_max"], "tda_h1_L2": s["h1_L2"], "tda_h1_count": s["h1_count"],
            "tda_h1_entropy": s["h1_entropy"], "tdan_h0_total": sn["h0_total"],
            "tdan_h1_total": sn["h1_total"], "tdan_h1_max": sn["h1_max"], "tdan_h1_entropy": sn["h1_entropy"],
        })
    return pd.DataFrame(rows)


def train_ranks(raw: np.ndarray, tr: np.ndarray) -> np.ndarray:
    """Percentile ranks from the training rows only (pandas' average pct rank for training rows,
    the training ECDF mid-rank for held-out rows)."""
    out = np.empty(raw.shape, float)
    for j in range(raw.shape[1]):
        srt = np.sort(raw[tr, j])
        lo, hi = np.searchsorted(srt, raw[:, j], "left"), np.searchsorted(srt, raw[:, j], "right")
        out[:, j] = (lo + hi + 1) / 2 / len(srt)
    return out


def local_features_inductive(Y: np.ndarray, tr: np.ndarray, k: int = K) -> pd.DataFrame:
    """local_features with a training reference bank: every firm's cloud is the firm plus its k nearest
    TRAINING firms (a training firm never counts itself), so held-out firms never see each other.
    With tr = all rows this equals local_features(Y)."""
    bank = Y[tr]
    tree = cKDTree(bank)
    centre = np.median(bank, 0)
    pos = -np.ones(len(Y), int)
    pos[tr] = np.arange(len(tr))
    dist, nn = tree.query(Y, k=k + 1)
    rows = []
    for i in range(len(Y)):
        keep = nn[i] != pos[i]
        if keep.all():
            keep[-1] = False
        d, ii = dist[i][keep][:k], nn[i][keep][:k]
        cloud = np.vstack([Y[i], bank[ii]])
        s = tda.summary(cloud)
        mpd = pdist(cloud).mean()
        sn = tda.summary(cloud / mpd)
        ev = np.sort(np.maximum(np.linalg.eigvalsh(np.cov((cloud - cloud.mean(0)).T)), 0))[::-1]
        rows.append({
            "geo_knn_mean": d.mean(), "geo_knn_max": d[-1],
            "geo_centrality": np.linalg.norm(Y[i] - centre), "geo_pc1_share": ev[0] / ev.sum(),
            "geo_local_dim": ev.sum() ** 2 / (ev ** 2).sum(),
            "geo_offset": np.linalg.norm(Y[i] - cloud.mean(0)) / mpd,
            "tda_h0_total": s["h0_total"], "tda_h0_max": s["h0_max"], "tda_h1_total": s["h1_total"],
            "tda_h1_max": s["h1_max"], "tda_h1_L2": s["h1_L2"], "tda_h1_count": s["h1_count"],
            "tda_h1_entropy": s["h1_entropy"], "tdan_h0_total": sn["h0_total"],
            "tdan_h1_total": sn["h1_total"], "tdan_h1_max": sn["h1_max"], "tdan_h1_entropy": sn["h1_entropy"],
        })
    return pd.DataFrame(rows)


def cv_eval(X: np.ndarray, y: np.ndarray, kind: str, n_rep: int = 10) -> pd.DataFrame:
    cv = RepeatedStratifiedKFold(n_splits=5, n_repeats=n_rep, random_state=0)

    def job(fold, tr, te):
        if kind == "logit":
            m = make_pipeline(StandardScaler(), LogisticRegression(max_iter=5000, class_weight="balanced"))
        else:
            m = HistGradientBoostingClassifier(max_iter=300, learning_rate=0.05, max_leaf_nodes=15,
                                               l2_regularization=1.0, class_weight="balanced", random_state=fold)
        Xf = X(fold, tr, te) if callable(X) else X
        m.fit(Xf[tr], y[tr])
        p = m.predict_proba(Xf[te])[:, 1]
        return {"fold": fold, "auc": roc_auc_score(y[te], p), "ap": average_precision_score(y[te], p)}

    out = Parallel(n_jobs=-1)(delayed(job)(f, tr, te) for f, (tr, te) in enumerate(cv.split(np.zeros((len(y), 1)), y)))
    return pd.DataFrame(out)


def cover_half(y: np.ndarray, members: list) -> float:
    """Share of firms in the highest-rate balls (ties broken by ball order) that together hold half of the
    bankrupt firms."""
    rate = np.array([y[m].mean() for m in members])
    seen = np.zeros(len(y), bool)
    tot = y.sum()
    for i in np.argsort(-rate, kind="stable"):
        seen[members[i]] = True
        if y[seen].sum() >= 0.5 * tot:
            break
    return float(seen.mean())


def bankrupt_neighbour_stats(Y, y, k=10, B=1000, seed=0):
    """Share of a bankrupt firm's k nearest neighbours that are bankrupt, vs label permutation."""
    tree = cKDTree(Y)
    _, nn = tree.query(Y, k=k + 1)
    nn = nn[:, 1:]
    obs = y[nn[y == 1]].mean()
    rng = np.random.default_rng(seed)
    null = []
    for _ in range(B):
        yp = rng.permutation(y)
        null.append(yp[nn[yp == 1]].mean())
    null = np.array(null)
    return {"k": k, "obs_share_bankrupt_neighbours": float(obs), "null_mean": float(null.mean()),
            "null_q95": float(np.quantile(null, 0.95)), "p": float((1 + (null >= obs).sum()) / (B + 1)),
            "lift": float(obs / y.mean()),
            "share_bankrupt_with_no_bankrupt_neighbour": float((y[nn[y == 1]].sum(1) == 0).mean())}


def main() -> None:
    df = pd.read_csv(ROOT / "data" / "raw" / "taiwan" / "data.csv")
    y = df["Bankrupt?"].values.astype(int)
    A = df[list(ALTMAN.values())].rank(pct=True).values
    all95 = df.drop(columns=["Bankrupt?"]).values
    L = local_features(A)
    geo = L[[c for c in L.columns if c.startswith("geo_")]].values
    top = L[[c for c in L.columns if c.startswith("tda")]].values
    res: dict = {"n": int(len(y)), "n_bankrupt": int(y.sum()), "k_local": K}

    # (i) Shape of failure
    res["neighbours"] = {str(k): bankrupt_neighbour_stats(A, y, k) for k in (5, 10, 20)}
    bm = {}
    keep = None
    for eps in (0.10, 0.15, 0.20):
        centres, members, edges = ball_mapper_fast(A, eps, seed=0)
        E = np.array(list(edges.keys()))
        rate = np.array([y[m].mean() for m in members])
        sizes = np.array([len(m) for m in members])
        I = morans_i(rate, E)
        rng = np.random.default_rng(2)
        perms = [rng.permutation(y) for _ in range(500)]
        In = np.array([morans_i(np.array([yp[m].mean() for m in members]), E) for yp in perms])
        # concentration: share of firms in the smallest set of balls (by rate) covering half of the bankrupt
        # firms, against the same label permutations (balls of one failed firm have rate 1, so at small radii
        # the statistic is driven by singletons and is no smaller than chance)
        cover = cover_half(y, members)
        cover_null = np.array([cover_half(yp, members) for yp in perms])
        bm[str(eps)] = {"n_balls": int(len(centres)), "n_edges": int(len(E)),
                        "morans_I": I, "morans_I_null_q95": float(np.quantile(In, 0.95)),
                        "morans_I_p": float((1 + (In >= I).sum()) / (len(In) + 1)),
                        "balls_with_any_bankrupt": int((rate > 0).sum()),
                        "firm_share_to_cover_half_of_bankrupt": cover,
                        "cover_half_null_mean": float(cover_null.mean()),
                        "cover_half_p_lower": float((1 + (cover_null <= cover).sum()) / (len(cover_null) + 1)),
                        "singleton_balls": int((sizes == 1).sum()),
                        "max_ball_rate": float(rate[sizes >= 10].max())}
        if eps == 0.15:
            keep = (centres, members, edges, rate, sizes)
    res["ball_mapper"] = bm

    # Altman-style linear "danger zone" (bottom decile of an in-sample logistic score)
    lr = make_pipeline(StandardScaler(), LogisticRegression(max_iter=5000)).fit(A, y)
    score = lr.predict_proba(A)[:, 1]
    dz = score >= np.quantile(score, 0.9)
    centres, members, edges, rate, sizes = keep
    dz_balls = [i for i, m in enumerate(members) if dz[m].mean() > 0.5 and len(m) >= 5]
    dz_rates = np.array([y[members[i]].mean() for i in dz_balls])
    res["danger_zone"] = {"share_firms": float(dz.mean()), "bankrupt_rate_in_zone": float(y[dz].mean()),
                          "share_of_bankrupt_in_zone": float(y[dz].sum() / y.sum()),
                          "n_zone_balls": len(dz_balls),
                          "zone_ball_rate_quantiles": np.quantile(dz_rates, [0, 0.25, 0.5, 0.75, 1]).round(3).tolist(),
                          "zone_balls_with_zero_bankrupt": int((dz_rates == 0).sum())}

    # (ii) Predictive value: repeated stratified 5-fold CV (10 repeats)
    specs = {
        "Altman-5 logit": (A, "logit"),
        "Altman-5 + geo logit": (np.hstack([A, geo]), "logit"),
        "Altman-5 + TDA logit": (np.hstack([A, top]), "logit"),
        "Altman-5 + geo + TDA logit": (np.hstack([A, geo, top]), "logit"),
        "Altman-5 GBM": (A, "gbm"),
        "Altman-5 + geo + TDA GBM": (np.hstack([A, geo, top]), "gbm"),
        "All-95 GBM": (all95, "gbm"),
        "All-95 + geo GBM": (np.hstack([all95, geo]), "gbm"),
        "All-95 + TDA GBM": (np.hstack([all95, top]), "gbm"),
        "All-95 + geo + TDA GBM": (np.hstack([all95, geo, top]), "gbm"),
    }
    cvres = {}
    folds = {}
    for name, (X, kind) in specs.items():
        r = cv_eval(X, y, kind)
        folds[name] = r
        cvres[name] = {"auc_mean": float(r.auc.mean()), "auc_sd": float(r.auc.std()),
                       "ap_mean": float(r.ap.mean()), "ap_sd": float(r.ap.std())}
    for a, b in (("Altman-5 + geo logit", "Altman-5 logit"), ("Altman-5 + TDA logit", "Altman-5 logit"),
                 ("Altman-5 + geo + TDA logit", "Altman-5 + geo logit"),
                 ("All-95 + TDA GBM", "All-95 GBM"), ("All-95 + geo + TDA GBM", "All-95 + geo GBM")):
        d = folds[a].auc.values - folds[b].auc.values
        dap = folds[a].ap.values - folds[b].ap.values
        # fold differences are correlated across repeats; report mean and the share of folds with gain
        cvres[f"{a} minus {b}"] = {"d_auc_mean": float(d.mean()), "d_auc_share_positive": float((d > 0).mean()),
                                    "d_ap_mean": float(dap.mean()), "d_ap_share_positive": float((dap > 0).mean())}
    res["cv"] = cvres
    dump_json(RES / "bankruptcy.json", res)
    print(json.dumps(res, indent=1, default=str))

    # Web export: firms in Altman rank space (CC BY 4.0 data) + Ball Mapper at eps=0.15
    web = {"dims": list(ALTMAN.keys()),
           "points": np.round(A, 4).tolist(), "bankrupt": y.tolist(),
           "ballmapper": {"eps": 0.15, "nodes": [{"id": i, "size": int(sizes[i]), "rate": round(float(rate[i]), 4),
                                                   "bankrupt": int(y[members[i]].sum()),
                                                   "centre": np.round(A[centres[i]], 3).tolist()}
                                                  for i in range(len(centres))],
                          "links": [{"source": int(a), "target": int(b), "w": int(w)} for (a, b), w in edges.items()]},
           "cv": cvres}
    dump_json(WEB / "bankruptcy.json", web, compact=True)
    figure(A, keep, cvres)


def figure(A=None, keep=None, cv=None) -> None:
    """(a) Ball Mapper graph at eps = 0.15, placed at the PCA of the ball centres, coloured by the
    failure rate; (b, c) cross-validated AUC and AP by feature set. With no arguments the graph is
    rebuilt from the data (it is deterministic) and the scores are read from results/bankruptcy.json."""
    from matplotlib.collections import LineCollection
    from matplotlib.ticker import PercentFormatter
    from sklearn.decomposition import PCA
    if A is None:
        df = pd.read_csv(ROOT / "data" / "raw" / "taiwan" / "data.csv")
        y = df["Bankrupt?"].values.astype(int)
        A = df[list(ALTMAN.values())].rank(pct=True).values
        centres, members, edges = ball_mapper_fast(A, 0.15, seed=0)
        keep = (centres, members, edges, np.array([y[m].mean() for m in members]),
                np.array([len(m) for m in members]))
    if cv is None:
        cv = json.loads((RES / "bankruptcy.json").read_text())["cv"]
    centres, members, edges, rate, sizes = keep
    C2 = PCA(2).fit(A).transform(A[centres])
    fig, ax = plt.subplots(1, 3, figsize=(style.TEXT_W, 2.45), gridspec_kw={"width_ratios": [1.32, 1, 0.62]})
    a = ax[0]
    a.add_collection(LineCollection([C2[[p, q]] for (p, q) in edges], colors=style.LIGHT, linewidths=0.3,
                                    zorder=1, rasterized=True))
    o = np.argsort(rate)
    s = 2 + 34 * np.sqrt(sizes / sizes.max())
    sc = a.scatter(C2[o, 0], C2[o, 1], s=s[o], c=rate[o] * 100, cmap="magma_r", vmin=0, vmax=30,
                   edgecolor=style.INK, linewidth=0.15, zorder=2)
    cb = fig.colorbar(sc, ax=a, shrink=0.85, pad=0.01, aspect=20, extend="max")
    cb.set_label("share of failed firms in the ball", fontsize=7)
    cb.ax.yaxis.set_major_formatter(PercentFormatter(decimals=0))
    cb.ax.tick_params(labelsize=6.5, width=0.4, length=2)
    cb.outline.set_linewidth(0.4)
    a.set_xticks([])
    a.set_yticks([])
    a.set_xlabel("first principal component of the ranks")
    a.set_ylabel("second principal component")
    a.set_aspect("equal", adjustable="datalim")
    style.label(a, "a", "Ball Mapper, $\\varepsilon=0.15$")
    rows = [("Altman-5 logit", "5 ranks, logit"), ("Altman-5 + geo logit", "+ geometry"),
            ("Altman-5 + TDA logit", "+ topology"), ("Altman-5 + geo + TDA logit", "+ geometry + topology"), None,
            ("Altman-5 GBM", "5 ranks, boosting"), ("Altman-5 + geo + TDA GBM", "+ geometry + topology"), None,
            ("All-95 GBM", "95 ratios, boosting"), ("All-95 + geo GBM", "+ geometry"),
            ("All-95 + TDA GBM", "+ topology"), ("All-95 + geo + TDA GBM", "+ geometry + topology")]
    ys, labs, keys = [], [], []
    yv = 0.0
    for r in rows:
        if r is None:
            yv += 0.6
            continue
        ys.append(-yv)
        keys.append(r[0])
        labs.append(r[1])
        yv += 1
    cols = [style.BLUE if "TDA" in k else (style.TEAL if "geo" in k else style.GOLD) for k in keys]
    for p, (m, sd, lim, lab) in zip(ax[1:], (("auc_mean", "auc_sd", (0.885, 0.965), "AUC, mean $\\pm$ s.d. over 50 folds"),
                                            ("ap_mean", "ap_sd", (0.22, 0.57), "AP, mean $\\pm$ s.d."))):
        for yy, k, c in zip(ys, keys, cols):
            mu, e = cv[k][m], cv[k][sd]
            p.plot([mu - e, mu + e], [yy, yy], color=c, lw=0.9, solid_capstyle="butt")
            p.plot(mu, yy, "o", ms=3.4, color=c, mec="white", mew=0.3)
        p.set_yticks(ys)
        p.set_ylim(min(ys) - 0.6, 0.6)
        p.set_xlim(*lim)
        p.grid(axis="x")
        p.set_xlabel(lab)
    ax[1].set_yticklabels(labs)
    for t, k in zip(ax[1].get_yticklabels(), keys):
        if not t.get_text().startswith("+"):
            t.set_fontweight("bold")
    ax[2].set_yticklabels([])
    ax[2].tick_params(axis="y", length=0)
    style.label(ax[1], "b", "cross-validated AUC")
    style.label(ax[2], "c", "average precision")
    fig.savefig(FIG / "bankruptcy.pdf")
    plt.close(fig)


def main_inductive(n_rep: int = 10) -> None:
    """Prediction block only, with ranks and local features rebuilt inside every training fold.
    Writes results/bankruptcy_cv_inductive.json."""
    df = pd.read_csv(ROOT / "data" / "raw" / "taiwan" / "data.csv")
    y = df["Bankrupt?"].values.astype(int)
    raw5 = df[list(ALTMAN.values())].values
    all95 = df.drop(columns=["Bankrupt?"]).values
    cache: dict = {}

    def fold_feats(fold, tr):
        if fold not in cache:
            Ai = train_ranks(raw5, tr)
            L = local_features_inductive(Ai, tr)
            cache.clear()
            cache[fold] = (Ai, L[[c for c in L.columns if c.startswith("geo_")]].values,
                           L[[c for c in L.columns if c.startswith("tda")]].values)
        return cache[fold]

    def build(*blocks):
        def f(fold, tr, te):
            Ai, geo, top = fold_feats(fold, tr)
            parts = {"A": Ai, "geo": geo, "top": top, "all95": all95}
            return np.hstack([parts[b] for b in blocks])
        return f

    specs = {
        "Altman-5 logit": (build("A"), "logit"),
        "Altman-5 + geo logit": (build("A", "geo"), "logit"),
        "Altman-5 + TDA logit": (build("A", "top"), "logit"),
        "Altman-5 + geo + TDA logit": (build("A", "geo", "top"), "logit"),
        "All-95 GBM": (all95, "gbm"),
        "All-95 + geo GBM": (build("all95", "geo"), "gbm"),
        "All-95 + TDA GBM": (build("all95", "top"), "gbm"),
        "All-95 + geo + TDA GBM": (build("all95", "geo", "top"), "gbm"),
    }
    # loop folds outermost so that each fold's features are built once
    cv = RepeatedStratifiedKFold(n_splits=5, n_repeats=n_rep, random_state=0)
    rows = []
    for fold, (tr, te) in enumerate(cv.split(np.zeros((len(y), 1)), y)):
        for name, (X, kind) in specs.items():
            Xf = X(fold, tr, te) if callable(X) else X
            if kind == "logit":
                m = make_pipeline(StandardScaler(), LogisticRegression(max_iter=5000, class_weight="balanced"))
            else:
                m = HistGradientBoostingClassifier(max_iter=300, learning_rate=0.05, max_leaf_nodes=15,
                                                   l2_regularization=1.0, class_weight="balanced", random_state=fold)
            p = m.fit(Xf[tr], y[tr]).predict_proba(Xf[te])[:, 1]
            rows.append({"spec": name, "fold": fold, "auc": roc_auc_score(y[te], p),
                         "ap": average_precision_score(y[te], p)})
    D = pd.DataFrame(rows)
    folds = {k: g.sort_values("fold").reset_index(drop=True) for k, g in D.groupby("spec")}
    cvres = {k: {"auc_mean": float(r.auc.mean()), "auc_sd": float(r.auc.std()),
                 "ap_mean": float(r.ap.mean()), "ap_sd": float(r.ap.std())} for k, r in folds.items()}
    for a, b in (("Altman-5 + geo logit", "Altman-5 logit"), ("Altman-5 + TDA logit", "Altman-5 logit"),
                 ("Altman-5 + geo + TDA logit", "Altman-5 + geo logit"),
                 ("All-95 + TDA GBM", "All-95 GBM"), ("All-95 + geo + TDA GBM", "All-95 + geo GBM")):
        d = folds[a].auc.values - folds[b].auc.values
        dap = folds[a].ap.values - folds[b].ap.values
        cvres[f"{a} minus {b}"] = {"d_auc_mean": float(d.mean()), "d_auc_share_positive": float((d > 0).mean()),
                                    "d_ap_mean": float(dap.mean()), "d_ap_share_positive": float((dap > 0).mean())}
    dump_json(RES / "bankruptcy_cv_inductive.json", {"n_rep": n_rep, "cv": cvres})
    print(json.dumps(cvres, indent=1))


if __name__ == "__main__":
    import sys
    if "--inductive" in sys.argv:
        main_inductive()
    elif "--figure" in sys.argv:        # redraw paper/figures/bankruptcy.pdf from results/bankruptcy.json
        figure()
    else:
        main()
