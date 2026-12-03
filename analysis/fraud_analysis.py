"""Study 2, step 2: does local topology add out-of-time information about
accounting fraud beyond raw financial data and ordinary geometry?

Protocol follows Bao et al. (2020) and their public code (run_RUSBoost.m):
  * test years 2003-2008, training years 1991..(test-2) (two-year gap);
  * serial-fraud handling: training firm-years whose AAER id (p_aaer) also
    appears among the test year's fraud observations are recoded to 0;
  * RUSBoost, 300 trees, learning rate 0.1, min leaf size 5, 1:1 undersampling. This is the
    imbalanced-learn RUSBoost: SAMME boosting of unpruned trees, which stops adding trees once one
    reaches a weighted error of one half (114-227 trees on the raw items). Bao et al. used MATLAB's RUSBoost
    (AdaBoost.M2 on shallow trees), so it matches their settings, not their learner;
  * histogram gradient boosting, at most 400 iterations, with scikit-learn's automatic early stopping
    (on for more than 10,000 rows: a random 10% validation split, so fits on the raw items stop after 38-88 iterations);
    fraud_protocol_check.py records the fitted sizes and the serial-fraud recode counts;
  * AUC and NDCG@k (k = top 1%) per test year, averaged over years.

Also: Ball Mapper of the pooled firm-year cloud and a spatial-autocorrelation
test (Moran's I of fraud rates over the Ball Mapper graph) against a
within-year label-permutation null.
"""

from __future__ import annotations

import hashlib
import json
import warnings
from pathlib import Path

import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
from imblearn.ensemble import RUSBoostClassifier
from joblib import Parallel, delayed
from scipy.spatial import cKDTree
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.metrics import roc_auc_score
from sklearn.tree import DecisionTreeClassifier

import style
from util import dump_json

warnings.filterwarnings("ignore")
ROOT = Path(__file__).resolve().parents[1]
FIG, RES, WEB = ROOT / "paper" / "figures", ROOT / "results", ROOT / "static" / "data"
style.setup()

RAW28 = ["act", "ap", "at", "ceq", "che", "cogs", "csho", "dlc", "dltis", "dltt", "dp", "ib", "invt",
         "ivao", "ivst", "lct", "lt", "ni", "ppegt", "pstk", "re", "rect", "sale", "sstk", "txp", "txt",
         "xint", "prcc_f"]
TEST_YEARS = list(range(2003, 2009))
CACHE_VERSION = "rus300-msl5-lr0.1|hgb400-lr0.05-leaf31-l2-1"  # bump when fit_predict changes
SEEDS = [0, 1, 2, 3, 4]


def ndcg_at_k(y: np.ndarray, s: np.ndarray, frac: float = 0.01) -> float:
    k = int(round(len(y) * frac))
    idx = np.argsort(-s)[:k]
    dcg = sum(1 / np.log2(i + 2) for i, j in enumerate(idx) if y[j] == 1)
    z = sum(1 / np.log2(i + 2) for i in range(min(k, int(y.sum()))))
    return dcg / z if z > 0 else 0.0


def load() -> tuple[pd.DataFrame, dict[str, list[str]]]:
    raw = pd.read_csv(ROOT / "data" / "raw" / "jar" / "data_FraudDetection_JAR2020.csv")
    F = pd.read_csv(ROOT / "data" / "fraud_features.csv")
    # align on the unique firm-year key and check the copied labels, not on gvkey alone
    for c in ("gvkey", "fyear", "misstate"):
        assert (raw[c].values == F[c].values).all(), c
    assert raw.set_index(["gvkey", "fyear"]).index.is_unique
    df = pd.concat([raw, F.drop(columns=["fyear", "gvkey", "p_aaer", "misstate"])], axis=1)
    geo = [c for c in F.columns if c.startswith("geo_")]
    tda_ = [c for c in F.columns if c.startswith("tda_") or c.startswith("tdan_")]
    rk = [c for c in F.columns if c.startswith("rk_")]
    sets = {
        "raw28": RAW28,
        "raw28+geo": RAW28 + geo,
        "raw28+tda": RAW28 + tda_,
        "raw28+geo+tda": RAW28 + geo + tda_,
        "ratios": rk,
        "ratios+geo": rk + geo,
        "ratios+geo+tda": rk + geo + tda_,
        "geo": geo,
        "tda": tda_,
    }
    return df, sets


