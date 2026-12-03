"""Study 1, step 2: statistics, out-of-sample tests and figures for the market study.

Reads data/markets_windows_w{30,50,100}.csv (from markets_compute.py).
Writes paper/figures/markets_*.pdf, results/markets.json and static/data/markets.json.
"""

from __future__ import annotations

import json
from pathlib import Path

import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
import statsmodels.api as sm
from scipy import signal, stats
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import roc_auc_score
from sklearn.preprocessing import StandardScaler

import style
from util import dump_json
import tda
from markets_compute import load_returns

ROOT = Path(__file__).resolve().parents[1]
FIG = ROOT / "paper" / "figures"
RES = ROOT / "results"
WEB = ROOT / "static" / "data"
for p in (FIG, RES, WEB):
    p.mkdir(parents=True, exist_ok=True)
style.setup()

GK_EVENTS = {"Dot-com peak (GK)": "2000-03-10", "Lehman (GK)": "2008-09-15"}


def load(w: int) -> pd.DataFrame:
    return pd.read_csv(ROOT / "data" / f"markets_windows_w{w}.csv", parse_dates=["date"]).set_index("date")


# ----------------------------------------------------------------------------
# Events: S&P 500 drawdowns of at least 15% (peak dates), found mechanically.
# ----------------------------------------------------------------------------

def drawdown_episodes(px: pd.Series, thresh: float = 0.15) -> list[dict]:
    episodes, peak_val, peak_date, in_dd, trough = [], px.iloc[0], px.index[0], False, None
    for d, v in px.items():
        if v > peak_val:
            if in_dd:
                episodes.append({"peak": peak_date, "trough": trough[0], "depth": trough[1]})
                in_dd = False
            peak_val, peak_date = v, d
        else:
            dd = v / peak_val - 1
            if dd <= -thresh:
                if not in_dd or dd < trough[1]:
                    trough = (d, dd)
                in_dd = True
    if in_dd:
        episodes.append({"peak": peak_date, "trough": trough[0], "depth": trough[1]})
    return episodes


# ----------------------------------------------------------------------------
# Gidea-Katz style early-warning statistics
# ----------------------------------------------------------------------------

def rolling_variance(x: pd.Series, n: int = 500) -> pd.Series:
    return x.rolling(n).var()


def rolling_lowfreq_psd(x: pd.Series, n: int = 500, frac: float = 0.1) -> pd.Series:
    v = x.values
    out = np.full(len(v), np.nan)
    for i in range(n - 1, len(v)):
        f, p = signal.periodogram(v[i - n + 1 : i + 1], detrend="constant")
        k = max(1, int(frac * len(f)))
        out[i] = p[1 : k + 1].mean()
    return pd.Series(out, index=x.index)


def kendall_before(series: pd.Series, date: pd.Timestamp, n: int = 250) -> float:
    s = series.loc[:date].dropna().iloc[-n:]
    if len(s) < n:
        return np.nan
    return float(stats.kendalltau(np.arange(n), s.values)[0])


def kendall_all(series: pd.Series, n: int = 250, step: int = 5) -> np.ndarray:
    s = series.dropna().values
    out = []
    for i in range(n, len(s), step):
        out.append(stats.kendalltau(np.arange(n), s[i - n : i])[0])
    return np.array(out)


# Gidea & Katz (2018) "follow Guttal et al. [2016]": the indicator series is first detrended with a
# Gaussian kernel smoother (R ksmooth, bandwidth 25) and the indicators are computed on the residuals;
# low-frequency power is R's spectrum() (linear detrend, 10% split-cosine taper, padding to a highly
# composite length) averaged over the lowest 1/8 of the Fourier frequencies, zero excluded.

def ksmooth_resid(x: pd.Series, bw: float = 25.0) -> pd.Series:
    """Residuals of R's ksmooth(1:n, x, "normal", bandwidth = bw) (two-sided, so up to 4 sd = 37 days of look-ahead)."""
    y = x.values.astype(float)
    sd = 0.3706506 * bw
    cut = int(np.floor(4 * sd))
    k = np.exp(-0.5 * (np.arange(-cut, cut + 1) / sd) ** 2)
    sm = np.convolve(y, k, mode="same") / np.convolve(np.ones(len(y)), k, mode="same")
    return pd.Series(y - sm, index=x.index)


