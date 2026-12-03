"""Study 1, broadened: analysis of the ten return universes computed by markets_panel.py.

For each universe:
  calibration  share of windows above the 95th and below the 5th percentile of each twin ensemble
               (count of B = 100 twins below the observation >= 96, or <= 4; 5/101 = 4.95% each
               under exchangeability), with 95% moving-block bootstrap intervals (blocks of 50
               sampled windows = 250 days), for the landscape norm and for the median H1 birth;
  variance     R^2 of the log norm on log trace, on the log Gaussian-twin mean and on the log
               elliptical-twin mean, against the ceiling R^2 of one twin draw on its own mean;
  tails        Spearman correlation of the Gaussian and elliptical percentiles with Mardia's
               kurtosis ratio;
  forecasts    strictly out-of-sample, expanding window refitted yearly after a five-year burn-in:
               (a) log mean squared equal-weight portfolio return over the next 22 days, HAR
               (daily, weekly, monthly log RV of the portfolio) + mean correlation + leading-
               eigenvalue share, with and without the 20-day mean log norm; out-of-sample R^2 and
               Diebold-Mariano test (HAC lag 22); and again with the log trace of the window's own
               50-day covariance added to the base;
               (b) a forward 20-day drawdown of the portfolio beyond the 85th percentile of the drawdowns
               that have matured before the first test year (fixed, so no label depends on test data),
               logistic on log monthly RV, mean correlation and eigenvalue share, with and without
               the norm; AUC difference with a moving-block bootstrap interval;
  trends       Gidea-Katz trend test before every drawdown of 20% or more of the portfolio:
               Kendall's tau of the 500-day rolling variance of the norm, and of the trace, over
               the 250 days before the peak, with placebo p-values from all 250-day stretches.

Writes results/markets_panel.json, results/markets_panel_events.csv and
paper/figures/markets_panel.pdf.
"""
from __future__ import annotations

from pathlib import Path

import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
from scipy import stats
from sklearn.metrics import roc_auc_score

import style
from markets_analysis import (diebold_mariano, drawdown_episodes, expanding_logit, expanding_ols,
                              kendall_all, kendall_before, rolling_variance)
from markets_panel import UNIVERSES, returns
from util import dump_json

ROOT = Path(__file__).resolve().parents[1]
RES, FIG = ROOT / "results", ROOT / "paper" / "figures"
style.setup()
B = 100


def block_ci(x: np.ndarray, block: int = 50, n_boot: int = 2000, seed: int = 0) -> list[float]:
    rng = np.random.default_rng(seed)
    n = len(x)
    nb = int(np.ceil(n / block))
    m = np.empty(n_boot)
    for b in range(n_boot):
        s = rng.integers(0, n, nb)
        idx = (s[:, None] + np.arange(block)[None, :]).ravel()[:n] % n
        m[b] = x[idx].mean()
    return [float(np.quantile(m, 0.025)), float(np.quantile(m, 0.975))]


def r2(a, b) -> float:
    ok = np.isfinite(a) & np.isfinite(b)
    return float(np.corrcoef(a[ok], b[ok])[0, 1] ** 2)


def lg(x) -> np.ndarray:
    x = np.asarray(x, float)
    return np.where(x > 0, np.log(np.where(x > 0, x, 1)), np.nan)


def calibration(s: pd.DataFrame, kinds: list[str]) -> dict:
    out = {}
    for k in kinds:
        for pre, name in (("", "norm"), ("bm_", "birth")):
            c = s[f"{pre}{k}_count"].values
            hi, lo = (c >= B - 4).astype(float), (c <= 4).astype(float)
            out[f"{name}_{k}"] = {"above": float(hi.mean()), "above_ci": block_ci(hi),
                                  "below": float(lo.mean()), "below_ci": block_ci(lo, seed=1),
                                  "mean_pct": float((c / B).mean())}
    out["nominal"] = 5 / (B + 1)
    return out