def split(df: pd.DataFrame, year: int, mode: str = "paaer"):
    """Bao et al. split. mode="paaer" recodes training frauds that share an AAER with a test-year
    fraud (their public code); mode="firm" is stricter and recodes every training fraud of a firm
    (gvkey) that is fraudulent in the test year."""
    tr = df[(df.fyear >= 1991) & (df.fyear <= year - 2)].copy()
    te = df[df.fyear == year]
    paaer_test = set(te.loc[te.misstate == 1, "p_aaer"].dropna().unique())
    tr.loc[tr.p_aaer.isin(paaer_test), "misstate"] = 0
    if mode == "firm":
        firms = set(te.loc[te.misstate == 1, "gvkey"].unique())
        tr.loc[tr.gvkey.isin(firms), "misstate"] = 0
    return tr, te


def fit(model: str, Xtr, ytr, seed: int):
    """Fit one learner and return it (fit_predict uses it; fraud_protocol_check.py reads the fitted sizes)."""
    if model == "rusboost":
        # AdaBoost aborts if the very first undersampled tree is worse than chance on the
        # full (weighted) training set; this happens occasionally for low-dimensional
        # feature sets. Re-draw the undersample with a derived seed (recorded) when it does.
        for attempt in range(8):
            m = RUSBoostClassifier(estimator=DecisionTreeClassifier(min_samples_leaf=5), n_estimators=300,
                                   learning_rate=0.1, sampling_strategy=1.0,
                                   random_state=seed + 1000 * attempt)
            try:
                return m.fit(np.nan_to_num(Xtr), ytr)
            except ValueError:
                continue
        raise RuntimeError("RUSBoost failed to fit after 8 re-draws")
    m = HistGradientBoostingClassifier(max_iter=400, learning_rate=0.05, max_leaf_nodes=31,
                                       l2_regularization=1.0, class_weight="balanced", random_state=seed)
    return m.fit(Xtr, ytr)


def fit_predict(model: str, Xtr, ytr, Xte, seed: int) -> np.ndarray:
    m = fit(model, Xtr, ytr, seed)
    return m.predict_proba(np.nan_to_num(Xte) if model == "rusboost" else Xte)[:, 1]


def run_models(df, sets, mode: str = "paaer", n_rus: int = 5, n_hgb: int = 3) -> list:
    jobs = []
    for model in ("rusboost", "hgb"):
        for name, cols in sets.items():
            for year in TEST_YEARS:
                for seed in (SEEDS[:n_rus] if model == "rusboost" else SEEDS[:n_hgb]):
                    jobs.append((model, name, cols, year, seed))

    cache = ROOT / "data" / "cache" / "fraud"
    cache.mkdir(parents=True, exist_ok=True)

    def job(model, name, cols, year, seed):
        tr, te = split(df, year, mode)
        # the key fingerprints the exact training/test rows, labels, features and model settings, so a
        # change to any of them (or a row reordering) can never reuse an old prediction
        h = hashlib.sha1()
        for a in (tr[cols].values, tr.misstate.values, te[cols].values, te.index.values):
            h.update(np.ascontiguousarray(a).tobytes())
        h.update(repr((cols, CACHE_VERSION)).encode())
        f = cache / f"{mode}_{model}_{name.replace('+', '-')}_{year}_{seed}_{h.hexdigest()[:16]}.npy"
        if f.exists():
            p = np.load(f)
        else:
            p = fit_predict(model, tr[cols].values, tr.misstate.values, te[cols].values, seed)
            np.save(f, p)
        return {"model": model, "features": name, "year": year, "seed": seed,
                "idx": te.index.values, "y": te.misstate.values, "p": p}

    out = Parallel(n_jobs=-1, verbose=0)(delayed(job)(*j) for j in jobs)
    return out