def _r_lowfreq_power(x: np.ndarray, frac: float = 1 / 8, taper: float = 0.1) -> float:
    n0 = len(x)
    t = np.arange(n0) - (n0 - 1) / 2
    x = x - x.mean() - np.sum(x * t) / np.sum(t ** 2) * t
    m = int(np.floor(n0 * taper))
    w = np.ones(n0)
    if m > 0:
        w[:m] = 0.5 * (1 - np.cos(np.pi * (2 * np.arange(1, m + 1) - 1) / (2 * m)))
        w[n0 - m:] = w[:m][::-1]
    n = n0
    while True:
        r = n
        for f in (2, 3, 5):
            while r % f == 0:
                r //= f
        if r == 1:
            break
        n += 1
    p = np.abs(np.fft.fft(np.r_[x * w, np.zeros(n - n0)])[1 : n // 2 + 1]) ** 2 / (n0 * (1 - 1.25 * taper))
    return float(p[: max(1, int(np.floor(frac * (n // 2))))].mean())


def rolling_lowfreq_psd_r(x: pd.Series, n: int = 500) -> pd.Series:
    v = x.values
    out = np.full(len(v), np.nan)
    for i in range(n - 1, len(v)):
        out[i] = _r_lowfreq_power(v[i - n + 1 : i + 1])
    return pd.Series(out, index=x.index)


# ----------------------------------------------------------------------------
# Out-of-sample forecasting
# ----------------------------------------------------------------------------

def forward_drawdown(px: pd.Series, h: int, thr: float) -> pd.Series:
    v = px.values
    y = np.full(len(v), np.nan)
    for i in range(len(v) - h):
        y[i] = float(v[i + 1 : i + h + 1].min() / v[i] - 1 <= -thr)
    return pd.Series(y, index=px.index)


def expanding_logit(X: pd.DataFrame, y: pd.Series, start_year: int, gap: int) -> pd.Series:
    pred = pd.Series(np.nan, index=X.index)
    years = sorted(set(X.index.year))
    pos = {d: i for i, d in enumerate(X.index)}
    for Y in years:
        if Y < start_year:
            continue
        test = X.index[(X.index.year == Y)]
        test = test[~y.loc[test].isna()]
        if len(test) == 0:
            continue
        cut = pos[test[0]] - gap
        tr = X.index[:cut]
        tr = tr[~y.loc[tr].isna()]
        sc = StandardScaler().fit(X.loc[tr])
        m = LogisticRegression(C=1.0, max_iter=2000).fit(sc.transform(X.loc[tr]), y.loc[tr])
        pred.loc[test] = m.predict_proba(sc.transform(X.loc[test]))[:, 1]
    return pred


def block_bootstrap_auc_diff(y, p1, p0, block=60, B=1000, seed=0):
    rng = np.random.default_rng(seed)
    n = len(y)
    nb = int(np.ceil(n / block))
    diffs = []
    for _ in range(B):
        starts = rng.integers(0, n, nb)
        idx = np.concatenate([(np.arange(s, s + block) % n) for s in starts])[:n]
        yy = y[idx]
        if yy.min() == yy.max():
            continue
        diffs.append(roc_auc_score(yy, p1[idx]) - roc_auc_score(yy, p0[idx]))
    diffs = np.array(diffs)
    return float(np.quantile(diffs, 0.025)), float(np.quantile(diffs, 0.975)), float((diffs <= 0).mean())


def block_mean_ci(x: np.ndarray, block: int, B: int = 2000, seed: int = 0) -> list[float]:
    rng = np.random.default_rng(seed)
    n = len(x)
    nb = int(np.ceil(n / block))
    m = [x[(rng.integers(0, n, nb)[:, None] + np.arange(block)[None, :]).ravel()[:n] % n].mean() for _ in range(B)]
    return [float(np.quantile(m, 0.025)), float(np.quantile(m, 0.975))]


def within_year_auc(y: np.ndarray, p: np.ndarray, years: np.ndarray) -> float:
    a = [roc_auc_score(y[years == t], p[years == t]) for t in np.unique(years)
         if 0 < y[years == t].sum() < (years == t).sum()]
    return float(np.mean(a))


def expanding_ols(X: pd.DataFrame, y: pd.Series, start_year: int, gap: int) -> pd.Series:
    pred = pd.Series(np.nan, index=X.index)
    pos = {d: i for i, d in enumerate(X.index)}
    for Y in sorted(set(X.index.year)):
        if Y < start_year:
            continue
        test = X.index[(X.index.year == Y)]
        test = test[~y.loc[test].isna()]
        if len(test) == 0:
            continue
        tr = X.index[: pos[test[0]] - gap]
        tr = tr[~y.loc[tr].isna()]
        m = sm.OLS(y.loc[tr], sm.add_constant(X.loc[tr])).fit()
        pred.loc[test] = m.predict(sm.add_constant(X.loc[test], has_constant="add"))
    return pred


def diebold_mariano(e1: np.ndarray, e0: np.ndarray, lag: int = 22) -> tuple[float, float]:
    """DM test on squared-error loss; positive stat => model 1 worse than model 0."""
    d = e1 ** 2 - e0 ** 2
    T = len(d)
    dbar = d.mean()
    gamma = [np.sum((d[k:] - dbar) * (d[: T - k] - dbar)) / T for k in range(lag + 1)]
    lrv = gamma[0] + 2 * sum((1 - k / (lag + 1)) * gamma[k] for k in range(1, lag + 1))
    stat = dbar / np.sqrt(lrv / T)
    return float(stat), float(2 * (1 - stats.norm.cdf(abs(stat))))


# ----------------------------------------------------------------------------

def main() -> None:
    R, vix = load_returns()
    raw = ROOT / "data" / "raw" / "indices"
    spx = pd.read_csv(raw / "GSPC.csv", parse_dates=["date"]).set_index("date")["close"]
    spx = spx.reindex(R.index)
    d = load(50)
    res: dict = {"n_windows": int(len(d)), "start": str(d.index[0].date()), "end": str(d.index[-1].date())}

    # one extra Gaussian draw per window: the "null ceiling" for explained variance
    X = R.values
    rng = np.random.default_rng(123)
    draw = np.empty(len(d))
    for j, t in enumerate(range(49, len(R))):
        W = X[t - 49 : t + 1]
        Z = rng.multivariate_normal(W.mean(0), np.cov(W.T), size=50)
        draw[j] = tda.landscape_norm(tda.diagrams(Z)[1], 1)
    d["gauss_draw"] = draw

    # ---------------- 1. How much of the norm is second-moment information? ------
    L = np.log(d["raw_h1_L1"])
    expl = {}
    for s in (1, 20, 50):
        a = np.log(d["raw_h1_L1"].rolling(s).mean())
        g = np.log(d["gauss_mean"].rolling(s).mean())
        rv = np.log(d["rv"].rolling(s).mean())
        dr = np.log(d["gauss_draw"].rolling(s).mean() + 1e-12)
        m = a.notna()
        expl[f"smooth_{s}"] = {
            "r2_on_log_rv": float(np.corrcoef(a[m], rv[m])[0, 1] ** 2),
            "r2_on_log_gauss_expected": float(np.corrcoef(a[m], g[m])[0, 1] ** 2),
        }
        # The ceiling uses one independent draw per window, so it is only comparable without
        # smoothing: averaging independent draws over overlapping windows would overstate it.
        if s == 1:
            expl[f"smooth_{s}"]["null_ceiling_r2"] = float(np.corrcoef(dr[m], g[m])[0, 1] ** 2)
    Xr = sm.add_constant(pd.DataFrame({"log_rv": np.log(d.rv), "mean_corr": d.mean_corr}))
    fit = sm.OLS(L, Xr).fit(cov_type="HAC", cov_kwds={"maxlags": 50})
    expl["ols_logL1_on_logrv_corr"] = {"r2": float(fit.rsquared), "coef": fit.params.round(4).to_dict(),
                                       "t": fit.tvalues.round(2).to_dict()}
    res["explained_variance"] = expl

    # Scaling check: theory says L1 ~ scale^2 for fixed shape
    b = sm.OLS(L, sm.add_constant(np.log(d["scale"]))).fit().params.iloc[1]
    res["scaling_exponent_logL1_on_logscale"] = float(b)

    # ---------------- 2. Null-model calibration ---------------------------------
    # gauss_pctl = share of the 40 twins below the observation; "above the 95th" is 39 or 40
    # twins below (strictly > 0.95) and "below the 5th" is 0 or 1, each 2/41 = 4.9% under
    # exchangeability. Intervals: moving-block bootstrap over windows (blocks of 250 days).
    pct = d["gauss_pctl"].values
    hi, lo = (pct > 0.95).astype(float), (pct < 0.05).astype(float)
    res["gaussian_null"] = {
        "share_above_95": float(hi.mean()), "share_above_95_ci": block_mean_ci(hi, 250),
        "share_below_05": float(lo.mean()), "share_below_05_ci": block_mean_ci(lo, 250),
        "nominal_each": 2 / 41, "mean_percentile": float(pct.mean()),
    }
    res["permutation_null"] = {
        "share_above_95": float((d["perm_pctl"] > 0.95).mean()),
        "share_below_05": float((d["perm_pctl"] < 0.05).mean()),
        "median_ratio_obs_to_perm": float(np.median(d["raw_h1_L1"] / d["perm_mean"])),
    }

    # ---------------- 3. Events and Gidea-Katz trend statistics ------------------
    eps = drawdown_episodes(spx.dropna(), 0.15)
    events = {f"S&P peak {e['peak'].date()} ({e['depth']:.0%})": str(e["peak"].date()) for e in eps
              if e["peak"] >= d.index[749]}   # 500 windows for the rolling variance + 250 for the trend
    events.update(GK_EVENTS)
    res["events"] = events

    series = {
        "L1 norm": d["raw_h1_L1"],
        "L2 norm": d["raw_h1_L2"],
        "Gaussian-expected L1": d["gauss_mean"],
        "Realised variance": d["rv"],
    }
    stats_tbl = []
    placebo = {}
    for name, s in series.items():
        var = rolling_variance(s)
        psd = rolling_lowfreq_psd(s)
        placebo[name] = {"var": kendall_all(var), "psd": kendall_all(psd)}
        for ev, date in events.items():
            dt = pd.Timestamp(date)
            tv, tp = kendall_before(var, dt), kendall_before(psd, dt)
            stats_tbl.append({
                "series": name, "event": ev, "date": date,
                "tau_var": tv, "tau_psd": tp,
                "p_var": float((placebo[name]["var"] >= tv).mean()),
                "p_psd": float((placebo[name]["psd"] >= tp).mean()),
            })
    T = pd.DataFrame(stats_tbl)
    T.to_csv(RES / "markets_kendall.csv", index=False)
    res["kendall"] = T.round(3).to_dict(orient="records")
    res["placebo_tau_quantiles"] = {
        k: {m: np.quantile(v[m], [0.5, 0.9, 0.95]).round(3).tolist() for m in ("var", "psd")}
        for k, v in placebo.items()
    }
    # The same test under the protocol Gidea & Katz state they follow (Guttal et al. 2016): kernel-detrended residuals.
    gk_rows, gk_pl = [], {}
    for name, s in series.items():
        rs = ksmooth_resid(s)
        var, psd = rolling_variance(rs), rolling_lowfreq_psd_r(rs)
        gk_pl[name] = {"var": kendall_all(var), "psd": kendall_all(psd)}
        for ev, date in events.items():
            tv, tp = kendall_before(var, pd.Timestamp(date)), kendall_before(psd, pd.Timestamp(date))
            gk_rows.append({"series": name, "event": ev, "date": date, "tau_var": tv, "tau_psd": tp,
                            "p_var": float((gk_pl[name]["var"] >= tv).mean()),
                            "p_psd": float((gk_pl[name]["psd"] >= tp).mean())})
    res["kendall_gk_protocol"] = pd.DataFrame(gk_rows).round(3).to_dict(orient="records")
    res["placebo_tau_quantiles_gk_protocol"] = {
        k: {m: np.quantile(v[m], [0.5, 0.9, 0.95]).round(3).tolist() for m in ("var", "psd")}
        for k, v in gk_pl.items()
    }

    # ---------------- 4. Out-of-sample: forward drawdown classification ---------
    feats = pd.DataFrame({
        "log_rv": np.log(d["rv"]),
        "log_vix": np.log(d["vix"]),
        "mean_corr": d["mean_corr"],
        "eig": d["top_eig_share"],
        "log_L1": np.log(d["raw_h1_L1"].rolling(20).mean()),
        "log_L2": np.log(d["raw_h1_L2"].rolling(20).mean()),
        "excess_z": ((d["raw_h1_L1"] - d["gauss_mean"]) / d["gauss_sd"]).rolling(20).mean(),
        "log_normL1": np.log(d["norm_h1_L1"].rolling(20).mean()),
    }).dropna()
    oos = {}
    B0 = ["log_rv", "log_vix", "mean_corr", "eig"]
    specs = {
        "RV": ["log_rv"],
        "RV+VIX": ["log_rv", "log_vix"],
        "base": B0,
        "norm alone": ["log_L1"],
        "base+norm": B0 + ["log_L1"],
        "base+excess": B0 + ["excess_z"],
        "base+scalefree": B0 + ["log_normL1"],
    }
    for h, thr in ((20, 0.05), (60, 0.10)):
        y = forward_drawdown(spx, h, thr).reindex(feats.index)
        preds = {k: expanding_logit(feats[v], y, 2000, h) for k, v in specs.items()}
        mask = ~y.isna()
        for p in preds.values():
            mask &= ~p.isna()
        yy = y[mask].values.astype(int)
        block = {}
        base = preds["base"][mask].values
        yrs = y[mask].index.year.values
        for k, p in preds.items():
            pv = p[mask].values
            entry = {"auc": float(roc_auc_score(yy, pv)), "auc_within_year_mean": within_year_auc(yy, pv, yrs)}
            if k not in ("RV", "RV+VIX", "base", "norm alone"):
                lo, hi, pneg = block_bootstrap_auc_diff(yy, pv, base, block=h)
                entry.update({"delta_vs_base": entry["auc"] - float(roc_auc_score(yy, base)),
                              "ci95": [lo, hi], "p_delta_le_0": pneg})
            block[k] = entry
        block["base_rate"] = float(yy.mean())
        block["n"] = int(len(yy))
        oos[f"dd{int(thr*100)}_h{h}"] = block
        if h == 60:
            preds_60, y_60, mask_60 = preds, y, mask
    res["oos_drawdown"] = oos

    # ---------------- 5. Out-of-sample HAR volatility forecasting ---------------
    r = R["GSPC"]
    r2 = r ** 2
    tgt = np.log(r2[::-1].rolling(22).mean()[::-1].shift(-1) + 1e-10)  # mean over t+1..t+22
    har = pd.DataFrame({
        "rv_d": np.log(r2 + 1e-10),
        "rv_w": np.log(r2.rolling(5).mean() + 1e-10),
        "rv_m": np.log(r2.rolling(22).mean() + 1e-10),
    })
    har = har.join(feats[["log_L1", "excess_z", "log_vix", "log_normL1", "mean_corr", "eig"]], how="inner").dropna()
    tgt = tgt.reindex(har.index)
    vf = {}
    hspecs = {
        "HAR": ["rv_d", "rv_w", "rv_m"],
        "HAR+L1": ["rv_d", "rv_w", "rv_m", "log_L1"],
        "HAR+VIX": ["rv_d", "rv_w", "rv_m", "log_vix"],
        "HAR+VIX+L1": ["rv_d", "rv_w", "rv_m", "log_vix", "log_L1"],
        "HAR+VIX+excess": ["rv_d", "rv_w", "rv_m", "log_vix", "excess_z"],
        "HAR+VIX+corr+eig": ["rv_d", "rv_w", "rv_m", "log_vix", "mean_corr", "eig"],
        "HAR+VIX+corr+eig+L1": ["rv_d", "rv_w", "rv_m", "log_vix", "mean_corr", "eig", "log_L1"],
    }
    hp = {k: expanding_ols(har[v], tgt, 2000, 22) for k, v in hspecs.items()}
    m = ~tgt.isna()
    for p in hp.values():
        m &= ~p.isna()
    yv = tgt[m].values
    for k, p in hp.items():
        e = yv - p[m].values
        ent = {"mse": float(np.mean(e ** 2))}
        for bk in ("HAR", "HAR+VIX", "HAR+VIX+corr+eig"):
            if k != bk and k.startswith(bk) and not (bk == "HAR+VIX" and "eig" in k):
                e0 = yv - hp[bk][m].values
                ent[f"oos_r2_vs_{bk}"] = float(1 - np.mean(e ** 2) / np.mean(e0 ** 2))
                ent[f"dm_vs_{bk}"] = diebold_mariano(e, e0)
        vf[k] = ent
    res["oos_volatility"] = vf

    # ---------------- 6. Robustness across window length --------------------------
    rob = {}
    for w in (30, 50, 100):
        dw = load(w)
        rob[w] = {
            "corr_log_L1_log_rv": float(np.corrcoef(np.log(dw.raw_h1_L1 + 1e-12), np.log(dw.rv))[0, 1]),
            "corr_log_L1_log_rv_smooth20": float(np.corrcoef(
                np.log(dw.raw_h1_L1.rolling(20).mean()).dropna(),
                np.log(dw.rv.rolling(20).mean()).dropna())[0, 1]),
            "corr_normL1_top_eig_share": float(np.corrcoef(dw.norm_h1_L1, dw.top_eig_share)[0, 1]),
        }
        for col in ("raw_h1_L1", "raw_h1_L2"):
            v, ps = rolling_variance(dw[col]), rolling_lowfreq_psd(dw[col])
            for ev, date in GK_EVENTS.items():
                rob[w][f"tau_var_{col}_{date}"] = kendall_before(v, pd.Timestamp(date))
                rob[w][f"tau_psd_{col}_{date}"] = kendall_before(ps, pd.Timestamp(date))
    res["robustness_window"] = rob

    # ---------------- 7. Robustness of the main conclusions: w = 30, 100 and the L2 norm -------
    y20 = forward_drawdown(spx, 20, 0.05)
    rob2 = {}
    for w, col in ((30, "raw_h1_L1"), (50, "raw_h1_L1"), (100, "raw_h1_L1"), (50, "raw_h1_L2")):
        dw = load(w)
        pos = dw[col] > 0   # with w = 30 about 2% of windows have no H1 class at all
        ent = {"windows": int(len(dw)), "share_zero_norm": float(1 - pos.mean()),
               "r2_log_norm_on_log_rv": float(np.corrcoef(np.log(dw[col][pos]), np.log(dw["rv"][pos]))[0, 1] ** 2)}
        if "gauss_pctl" in dw and col == "raw_h1_L1":   # Gaussian twins were drawn for w = 50 only
            pc = dw["gauss_pctl"].values
            ent.update({"share_above_95": float((pc > 0.95).mean()), "share_below_05": float((pc < 0.05).mean()),
                        "r2_log_norm_on_log_gauss_mean": float(np.corrcoef(np.log(dw[col] + 1e-12),
                                                                           np.log(dw["gauss_mean"] + 1e-12))[0, 1] ** 2)})
        fw = pd.DataFrame({"log_rv": np.log(dw["rv"]), "log_vix": np.log(dw["vix"]), "mean_corr": dw["mean_corr"],
                           "eig": dw["top_eig_share"], "norm": np.log(dw[col].rolling(20).mean() + 1e-12)}).dropna()
        yy_ = y20.reindex(fw.index)
        p0 = expanding_logit(fw[["log_rv", "log_vix", "mean_corr", "eig"]], yy_, 2000, 20)
        p1 = expanding_logit(fw[["log_rv", "log_vix", "mean_corr", "eig", "norm"]], yy_, 2000, 20)
        mk = yy_.notna() & p0.notna() & p1.notna()
        yb = yy_[mk].values.astype(int)
        lo_, hi_, _ = block_bootstrap_auc_diff(yb, p1[mk].values, p0[mk].values, block=20)
        ent["dd5_h20_delta_auc"] = float(roc_auc_score(yb, p1[mk].values) - roc_auc_score(yb, p0[mk].values))
        ent["dd5_h20_ci95"] = [lo_, hi_]
        hw = har[["rv_d", "rv_w", "rv_m", "log_vix"]].join(fw[["norm"]], how="inner").dropna()
        tw = tgt.reindex(hw.index)
        q0 = expanding_ols(hw[["rv_d", "rv_w", "rv_m", "log_vix"]], tw, 2000, 22)
        q1 = expanding_ols(hw[["rv_d", "rv_w", "rv_m", "log_vix", "norm"]], tw, 2000, 22)
        mv = tw.notna() & q0.notna() & q1.notna()
        e0, e1 = (tw - q0)[mv].values, (tw - q1)[mv].values
        ent["vol_oos_r2_vs_HAR_VIX"] = float(1 - np.mean(e1 ** 2) / np.mean(e0 ** 2))
        ent["vol_dm"] = diebold_mariano(e1, e0)
        rob2[f"w{w}_{'L1' if col.endswith('L1') else 'L2'}"] = ent
    res["robustness"] = rob2

    dump_json(RES / "markets.json", res)
    # the figure inputs, so that `--figure` can redraw them without the analysis
    fig_in = dict(d=d, spx=spx, events=events, T=T, placebo=placebo, preds=preds_60, y=y_60, mask=mask_60)
    pd.to_pickle(fig_in, ROOT / "data" / "cache" / "markets_figures.pkl")
    figures(**fig_in)
    web_export(d, R, spx, events)
    print(json.dumps({k: res[k] for k in ("explained_variance", "gaussian_null", "oos_drawdown", "oos_volatility")},
                     indent=1, default=str))


# ----------------------------------------------------------------------------
# Figures
# ----------------------------------------------------------------------------

def figures(d, spx, events, T, placebo, preds, y, mask) -> None:
    from matplotlib.dates import YearLocator, DateFormatter
    from matplotlib.ticker import NullFormatter
    peaks = {k: pd.Timestamp(v) for k, v in events.items() if k.startswith("S&P peak")}
    gk = {k: pd.Timestamp(v) for k, v in events.items() if not k.startswith("S&P peak")}

    # Fig 1: the replication panel
    fig, ax = plt.subplots(3, 1, figsize=(style.TEXT_W, 4.0), sharex=True,
                           gridspec_kw={"height_ratios": [1, 1.25, 1]})
    ax[0].semilogy(spx.index, spx.values, color=style.INK, lw=0.7)
    ax[0].set_ylabel("index level")
    ax[0].yaxis.set_minor_formatter(NullFormatter())
    from matplotlib.ticker import FuncFormatter
    ax[0].set_yticks([500, 1000, 2000, 5000])
    ax[0].yaxis.set_major_formatter(FuncFormatter(lambda v, _: f"{v:,.0f}"))
    for k, t in peaks.items():
        depth = k.split("(")[1].rstrip(")").replace("-", "\N{MINUS SIGN}")
        ax[0].annotate(depth, (t, 0.04), xycoords=("data", "axes fraction"), xytext=(2, 0),
                       textcoords="offset points", ha="left", va="bottom", fontsize=6.5, color=style.GREY)
    l1 = d["raw_h1_L1"]
    ax[1].plot(l1.index, l1.values, color=style.LIGHT, lw=0.35, label="daily norm", rasterized=True)
    ax[1].plot(l1.index, l1.rolling(20).mean(), color=style.BLUE, lw=0.8, label="20-day mean")
    ax[1].plot(d.index, d["gauss_mean"].rolling(20).mean(), color=style.INK, lw=0.7, ls=(0, (3, 1.5)),
               label="Gaussian-twin expectation, 20-day mean")
    ax[1].set_yscale("log")
    ax[1].set_ylabel("$\\|\\lambda\\|_1$ of $H_1$")
    ax[1].set_ylim(1e-9, None)
    ax[1].legend(loc="lower left", ncol=3, borderaxespad=0.3, frameon=True, facecolor="white", edgecolor="none",
                 framealpha=0.9)
    ax[2].plot(d.index, d["rv"].rolling(20).mean(), color=style.ROSE, lw=0.8, label="realised variance, 20-day mean")
    ax2 = ax[2].twinx()
    ax2.plot(d.index, d["vix"], color=style.TEAL, lw=0.6, label="VIX (right axis)")
    ax2.spines["right"].set_visible(True)
    ax2.spines["right"].set_linewidth(0.5)
    ax2.set_ylabel("VIX")
    ax[2].set_yscale("log")
    ax[2].set_ylabel("realised variance")
    h1, lab1 = ax[2].get_legend_handles_labels()
    h2, lab2 = ax2.get_legend_handles_labels()
    leg = ax[2].legend(h1 + h2, lab1 + lab2, loc="upper left", ncol=2, borderaxespad=0.3, frameon=True,
                       facecolor="white", edgecolor="none", framealpha=0.9)
    leg.set_zorder(5)
    ax[2].set_zorder(ax2.get_zorder() + 1)       # legend above the VIX line
    ax[2].patch.set_visible(False)
    for a in ax:
        for t in peaks.values():
            a.axvline(t, color=style.GREY, lw=0.5, ls=":", zorder=0)
        for t in gk.values():
            a.axvline(t, color=style.GOLD, lw=0.6, ls=":", zorder=0)
    style.label(ax[0], "a", "S&P 500, log scale, with the depth of each drawdown of 15% or more")
    style.label(ax[1], "b", "$H_1$ landscape norm of 50-day windows of four index returns")
    style.label(ax[2], "c", "realised variance and the VIX")
    ax[2].xaxis.set_major_locator(YearLocator(4))
    ax[2].xaxis.set_minor_locator(YearLocator(1))
    ax[2].xaxis.set_major_formatter(DateFormatter("%Y"))
    ax[2].set_xlim(d.index[0], d.index[-1])
    fig.align_ylabels(list(ax))
    fig.savefig(FIG / "markets_timeseries.pdf")
    plt.close(fig)

    # Fig 2: null calibration, from the 100-twin ensembles of markets_panel.py (every fifth window).
    # Counts of twins below the observation run over 0..100; the bins hold 5 counts in each tail
    # and 7 in between, and the bars are densities per count, flat at 1/101 under the null.
    pu = pd.read_csv(ROOT / "data" / "panel_us.csv", index_col=0, parse_dates=True).dropna(subset=["gauss_count"])
    edges = np.concatenate([[-0.5], np.arange(4.5, 96, 7), [100.5]])
    fig, ax = plt.subplots(1, 4, figsize=(style.TEXT_W, 1.95), gridspec_kw={"width_ratios": [1, 1, 1, 1.05]})
    for m, (a, (col, colr, name)) in enumerate(zip(ax[:3], (("gauss_count", style.GREY, "Gaussian twins"),
                                                            ("exact_count", style.VIOLET, "exact-covariance twins"),
                                                            ("ellip_count", style.GOLD, "elliptical twins")))):
        h, _ = np.histogram(pu[col], bins=edges)
        a.bar(edges[:-1], h / np.diff(edges) / len(pu) * 101, width=np.diff(edges), align="edge",
              color=colr, alpha=0.9, edgecolor="white", lw=0.4)
        a.axhline(1, color=style.INK, ls=(0, (3, 1.5)), lw=0.6)
        a.set_xlim(-0.5, 100.5)
        a.set_ylim(0, 2.0)
        a.set_xticks([0, 50, 100])
        style.label(a, "abc"[m], name)
        a.set_xlabel("twins below the observation")
    ax[0].set_ylabel("density, uniform $=1$")
    for a in ax[1:3]:
        a.set_yticklabels([])
    lx, ly = np.log10(pu["ellip_mean"]), np.log10(pu["L1"].where(pu["L1"] > 0))
    lo, hi = np.nanquantile(np.r_[lx, ly], [0.002, 0.998])
    ax[3].scatter(lx, ly, s=1.2, alpha=0.3, color=style.GOLD, lw=0, rasterized=True)
    ax[3].plot([lo, hi], [lo, hi], color=style.INK, lw=0.6)
    ax[3].set_xlim(lo, hi)
    ax[3].set_ylim(lo, hi)
    ax[3].set_aspect("equal")
    style.label(ax[3], "d", "observed and expected")
    ax[3].set_xlabel("$\\log_{10}$ elliptical-twin mean")
    ax[3].set_ylabel("$\\log_{10}$ observed norm")
    fig.savefig(FIG / "markets_null.pdf")
    plt.close(fig)

    # Fig 3: pre-event Kendall tau against the placebo distribution over all 250-day stretches
    fig, ax = plt.subplots(1, 2, figsize=(style.COL_W, 2.35), sharey=True)
    names = ["L1 norm", "Gaussian-expected L1", "Realised variance"]
    cols = [style.BLUE, style.GREY, style.ROSE]
    for k, stat in enumerate(("var", "psd")):
        for j, (n, c) in enumerate(zip(names, cols)):
            v = placebo[n][stat]
            parts = ax[k].violinplot([v], positions=[j], widths=0.75, showextrema=False)
            for pc in parts["bodies"]:
                pc.set_facecolor(c)
                pc.set_edgecolor("none")
                pc.set_alpha(0.28)
            sub = T[(T.series == n)]
            ax[k].scatter(np.full(len(sub), j) + np.linspace(-0.16, 0.16, len(sub)), sub[f"tau_{stat}"],
                          s=7, color=c, zorder=3, lw=0)
        ax[k].set_xticks(range(3))
        ax[k].set_xticklabels(["$H_1$\nnorm", "Gaussian\nexpectation", "realised\nvariance"], fontsize=6.5)
        ax[k].tick_params(axis="x", length=0)
        ax[k].axhline(0, color=style.GREY, lw=0.4)
        ax[k].set_xlim(-0.55, 2.55)
    style.label(ax[0], "a", "rolling variance")
    style.label(ax[1], "b", "low-frequency power")
    ax[0].set_ylabel("Kendall $\\tau$, 250 days before the event")
    ax[0].set_ylim(-1.02, 1.02)
    fig.savefig(FIG / "markets_kendall.pdf")
    plt.close(fig)

    # Fig 4: out-of-sample ROC curves (60-day, 10% drawdown)
    from sklearn.metrics import roc_curve
    fig, ax = plt.subplots(figsize=(style.COL_W, 2.5))
    yy = y[mask].values.astype(int)
    names = {"base": "base", "norm alone": "norm alone", "base+norm": "base + norm",
             "base+excess": "base + excess over twins"}
    for k, c, ls in (("base", style.INK, "-"), ("norm alone", style.GOLD, "-"), ("base+norm", style.BLUE, "-"),
                     ("base+excess", style.TEAL, (0, (3, 1.5)))):
        fpr, tpr, _ = roc_curve(yy, preds[k][mask].values)
        ax.plot(fpr, tpr, color=c, lw=0.9, ls=ls,
                label=f"{names[k]}: {roc_auc_score(yy, preds[k][mask].values):.3f}")
    ax.plot([0, 1], [0, 1], color=style.GREY, lw=0.5, ls=":")
    ax.set_xlim(0, 1)
    ax.set_ylim(0, 1.005)
    ax.set_xlabel("false positive rate")
    ax.set_ylabel("true positive rate")
    ax.legend(loc="lower right", fontsize=6.5, title="model: out-of-sample AUC", title_fontsize=6.5,
              alignment="right")
    fig.savefig(FIG / "markets_roc.pdf")
    plt.close(fig)


def web_export(d, R, spx, events) -> None:
    """Compact JSON for the browser demo: daily returns (for live PH in the browser)
    plus the precomputed series and null bands."""
    R = R.loc[d.index[0] - pd.Timedelta(days=120):]
    out = {
        "tickers": ["S&P 500", "DJIA", "NASDAQ", "Russell 2000"],
        "dates": [x.strftime("%Y-%m-%d") for x in R.index],
        "returns": np.round(R.values * 1e4).astype(int).tolist(),  # basis points
        "spx": np.round(spx.reindex(R.index).values, 2).tolist(),
        "window": 50,
        "series": {
            "date": [x.strftime("%Y-%m-%d") for x in d.index],
            "L1": [float(f"{v:.4g}") for v in d["raw_h1_L1"]],
            "L2": [float(f"{v:.4g}") for v in d["raw_h1_L2"]],
            "gauss_mean": [float(f"{v:.4g}") for v in d["gauss_mean"]],
            "gauss_q05": [float(f"{v:.4g}") for v in d["gauss_q05"]],
            "gauss_q95": [float(f"{v:.4g}") for v in d["gauss_q95"]],
            "gauss_pctl": [round(v, 3) for v in d["gauss_pctl"]],
            "rv": [float(f"{v:.4g}") for v in d["rv"]],
            "vix": [round(v, 2) for v in d["vix"]],
            "mean_corr": [round(v, 3) for v in d["mean_corr"]],
            "normL1": [float(f"{v:.4g}") for v in d["norm_h1_L1"]],
        },
        "events": events,
    }
    dump_json(WEB / "markets.json", out, compact=True)


if __name__ == "__main__":
    import sys
    if "--figure" in sys.argv:          # redraw from the inputs saved by the last full run
        figures(**pd.read_pickle(ROOT / "data" / "cache" / "markets_figures.pkl"))
    else:
        main()