def portfolio_features(d: pd.DataFrame) -> pd.DataFrame:
    p2 = d["port"] ** 2
    return pd.DataFrame({
        "rv_d": np.log(p2 + 1e-10), "rv_w": np.log(p2.rolling(5).mean() + 1e-10),
        "rv_m": np.log(p2.rolling(22).mean() + 1e-10),
        "corr": d["mean_corr"], "eig": d["top_share"],
        "log_L1": np.log(d["L1"].rolling(20).mean() + 1e-12),
        "log_trace": np.log(d["trace"]),
    }, index=d.index)


def forecasts(d: pd.DataFrame) -> dict:
    F = portfolio_features(d).dropna()
    start = F.index[0].year + 6
    p2 = d["port"] ** 2
    tgt = np.log(p2[::-1].rolling(22).mean()[::-1].shift(-1) + 1e-10).reindex(F.index)
    base = ["rv_d", "rv_w", "rv_m", "corr", "eig"]
    p0 = expanding_ols(F[base], tgt, start, 22)
    p1 = expanding_ols(F[base + ["log_L1"]], tgt, start, 22)
    m = tgt.notna() & p0.notna() & p1.notna()
    e0, e1 = (tgt - p0)[m].values, (tgt - p1)[m].values
    vol = {"start_year": start, "n": int(m.sum()), "mse_base": float(np.mean(e0 ** 2)),
           "mse_plus_norm": float(np.mean(e1 ** 2)), "oos_r2_gain": float(1 - np.mean(e1 ** 2) / np.mean(e0 ** 2)),
           "dm": diebold_mariano(e1, e0)}
    # the same comparison with the window's own 50-day variance (log trace of its covariance) in the base,
    # so that the norm is not credited with the volatility information of its own window
    bt = base + ["log_trace"]
    p0t = expanding_ols(F[bt], tgt, start, 22)
    p1t = expanding_ols(F[bt + ["log_L1"]], tgt, start, 22)
    mt = m & p0t.notna() & p1t.notna()
    f0, f1, g0 = (tgt - p0t)[mt].values, (tgt - p1t)[mt].values, (tgt - p0)[mt].values
    vol["with_trace"] = {"n": int(mt.sum()), "trace_gain_over_base": float(1 - np.mean(f0 ** 2) / np.mean(g0 ** 2)),
                         "oos_r2_gain": float(1 - np.mean(f1 ** 2) / np.mean(f0 ** 2)), "dm": diebold_mariano(f1, f0)}
    # forward 20-day drawdown of the cumulative portfolio log return
    cum = d["port"].cumsum()
    v = cum.values
    fwd = np.full(len(v), np.nan)
    for i in range(len(v) - 20):
        fwd[i] = v[i + 1:i + 21].min() - v[i]
    fwd = pd.Series(fwd, index=d.index)
    # Event threshold: 15th percentile of the outcomes that have matured before the first test year (the first
    # training set of the expanding refit), so that no label depends on held-out data.
    first_test = F.index[F.index.year >= start][0]
    matured = fwd.reindex(F.index).loc[:first_test].iloc[:-21].dropna()
    thr = float(np.quantile(matured, 0.15))
    y = (fwd <= thr).astype(float).where(fwd.notna()).reindex(F.index)
    cols0 = ["rv_m", "corr", "eig"]
    q0 = expanding_logit(F[cols0], y, start, 20)
    q1 = expanding_logit(F[cols0 + ["log_L1"]], y, start, 20)
    mk = y.notna() & q0.notna() & q1.notna()
    yy, a0, a1 = y[mk].values.astype(int), q0[mk].values, q1[mk].values
    rng = np.random.default_rng(0)
    n = len(yy)
    diffs = []
    for _ in range(1000):
        s = rng.integers(0, n, int(np.ceil(n / 20)))
        idx = (s[:, None] + np.arange(20)[None, :]).ravel()[:n] % n
        if yy[idx].min() == yy[idx].max():
            continue
        diffs.append(roc_auc_score(yy[idx], a1[idx]) - roc_auc_score(yy[idx], a0[idx]))
    dd = {"threshold_log_return": thr, "threshold_n_matured": int(len(matured)), "base_rate": float(yy.mean()), "n": n,
          "auc_base": float(roc_auc_score(yy, a0)), "auc_plus_norm": float(roc_auc_score(yy, a1)),
          "delta_auc": float(roc_auc_score(yy, a1) - roc_auc_score(yy, a0)),
          "ci95": [float(np.quantile(diffs, 0.025)), float(np.quantile(diffs, 0.975))]}
    return {"volatility": vol, "drawdown": dd}