def summarise(out) -> tuple[pd.DataFrame, dict]:
    rows = []
    preds: dict = {}
    for r in out:
        key = (r["model"], r["features"], r["year"])
        preds.setdefault(key, {"y": r["y"], "ps": []})["ps"].append(r["p"])
    for (model, feat, year), v in preds.items():
        p = np.mean(v["ps"], axis=0)  # seed-averaged score
        v["p"] = p
        rows.append({"model": model, "features": feat, "year": year, "auc": roc_auc_score(v["y"], p),
                     "ndcg1": ndcg_at_k(v["y"], p, 0.01), "n_fraud": int(v["y"].sum()), "n": len(v["y"])})
    return pd.DataFrame(rows), preds


def paired_bootstrap(preds, model, a, b, B=1000, seed=0):
    rng = np.random.default_rng(seed)
    diffs = []
    for _ in range(B):
        da = []
        for year in TEST_YEARS:
            y = preds[(model, a, year)]["y"]
            pa, pb = preds[(model, a, year)]["p"], preds[(model, b, year)]["p"]
            pos, neg = np.where(y == 1)[0], np.where(y == 0)[0]
            idx = np.concatenate([rng.choice(pos, len(pos)), rng.choice(neg, len(neg))])
            da.append(roc_auc_score(y[idx], pa[idx]) - roc_auc_score(y[idx], pb[idx]))
        diffs.append(np.mean(da))
    diffs = np.array(diffs)
    return float(np.mean(diffs)), float(np.quantile(diffs, 0.025)), float(np.quantile(diffs, 0.975))


# ----------------------------------------------------------------------------
# Ball Mapper + Moran's I
# ----------------------------------------------------------------------------

def ball_mapper_fast(X: np.ndarray, eps: float, seed: int = 0):
    rng = np.random.default_rng(seed)
    tree = cKDTree(X)
    covered = np.zeros(len(X), bool)
    centres = []
    for i in rng.permutation(len(X)):
        if covered[i]:
            continue
        centres.append(i)
        covered[tree.query_ball_point(X[i], eps)] = True
    ctree = cKDTree(X[centres])
    pb = ctree.query_ball_point(X, eps)
    members = [[] for _ in centres]
    edges: dict = {}
    for p, bl in enumerate(pb):
        for b in bl:
            members[b].append(p)
        for a in range(len(bl)):
            for c in range(a + 1, len(bl)):
                e = (min(bl[a], bl[c]), max(bl[a], bl[c]))
                edges[e] = edges.get(e, 0) + 1
    return np.array(centres), [np.array(m) for m in members], edges


def morans_i(values: np.ndarray, edges) -> float:
    """Moran's I with binary weights on the Ball Mapper graph."""
    E = edges if isinstance(edges, np.ndarray) else np.array(list(edges.keys()))
    z = values - values.mean()
    if np.allclose(z, 0):
        return 0.0
    num = 2 * np.sum(z[E[:, 0]] * z[E[:, 1]])
    return float(len(values) / (2 * len(E)) * num / np.sum(z ** 2))


BM_COLS = ["rk_ch_rsst", "rk_dch_rec", "rk_dch_inv", "rk_soft_assets", "rk_ch_cs", "rk_ch_roa", "rk_log_at"]


