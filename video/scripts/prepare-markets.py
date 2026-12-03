"""Data for clip 3, "Markets" (Study 1): read from static/data/markets.json and results/, never typed.

    cd video && python3 scripts/prepare-markets.py

Writes src/data/markets.json:
  - the S&P 500 (weekly) and its drawdowns of 15% or more, as dated in results/markets.json;
  - the four index returns of each day from mid-2006 to October 2008, projected on fixed axes, for
    a 50-day window that slides and widens as volatility rises;
  - the H1 landscape norm and its Gaussian expectation (20-day means), and the R^2 of Table 3;
  - the calibration of the norm against its Gaussian, exact-covariance and elliptical twins, in
    the main universe, and in all ten the excess over truly elliptical windows
    (results/markets_panel.json, markets_twin_calibration.json);
  - the trend test under the protocol of Gidea & Katz, recomputed with the analysis's own
    functions from the published series and checked against results/markets.json;
  - the 46 pooled drawdowns and the out-of-sample tests.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "analysis"))
from markets_analysis import kendall_all, kendall_before, ksmooth_resid, rolling_variance  # noqa: E402

OUT = ROOT / "video" / "src" / "data" / "markets.json"


def load(p: str):
    return json.loads((ROOT / p).read_text())


web = load("static/data/markets.json")
res = load("results/markets.json")
panel = load("results/markets_panel.json")
calib = load("results/markets_twin_calibration.json")

r = lambda v, k=4: float(f"{v:.{k}g}")  # noqa: E731

# 1. the S&P 500, weekly, and its drawdowns ------------------------------------------------------
dates = pd.to_datetime(web["dates"])
spx = pd.Series(web["spx"], index=dates).dropna()
wk = spx.iloc[::5]
events = res["events"]
drawdowns = []
for name, d in events.items():
    if name.startswith("S&P peak"):
        depth = name.split("(")[1].rstrip(")")
        drawdowns.append({"date": d, "depth": depth.replace("-", "−")})
gk = {"dotcom": events["Dot-com peak (GK)"], "lehman": events["Lehman (GK)"]}

R = pd.DataFrame(np.array(web["returns"], float) / 1e4, index=dates)

# 2. the days of 2006-08 on fixed axes ------------------------------------------------------------
# A 50-day window slides over these days; each day is one point. The axes are the principal axes of
# the whole stretch, and the points are centred on its mean, so a wider cloud means more volatility.
a, b = pd.Timestamp("2006-06-01"), pd.Timestamp("2008-10-31")
sub = R.loc[a:b]
c = sub - sub.mean()
w, V = np.linalg.eigh(np.cov(c.values.T))
ax = V[:, ::-1][:, :2]
P = c.values @ ax
days = {"date": [x.strftime("%Y-%m-%d") for x in sub.index], "p": np.round(P * 100, 3).tolist()}  # per cent

# 3. the norm and its Gaussian expectation ------------------------------------------------------------
S = pd.DataFrame(web["series"]).set_index("date")
S.index = pd.to_datetime(S.index)
sm = S[["L1", "gauss_mean", "rv"]].rolling(20).mean().iloc[19::5]
norm_series = {
    "date": [x.strftime("%Y-%m-%d") for x in sm.index],
    "L1": [r(v) for v in sm["L1"]],
    "gauss": [r(v) for v in sm["gauss_mean"]],
}
ev = res["explained_variance"]
explained = {
    "gauss": ev["smooth_1"]["r2_on_log_gauss_expected"],
    "ceiling": ev["smooth_1"]["null_ceiling_r2"],
    "rv": ev["smooth_1"]["r2_on_log_rv"],
    "gauss20": ev["smooth_20"]["r2_on_log_gauss_expected"],
    "rv20": ev["smooth_20"]["r2_on_log_rv"],
}

# 5c. the drawdowns of 20% or more, by market, and whether the norm's trend fired before each
evs = pd.read_csv(ROOT / "results" / "markets_panel_events.csv").sort_values(["universe", "peak"])
dd_by = {k: [{"peak": r.peak, "fires": bool(r.p_L1 < 0.1)} for r in g.itertuples()] for k, g in evs.groupby("universe")}

# 4. calibration ------------------------------------------------------------------------------------------
us = panel["universes"]["us"]
cal = us["calibration"]
twins = {k: cal[f"norm_{k}"] for k in ("gauss", "exact", "ellip")}
tails = us["tails"]
universes = []
for key, u in panel["universes"].items():
    e = u["calibration"]["norm_ellip"]
    g = u["calibration"]["norm_gauss"]
    x = calib["comparison"][key]  # observed share minus that of truly elliptical windows
    universes.append({
        "key": key, "label": u["label"], "dim": u["dim"], "tickers": u["tickers"],
        "start": u["start"], "end": u["end"], "windows": u["windows"],
        "kurt": round(u["tails"]["median_kurtosis_ratio"], 2),
        "gaussBelow": g["below"], "gaussAbove": g["above"],
        "below": e["below"], "above": e["above"],
        "exBelow": x["below"]["excess"], "exBelowCi": x["below"]["excess_ci"], "departsBelow": x["departs_below"],
        "events": u["trends"]["events"], "drawdowns": dd_by.get(key, []), "fires": u["trends"]["norm_p_below_0.1"], "firesTrace": u["trends"]["trace_p_below_0.1"],
        "exAbove": x["above"]["excess"], "exAboveCi": x["above"]["excess_ci"], "departsAbove": x["departs_above"],
    })

# 5. the trend test, Gidea & Katz's protocol -------------------------------------------------------------
series = {"L1": S["L1"], "gauss": S["gauss_mean"], "rv": S["rv"]}
var = {k: rolling_variance(ksmooth_resid(s)) for k, s in series.items()}
pub = {(x["series"], x["event"]): x for x in res["kendall_gk_protocol"]}
names = {"L1": "L1 norm", "gauss": "Gaussian-expected L1", "rv": "Realised variance"}
tau = {}
for k in series:
    for evk, evname in (("dotcom", "Dot-com peak (GK)"), ("lehman", "Lehman (GK)")):
        t = kendall_before(var[k], pd.Timestamp(gk[evk]))
        p = pub[(names[k], evname)]
        # the published series are rounded to four digits; the recomputed tau must agree
        if abs(t - p["tau_var"]) > 0.02:
            raise SystemExit(f"tau mismatch {k} {evk}: {t:.3f} vs {p['tau_var']}")
        tau[f"{k}_{evk}"] = {"tau": p["tau_var"], "p": p["p_var"]}
placebo = kendall_all(var["L1"])
hist, edges = np.histogram(placebo, bins=40, range=(-1, 1))
q = res["placebo_tau_quantiles_gk_protocol"]["L1 norm"]["var"]
lo, hi = pd.Timestamp("1997-06-01"), pd.Timestamp("2009-03-31")
tr = pd.DataFrame({k: v for k, v in var.items()}).loc[lo:hi].iloc[::3]
trend = {
    "date": [x.strftime("%Y-%m-%d") for x in tr.index],
    # each series relative to its own maximum over the stretch shown
    **{k: [round(float(v), 4) for v in (tr[k] / tr[k].max()).fillna(0)] for k in series},
    "tau": tau,
    "placebo": {"hist": hist.tolist(), "lo": -1, "hi": 1, "q50": q[0], "q90": q[1], "q95": q[2], "n": int(len(placebo))},
}

# 5b. why tails lower the norm: an illustration in the plane ---------------------------------------
# 50 Gaussian points and 50 Student-t points (4 df) with the same covariance. Over 200 seeds the t
# cloud's H1 landscape L1 norm is a fraction of the Gaussian one; we show the seed whose ratio is the
# median ratio, so the picture is typical rather than chosen.
from ripser import ripser  # noqa: E402


def h1(X):
    d = ripser(X, maxdim=1)["dgms"][1]
    return d[np.isfinite(d[:, 1])]


def l1(bars):
    return float(((bars[:, 1] - bars[:, 0]) ** 2).sum() / 4)  # Proposition 1


def clouds(seed):
    g = np.random.default_rng(seed)
    Z = g.standard_normal((50, 2))
    nu = 4
    Tt = g.standard_normal((50, 2)) / np.sqrt(g.chisquare(nu, (50, 1)) / nu) * np.sqrt((nu - 2) / nu)
    return Z, Tt


ratios = []
for sd_ in range(200):
    Z, Tt = clouds(sd_)
    ratios.append(l1(h1(Tt)) / l1(h1(Z)))
ratios = np.array(ratios)
pick = int(np.argsort(ratios)[len(ratios) // 2])
Z, Tt = clouds(pick)
tails_demo = {
    "gauss": np.round(Z, 3).tolist(), "t": np.round(Tt, 3).tolist(),
    "gaussBars": np.round(h1(Z), 4).tolist(), "tBars": np.round(h1(Tt), 4).tolist(),
    "medianRatio": round(float(np.median(ratios)), 3), "seed": pick, "seeds": len(ratios),
    # the paper's own comparison, 50 points in R^4 at correlation 0.5 (results/gaussian_phi.json)
}
phi = load("results/gaussian_phi.json")
st = phi["phi_student_t"]["0.5"]
tails_demo["phiRatio"] = {k: round(v / st["gauss"], 3) for k, v in st.items() if k != "gauss"}

# 6. pooled drawdowns and out-of-sample tests ---------------------------------------------------------------
pool = panel["events_pooled"]
dd = res["oos_drawdown"]["dd5_h20"]
vol = res["oos_volatility"]
oos = {
    "dd": {"base": dd["base"]["auc"], "delta": dd["base+norm"]["delta_vs_base"], "ci": dd["base+norm"]["ci95"],
           "rate": dd["base_rate"], "rvAuc": dd["RV"]["auc"]},
    "vix": vol["HAR+VIX"]["oos_r2_vs_HAR"],
    "vol": vol["HAR+VIX+L1"]["oos_r2_vs_HAR+VIX"], "volP": vol["HAR+VIX+L1"]["dm_vs_HAR+VIX"][1],
}

out = {
    "nWindows": res["n_windows"], "start": web["dates"][0], "end": web["dates"][-1],
    "spx": {"date": [x.strftime("%Y-%m-%d") for x in wk.index], "v": [round(v, 1) for v in wk.values]},
    "drawdowns": drawdowns, "gk": gk,
    "days": days,
    "norm": norm_series, "explained": explained,
    "twins": twins, "nominal": cal["nominal"], "tails": tails,
    "universes": universes,
    "trend": trend,
    "pooled": {"events": pool["events"], "norm": pool["norm_p_below_0.1"], "trace": pool["trace_p_below_0.1"]},
    "oos": oos,
    "tailsDemo": tails_demo,
}
OUT.write_text(json.dumps(out, separators=(",", ":")))
assert all(len(u["drawdowns"]) == u["events"] and sum(d["fires"] for d in u["drawdowns"]) == u["fires"] for u in universes)
print("wrote", OUT, f"{OUT.stat().st_size / 1e3:.0f} kB;", len(days["date"]), "days;", "taus", tau)
