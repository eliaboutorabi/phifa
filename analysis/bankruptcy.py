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
    figure(A, y, keep, folds)


def figure(A, y, keep, folds) -> None:
    centres, members, edges, rate, sizes = keep
    from sklearn.decomposition import PCA
    P = PCA(2).fit(A)
    C2 = P.transform(A[centres])
    fig, ax = plt.subplots(1, 2, figsize=(7.0, 3.0), gridspec_kw={"width_ratios": [1.25, 1]})
    for (a, b), w in edges.items():
        ax[0].plot(C2[[a, b], 0], C2[[a, b], 1], color=style.LIGHT, lw=0.3, zorder=1)
    sc = ax[0].scatter(C2[:, 0], C2[:, 1], s=6 + 0.6 * sizes, c=rate, cmap="magma_r", vmin=0, vmax=0.3,
                       edgecolor=style.INK, linewidth=0.2, zorder=2)
    cb = fig.colorbar(sc, ax=ax[0], shrink=0.8)
    cb.set_label("bankrupt share in ball")
    ax[0].set_xlabel("PC 1 of Altman-style rank space")
    ax[0].set_ylabel("PC 2")
    ax[0].set_title("Ball Mapper, $\\varepsilon=0.15$ (balls placed at PCA of centres)")
    names = list(folds.keys())
    means = [folds[n].auc.mean() for n in names]
    sds = [folds[n].auc.std() for n in names]
    cols = [style.BLUE if "TDA" in n else (style.TEAL if "geo" in n else style.GOLD) for n in names]
    ax[1].barh(range(len(names)), means, xerr=sds, color=cols, alpha=0.85, error_kw={"lw": 0.6})
    ax[1].set_yticks(range(len(names)))
    ax[1].set_yticklabels(names, fontsize=6.5)
    ax[1].set_xlim(0.8, 1.0)
    ax[1].set_xlabel("AUC (5-fold CV, 10 repeats)")
    ax[1].invert_yaxis()
    fig.tight_layout()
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
    else:
        main()