def trends(d: pd.DataFrame, key: str) -> tuple[list[dict], dict]:
    px = np.exp(d["port"].cumsum())
    eps = drawdown_episodes(px, 0.20)
    out, placebo = [], {}
    for col in ("L1", "trace"):
        v = rolling_variance(d[col])
        placebo[col] = (v, kendall_all(v))
    for e in eps:
        row = {"universe": key, "peak": str(e["peak"].date()), "depth": float(e["depth"])}
        for col in ("L1", "trace"):
            v, pl = placebo[col]
            t = kendall_before(v, e["peak"])
            row[f"tau_{col}"] = t
            row[f"p_{col}"] = float((pl >= t).mean()) if np.isfinite(t) else np.nan
        if np.isfinite(row["tau_L1"]) and np.isfinite(row["tau_trace"]):
            out.append(row)
    summ = {"events": len(out),
            "norm_p_below_0.1": int(sum(r["p_L1"] < 0.1 for r in out if np.isfinite(r["p_L1"]))),
            "trace_p_below_0.1": int(sum(r["p_trace"] < 0.1 for r in out if np.isfinite(r["p_trace"])))}
    return out, summ


def main() -> None:
    res, events = {}, []
    for key, u in UNIVERSES.items():
        d = pd.read_csv(ROOT / "data" / f"panel_{key}.csv", index_col=0, parse_dates=True)
        s = d.dropna(subset=["gauss_count"])
        kinds = ["gauss", "exact", "ellip"] + (["shuf"] if u.get("delay") else [])
        ent = {"label": u["label"], "tickers": u["tickers"], "dim": 4 if u.get("delay") else len(u["tickers"]),
               "start": str(d.index[0].date()), "end": str(d.index[-1].date()), "windows": int(len(d)),
               "twin_windows": int(len(s)), "bad_ticks_removed": int(returns(key)[1]["bad_ticks_removed"]),
               "calibration": calibration(s, kinds)}
        L = lg(s["L1"])
        ent["variance"] = {"r2_log_trace": r2(L, lg(s["trace"])), "r2_gauss_mean": r2(L, lg(s["gauss_mean"])),
                           "r2_ellip_mean": r2(L, lg(s["ellip_mean"])),
                           "ceiling_gauss": r2(lg(s["gauss_draw"]), lg(s["gauss_mean"])),
                           "ceiling_ellip": r2(lg(s["ellip_draw"]), lg(s["ellip_mean"]))}
        ent["tails"] = {"median_kurtosis_ratio": float(s["kurt_ratio"].median()),
                        "spearman_gauss_pct_kurtosis": float(stats.spearmanr(s["gauss_count"], s["kurt_ratio"])[0]),
                        "spearman_ellip_pct_kurtosis": float(stats.spearmanr(s["ellip_count"], s["kurt_ratio"])[0])}
        ent["forecasts"] = forecasts(d)
        ev, summ = trends(d, key)
        events += ev
        ent["trends"] = summ
        res[key] = ent
        c = ent["calibration"]
        print(f"{key:10s} gauss {c['norm_gauss']['above']:.3f}/{c['norm_gauss']['below']:.3f} "
              f"exact {c['norm_exact']['above']:.3f}/{c['norm_exact']['below']:.3f} "
              f"ellip {c['norm_ellip']['above']:.3f}/{c['norm_ellip']['below']:.3f} "
              f"R2 ellip {ent['variance']['r2_ellip_mean']:.2f} ceil {ent['variance']['ceiling_ellip']:.2f} "
              f"vol {ent['forecasts']['volatility']['oos_r2_gain']:+.4f} dAUC {ent['forecasts']['drawdown']['delta_auc']:+.3f} "
              f"trends {summ}", flush=True)
    pd.DataFrame(events).to_csv(RES / "markets_panel_events.csv", index=False)
    ev = pd.DataFrame(events).dropna()
    pooled = {"events": int(len(ev)),
              "spearman_tau_norm_vs_trace": float(stats.spearmanr(ev.tau_L1, ev.tau_trace)[0]) if len(ev) > 2 else None,
              "norm_p_below_0.1": int((ev.p_L1 < 0.1).sum()), "trace_p_below_0.1": int((ev.p_trace < 0.1).sum())}
    dump_json(RES / "markets_panel.json", {"twins_per_window": B, "stride_days": 5, "window": 50,
                                           "universes": res, "events_pooled": pooled})
    figure(res)