def bm_analysis(df, rk_cols, eps=0.45, B=200):
    X = df[rk_cols].values
    y = df.misstate.values.astype(float)
    centres, members, edges = ball_mapper_fast(X, eps)
    E = np.array(list(edges.keys()))
    sizes = np.array([len(m) for m in members])
    rate = np.array([y[m].mean() for m in members])
    I_obs = morans_i(rate, E)
    rng = np.random.default_rng(1)
    years = df.fyear.values
    I_null, top_null = [], []
    order = np.argsort(-rate)

    def top_capture(r):
        o = np.argsort(-r)
        cum = np.cumsum(sizes[o])
        k = np.searchsorted(cum, 0.10 * sizes.sum())
        return o[: k + 1]

    def capture(yy, sel):
        pts = np.unique(np.concatenate([members[i] for i in sel]))
        return yy[pts].sum() / yy.sum(), len(pts) / len(yy)

    cap_obs = capture(y, top_capture(rate))
    for _ in range(B):
        yp = y.copy()
        for yr in np.unique(years):
            m = years == yr
            yp[m] = rng.permutation(yp[m])
        rp = np.array([yp[mm].mean() for mm in members])
        I_null.append(morans_i(rp, E))
        top_null.append(capture(yp, top_capture(rp))[0])
    I_null = np.array(I_null)
    res = {
        "eps": eps, "n_balls": int(len(centres)), "n_edges": int(len(edges)),
        "median_ball_size": float(np.median(sizes)),
        "morans_I": I_obs, "morans_I_null_mean": float(I_null.mean()),
        "morans_I_null_q95": float(np.quantile(I_null, 0.95)),
        "morans_I_p": float((1 + (I_null >= I_obs).sum()) / (B + 1)),
        "top_balls_fraud_capture": float(cap_obs[0]), "top_balls_firm_share": float(cap_obs[1]),
        "top_capture_null_q95": float(np.quantile(top_null, 0.95)),
        "top_capture_p": float((1 + (np.array(top_null) >= cap_obs[0]).sum()) / (B + 1)),
    }
    return res, centres, members, edges, rate, sizes


def main() -> None:
    df, sets = load()
    out = run_models(df, sets)
    T, preds = summarise(out)
    T.to_csv(RES / "fraud_by_year.csv", index=False)
    agg = T.groupby(["model", "features"])[["auc", "ndcg1"]].mean().reset_index()
    res: dict = {"protocol": "Bao et al. (2020): train 1991..t-2, test t in 2003-2008, serial-fraud recode",
                 "n_test_frauds": int(T[(T.model == 'rusboost') & (T.features == 'raw28')].n_fraud.sum()),
                 "summary": agg.round(4).to_dict(orient="records")}
    comps = {}
    for model in ("rusboost", "hgb"):
        for a, b in (("raw28+geo", "raw28"), ("raw28+tda", "raw28"), ("raw28+geo+tda", "raw28+geo"),
                     ("ratios+geo+tda", "ratios+geo"), ("tda", "geo")):
            comps[f"{model}: {a} vs {b}"] = dict(zip(("mean", "lo", "hi"), paired_bootstrap(preds, model, a, b, B=500)))
    res["paired_bootstrap_delta_auc"] = comps

    # robustness: strict firm-level serial-fraud recode
    strict_sets = {k: sets[k] for k in ("raw28", "raw28+geo", "raw28+geo+tda")}
    Ts, preds_s = summarise(run_models(df, strict_sets, mode="firm", n_rus=3, n_hgb=3))
    Ts.to_csv(RES / "fraud_by_year_firmrecode.csv", index=False)
    res["firm_recode"] = {
        "summary": Ts.groupby(["model", "features"])[["auc", "ndcg1"]].mean().reset_index().round(4).to_dict(orient="records"),
        "paired_bootstrap_delta_auc": {
            f"{m}: {a} vs {b}": dict(zip(("mean", "lo", "hi"), paired_bootstrap(preds_s, m, a, b, B=500)))
            for m in ("rusboost", "hgb") for a, b in (("raw28+geo", "raw28"), ("raw28+geo+tda", "raw28+geo"))}}

    rk = BM_COLS
    sub = df[df.fyear.between(1991, 2014)].reset_index(drop=True)
    res["ball_mapper"] = {}
    for eps in (0.45, 0.55):
        bm, centres, members, edges, rate, sizes = bm_analysis(sub, rk, eps=eps)
        res["ball_mapper"][str(eps)] = bm
    dump_json(RES / "fraud.json", res)
    print(agg.round(4).to_string())
    print(json.dumps(comps, indent=1, default=str))
    print(json.dumps(bm, indent=1, default=str))

    # web export of the Ball Mapper graph
    nodes = []
    for i, m in enumerate(members):
        nodes.append({"id": i, "size": int(len(m)), "fraud": int(sub.misstate.values[m].sum()),
                      "rate": round(float(rate[i]), 4),
                      "centre": [round(float(v), 3) for v in sub.loc[centres[i], rk].values]})
    links = [{"source": int(a), "target": int(b), "w": int(w)} for (a, b), w in edges.items()]
    dump_json(WEB / "fraud_ballmapper.json", {"dims": [c[3:] for c in rk], "eps": bm["eps"], "stats": bm,
                                                             "nodes": nodes, "links": links,
                                                             "summary": agg.round(4).to_dict(orient="records")},
                                                            compact=True)
    fig_fraud(T)


