"""Data for clip 4, "Fraud and failure" (Studies 2 and 3): from the data and results/, never typed.

    python3 analysis/download_data.py     # once, for data/raw/taiwan/ and data/raw/jar/
    cd video && python3 scripts/prepare-fraud.py

Writes src/data/fraud.json:
  - the 6,819 Taiwanese firms in the five Altman-style ranks, projected on the first two principal
    axes (as in the paper's Figure 7a), with their failures, the in-sample logistic score of
    analysis/linear_null.py and its danger zone (top decile);
  - one failed firm and its ten nearest neighbours in the five dimensions, for the kNN share;
  - the Ball Mapper graph at eps = 0.15 (seed 0, the paper's), its balls placed at the same
    projection, and the 82 danger-zone balls with their failure rates and mean scores;
  - two successive shuffles of the failure labels within 100 equal-count bins of the score (the
    linear-score null), as moves from each label's holder to the firm that inherits it;
  - the AAER Ball Mapper atlas (eps = 0.55) from static/data, laid out as in the paper's Figure 5;
  - the observed statistics and both nulls, the power table and the prediction results.
Every recomputed number is checked against results/ and the script stops if one disagrees.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

import networkx as nx
import numpy as np
import pandas as pd
from scipy.spatial import cKDTree
from scipy.stats import spearmanr
from sklearn.decomposition import PCA

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "analysis"))
from bankruptcy import ALTMAN  # noqa: E402
from fraud_analysis import ball_mapper_fast, morans_i  # noqa: E402
from linear_null import bins_of, score_of  # noqa: E402

OUT = ROOT / "video" / "src" / "data" / "fraud.json"


def load(p: str):
    return json.loads((ROOT / p).read_text())


def close(a: float, b: float, what: str, tol: float = 1e-6) -> None:
    if abs(a - b) > tol:
        raise SystemExit(f"{what}: recomputed {a} but results/ say {b}")


bk = load("results/bankruptcy.json")
ln = load("results/linear_null.json")
fr = load("results/fraud.json")
prof = load("results/fraud_bm_profile.json")
power = load("results/taiwan_power.json")
fbm = load("static/data/fraud_ballmapper.json")

# ---------------------------------------------------------------- 1. the Taiwanese firms
df = pd.read_csv(ROOT / "data" / "raw" / "taiwan" / "data.csv")
y = df["Bankrupt?"].values.astype(float)
A = df[list(ALTMAN.values())].rank(pct=True).values
n = len(y)
assert n == bk["n"] and int(y.sum()) == bk["n_bankrupt"]
score = score_of(A, y)
srank = pd.Series(score).rank(method="first").values / n  # 0..1, the firm's place in the score
zone = score >= np.quantile(score, 0.9)
close(zone.mean(), bk["danger_zone"]["share_firms"], "zone share")
close(y[zone].sum() / y.sum(), bk["danger_zone"]["share_of_bankrupt_in_zone"], "zone failures")

pca = PCA(2).fit(A)
P = pca.transform(A)
# orient the picture so failure gathers at the right and the top
if np.corrcoef(P[:, 0], y)[0, 1] < 0:
    P[:, 0] *= -1
    pca.components_[0] *= -1
if np.corrcoef(P[:, 1], y)[0, 1] < 0:
    P[:, 1] *= -1
    pca.components_[1] *= -1
lo, hi = P.min(0), P.max(0)
span = (hi - lo).max()
norm = lambda Q: ((Q - lo) / span).round(4)  # same scale on both axes, from 0
Pn = norm(P)

# ---------------------------------------------------------------- 2. the kNN share
nn = cKDTree(A).query(A, k=11)[1][:, 1:]
share = y[nn].mean(1)
close(share[y == 1].mean(), bk["neighbours"]["10"]["obs_share_bankrupt_neighbours"], "kNN share")
close(share[y == 1].mean(), ln["taiwan"]["neighbours_score_null"]["obs_share"], "kNN share (null file)")
# a failed firm whose share is the typical two in ten, inside the cloud, with compact neighbours
cand = [i for i in np.where((y == 1) & (np.isclose(share, 0.2)))[0]]
spread = {i: np.linalg.norm(P[nn[i]] - P[i], axis=1).mean() for i in cand}
centre = np.median(P[y == 1], 0)
ex = min(cand, key=lambda i: spread[i] + 0.3 * np.linalg.norm(P[i] - centre))
example = {"i": int(ex), "nn": nn[ex].tolist(), "failed": y[nn[ex]].astype(int).tolist()}

# ---------------------------------------------------------------- 3. the Ball Mapper graph
centres, members, edges = ball_mapper_fast(A, 0.15, seed=0)
rate = np.array([y[m].mean() for m in members])
r15 = ln["taiwan"]["moran_score_null"]["0.15"]
assert len(centres) == r15["balls"] and len(edges) == r15["edges"]
close(morans_i(rate, edges), r15["morans_I"], "Moran's I, eps 0.15")
C2 = norm(pca.transform(A[centres]))
zb = [k for k, m in enumerate(members) if zone[m].mean() > 0.5 and len(m) >= 5]
assert len(zb) == bk["danger_zone"]["n_zone_balls"]
zrate = np.array([rate[k] for k in zb])
zscore = np.array([score[members[k]].mean() for k in zb])
rho = spearmanr(zrate, zscore)[0]
close(rho, ln["taiwan"]["zone"]["spearman_rate_vs_score"], "zone Spearman")
q = np.quantile(zrate, [0, 0.25, 0.5, 0.75, 1])
for a, b in zip(q, bk["danger_zone"]["zone_ball_rate_quantiles"]):
    close(a, b, "zone ball quantiles", 1e-3)
balls = {
    "xy": C2.tolist(),
    "size": [len(m) for m in members],
    "rate": rate.round(4).tolist(),
    "score": [round(float(score[m].mean()), 4) for m in members],
    "zone": [int(k in set(zb)) for k in range(len(members))],
    "links": [list(map(int, e)) for e in edges],
}
zoneBalls = {"id": zb, "rate": zrate.round(4).tolist(), "score": zscore.round(4).tolist(), "size": [len(members[k]) for k in zb],
             "rho": rho, "empty": int((zrate == 0).sum())}
assert zoneBalls["empty"] == bk["danger_zone"]["zone_balls_with_zero_bankrupt"]

# ---------------------------------------------------------------- 4. two shuffles within score bins
groups = bins_of(score, 100)
binOf = np.empty(n, int)
for k, g in enumerate(groups):
    binOf[g] = k
rng = np.random.default_rng(2)
shuffles = []
cur = y.copy()  # each shuffle starts from the labels the one before left, so the moves chain
for _ in range(2):
    moves = []
    for g in groups:
        f = g[cur[g] == 1]
        if len(f) == 0:
            continue
        to = rng.choice(g, size=len(f), replace=False)
        # pair each failed firm with the nearest new holder of a label in the same bin, so the moves are short
        to = list(to)
        for i in rng.permutation(f):
            j = min(to, key=lambda c: np.linalg.norm(P[c] - P[i]))
            to.remove(j)
            moves.append([int(i), int(j)])
    shuffles.append(moves)
    cur = np.zeros(n)
    cur[[j for _, j in moves]] = 1
    assert cur.sum() == y.sum() and all(cur[g].sum() == y[g].sum() for g in groups)

# ---------------------------------------------------------------- 5. the AAER atlas, laid out as in the paper
G = nx.Graph()
for v in fbm["nodes"]:
    G.add_node(v["id"])
for l in fbm["links"]:
    G.add_edge(l["source"], l["target"], weight=np.log1p(l["w"]))
pos = nx.spring_layout(G, seed=3, iterations=300, k=1.6 / np.sqrt(len(fbm["nodes"])), weight="weight")
XY = np.array([pos[v["id"]] for v in fbm["nodes"]])
rates = np.array([v["rate"] for v in fbm["nodes"]])
# the high-rate region at the right
if np.corrcoef(XY[:, 0], rates)[0, 1] < 0:
    XY[:, 0] *= -1
XY = (XY - XY.min(0)) / (XY.max(0) - XY.min(0)).max()
dims = fbm["dims"]
fraudMap = {
    "xy": XY.round(4).tolist(),
    "size": [v["size"] for v in fbm["nodes"]],
    "rate": rates.tolist(),
    "accruals": [v["centre"][dims.index("ch_rsst")] for v in fbm["nodes"]],
    "soft": [v["centre"][dims.index("soft_assets")] for v in fbm["nodes"]],
    "size_pct": [v["centre"][dims.index("log_at")] for v in fbm["nodes"]],
    "links": [[l["source"], l["target"]] for l in fbm["links"]],
    "rateMax": prof["rate_max"],
    "profile": {"dims": dims, "top": prof["top_decile_profile"], "lower": prof["lower_half_profile"]},
}
assert len(fbm["nodes"]) == fr["ball_mapper"]["0.55"]["n_balls"]

jar = pd.read_csv(ROOT / "data" / "raw" / "jar" / "data_FraudDetection_JAR2020.csv", usecols=["fyear", "misstate"])

# ---------------------------------------------------------------- 6. the tests, observed and under both nulls
tn = ln["taiwan"]
an = ln["aaer"]["moran_score_null"]["0.55"]
nb, nbs = bk["neighbours"]["10"], tn["neighbours_score_null"]
z = tn["zone"]
tests = [
    {"label": "Failed share of a failed firm’s 10 neighbours", "map": "Failure", "obs": nb["obs_share_bankrupt_neighbours"], "fmt": "pct",
     "labelNull": {"mean": nb["null_mean"], "q95": nb["null_q95"], "p": nb["p"]},
     "scoreNull": {"mean": nbs["null_mean"], "q95": nbs["null_q95"], "p": nbs["p"]}},
    {"label": "Moran’s I, failure map (ε = 0.15)", "map": "Failure", "obs": r15["morans_I"], "fmt": "num",
     "labelNull": {"mean": r15["label_null"]["mean"], "q95": r15["label_null"]["q95"], "p": r15["label_null"]["p"]},
     "scoreNull": {"mean": r15["score_null"]["mean"], "q95": r15["score_null"]["q95"], "p": r15["score_null"]["p"]}},
    {"label": "Moran’s I, fraud map (ε = 0.55)", "map": "Fraud", "obs": an["morans_I"], "fmt": "num",
     "labelNull": {"mean": an["label_null"]["mean"], "q95": an["label_null"]["q95"], "p": an["label_null"]["p"]},
     "scoreNull": {"mean": an["score_null"]["mean"], "q95": an["score_null"]["q95"], "p": an["score_null"]["p"]}},
    {"label": "Spread of failure rates inside the danger zone", "map": "Failure", "obs": z["rate_sd_obs"], "fmt": "num",
     "note": "grey band: labels shuffled inside and outside the zone separately",
     "labelNull": {"mean": z["null_within_zone"]["mean"], "q95": z["null_within_zone"]["q95"], "p": z["null_within_zone"]["p"]},
     "scoreNull": {"mean": z["null_within_score_bins"]["mean"], "q95": z["null_within_score_bins"]["q95"], "p": z["null_within_score_bins"]["p"]}},
]
close(fr["ball_mapper"]["0.55"]["morans_I"], an["morans_I"], "AAER Moran's I")

# ---------------------------------------------------------------- 7. power at the configuration of the data
D = power["designs"]
designs = [("H0 linear", "No pocket: a purely linear risk"), ("risky pocket 1%, rate 0.4", "Strong pocket: 1% of firms, 40% fail"),
           ("risky pocket 1%, rate 0.2", "Moderate pocket: 1% of firms, 20% fail"),
           ("safe pocket 1% in danger zone", "Safe pocket: 1% of firms, none fail"), ("safe pocket 2% in danger zone", "Safe pocket: 2% of firms, none fail")]
cols = [("knn", "kNN share"), ("moran_twosided", "Moran’s I"), ("scan_max", "Largest excess"), ("scan_min", "Smallest excess")]
powerTable = {
    "cols": [c[1] for c in cols] + ["Zone spread"],
    "rows": [{"label": lab, "cells": [[D[k][f"in_{c}"], D[k][f"cf_{c}"]] for c, _ in cols] + [[D[k]["in_zone_sd"], None]]} for k, lab in designs],
    "observed": [[power["observed"]["in_knn"], power["observed"]["cf_knn"]],
                 [min(power["observed"]["in_moran_up"], power["observed"]["in_moran_lo"]) * 2,
                  min(power["observed"]["cf_moran_up"], power["observed"]["cf_moran_lo"]) * 2],
                 [power["observed"]["in_scan_max"], power["observed"]["cf_scan_max"]],
                 [power["observed"]["in_scan_min"], power["observed"]["cf_scan_min"]],
                 [power["observed"]["in_zone_sd"], None]],
    "reps": power["reps"],
}

# ---------------------------------------------------------------- 8. prediction
S = {(r["model"], r["features"]): r["auc"] for r in fr["summary"]}
B = fr["paired_bootstrap_delta_auc"]
fraudDelta = [
    {"label": "raw items", "rus": B["rusboost: raw28+tda vs raw28"], "hgb": B["hgb: raw28+tda vs raw28"]},
    {"label": "raw items + geometry", "rus": B["rusboost: raw28+geo+tda vs raw28+geo"], "hgb": B["hgb: raw28+geo+tda vs raw28+geo"]},
    {"label": "ratios + geometry", "rus": B["rusboost: ratios+geo+tda vs ratios+geo"], "hgb": B["hgb: ratios+geo+tda vs ratios+geo"]},
]
cv = bk["cv"]
failDelta = [
    {"label": "5 ranks, logistic", "d": cv["Altman-5 + TDA logit minus Altman-5 logit"]["d_auc_mean"]},
    {"label": "5 ranks + geometry, logistic", "d": cv["Altman-5 + geo + TDA logit minus Altman-5 + geo logit"]["d_auc_mean"]},
    {"label": "95 ratios, boosting", "d": cv["All-95 + TDA GBM minus All-95 GBM"]["d_auc_mean"]},
    {"label": "95 ratios + geometry, boosting", "d": cv["All-95 + geo + TDA GBM minus All-95 + geo GBM"]["d_auc_mean"]},
]
allD = [r[m]["mean"] for r in fraudDelta for m in ("rus", "hgb")]
assert -0.01 < min(allD) and max(allD) < 0.01, "the narration says: less than a hundredth"
assert max(abs(r["d"]) for r in failDelta) < 0.002, "the narration says: less than two thousandths"
predict = {
    "tdaAlone": [S[("rusboost", "tda")], S[("hgb", "tda")]],
    "raw": S[("rusboost", "raw28")],
    "fraud": fraudDelta,
    "failure": failDelta,
    "foldSd": cv["All-95 GBM"]["auc_sd"],
    "failBase": [cv["Altman-5 logit"]["auc_mean"], cv["All-95 GBM"]["auc_mean"]],
    "testFrauds": fr["n_test_frauds"],
}

out = {
    "tw": {
        "n": n, "failed": int(y.sum()), "xy": Pn.tolist(), "y": y.astype(int).tolist(),
        "srank": srank.round(4).tolist(), "zone": zone.astype(int).tolist(),
        "example": example, "kshare": bk["neighbours"]["10"], "base": float(y.mean()),
        "zoneStats": bk["danger_zone"], "moran15": {"I": r15["morans_I"], "q95": r15["label_null"]["q95"]},
        "pcaLoadings": pca.components_.round(3).tolist(), "dims": list(ALTMAN.keys()),
    },
    "balls": balls,
    "zoneBalls": zoneBalls,
    "shuffles": shuffles,
    "fraudMap": fraudMap,
    "fraudStats": {"n": len(jar), "misstated": int(jar.misstate.sum()), "mapN": ln["aaer"]["n"], "years": [int(jar.fyear.min()), int(jar.fyear.max())], **{k: fr["ball_mapper"]["0.55"][k] for k in ("morans_I", "morans_I_null_q95", "top_balls_fraud_capture", "top_balls_firm_share", "median_ball_size", "n_edges")}},
    "tests": tests,
    "power": powerTable,
    "predict": predict,
}
OUT.write_text(json.dumps(out, separators=(",", ":")))
print(f"wrote {OUT.relative_to(ROOT)} ({OUT.stat().st_size / 1e3:.0f} kB); example firm {ex}, {len(zb)} zone balls, rho {rho:.3f}")