def figure(res: dict) -> None:
    keys = list(res)
    lab = [res[k]["label"] for k in keys]
    y = np.arange(len(keys))[::-1]
    fig, ax = plt.subplots(1, 3, figsize=(7.2, 3.3), sharey=True, gridspec_kw={"width_ratios": [1.25, 1, 1]})
    nom = 5 / (B + 1) * 100
    for kind, col, off, name in (("gauss", style.GREY, 0.18, "Gaussian twin"), ("exact", style.VIOLET, 0.0, "exact-covariance twin"),
                                 ("ellip", style.GOLD, -0.18, "elliptical twin")):
        a = np.array([res[k]["calibration"][f"norm_{kind}"]["above"] for k in keys]) * 100
        b = np.array([res[k]["calibration"][f"norm_{kind}"]["below"] for k in keys]) * 100
        ax[0].scatter(b, y + off, color=col, s=13, marker="<", label=f"{name}, below 5th", zorder=3)
        ax[0].scatter(a, y + off, color=col, s=13, marker=">", facecolor="none", lw=0.8, label=f"{name}, above 95th", zorder=3)
    ax[0].axvline(nom, color=style.INK, lw=0.6, ls="--")
    ax[0].set_yticks(y)
    ax[0].set_yticklabels(lab)
    ax[0].set_xlabel("share of windows (%)")
    ax[0].set_title("Norm outside its twins")
    ax[0].grid(axis="x", alpha=0.3)
    ax[0].legend(loc="upper center", bbox_to_anchor=(1.1, -0.2), ncol=3, fontsize=6.5)
    g = np.array([res[k]["forecasts"]["volatility"]["oos_r2_gain"] for k in keys]) * 100
    ax[1].barh(y, g, color=[style.BLUE if v > 0 else style.ROSE for v in g], height=0.55)
    ax[1].axvline(0, color=style.INK, lw=0.6)
    ax[1].set_xlabel("out-of-sample $R^2$ gain (%)")
    ax[1].set_title("Volatility, +norm")
    ax[1].grid(axis="x", alpha=0.3)
    da = np.array([res[k]["forecasts"]["drawdown"]["delta_auc"] for k in keys])
    lo = np.array([res[k]["forecasts"]["drawdown"]["ci95"][0] for k in keys])
    hi = np.array([res[k]["forecasts"]["drawdown"]["ci95"][1] for k in keys])
    ax[2].errorbar(da, y, xerr=[da - lo, hi - da], fmt="o", color=style.BLUE, ms=3.5, lw=0.8, capsize=1.5)
    ax[2].axvline(0, color=style.INK, lw=0.6)
    ax[2].set_xlabel(r"$\Delta$AUC, 95% CI")
    ax[2].set_title("Drawdowns, +norm")
    ax[2].grid(axis="x", alpha=0.3)
    fig.tight_layout()
    fig.savefig(FIG / "markets_panel.pdf")


if __name__ == "__main__":
    main()