def fig_fraud(T: pd.DataFrame | None = None) -> None:
    """Test-year AUC by feature set, one column wide; redraw alone with --figure."""
    if T is None:
        T = pd.read_csv(RES / "fraud_by_year.csv")
    order = [("raw28", "28 raw items"), ("raw28+geo", "raw + geometry"), ("raw28+tda", "raw + topology"),
             ("raw28+geo+tda", "raw + geometry + topology"), ("ratios", "15 ratio ranks"),
             ("ratios+geo", "ratios + geometry"), ("ratios+geo+tda", "ratios + geometry + topology"),
             ("geo", "geometry only"), ("tda", "topology only")]
    gaps = {4: 0.5, 7: 1.0}
    y, pos = [], 0.0
    for j, _ in enumerate(order):
        pos += gaps.get(j, 0.0)
        y.append(pos)
        pos += 1
    y = -np.array(y)
    fig, ax = plt.subplots(figsize=(style.COL_W, 2.55))
    for model, off, mk, name in (("rusboost", 0.17, "o", "RUSBoost"), ("hgb", -0.17, "D", "gradient boosting")):
        sub = T[T.model == model]
        for j, (f, _) in enumerate(order):
            v = sub[sub.features == f].auc.values
            ax.scatter(v, np.full(len(v), y[j] + off), s=5, color=style.GREY, alpha=0.55, lw=0, zorder=2)
            ax.scatter([v.mean()], [y[j] + off], s=20 if mk == "o" else 14, marker=mk, zorder=3, lw=0,
                       color=style.BLUE if "tda" in f else style.GOLD)
        ax.scatter([], [], s=20 if mk == "o" else 14, marker=mk, color=style.INK, lw=0, label=f"{name}, mean")
    ax.scatter([], [], s=5, color=style.GREY, lw=0, label="single test years")
    ax.set_yticks(y)
    ax.set_yticklabels([l for _, l in order])
    ax.tick_params(axis="y", length=0)
    ax.set_xlabel("test-year AUC, 2003--2008".replace("--", "\u2013"))
    ax.grid(axis="x", alpha=0.6)
    ax.set_axisbelow(True)
    ax.legend(loc="upper left", ncol=1, borderaxespad=0.1, handletextpad=0.1)
    ax.set_xlim(0.41, 0.79)
    fig.savefig(FIG / "fraud_auc.pdf")
    plt.close(fig)


if __name__ == "__main__":
    import sys
    if "--figure" in sys.argv:
        fig_fraud()
    else:
        main()
