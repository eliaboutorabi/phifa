"""The Gaussian factor of Proposition 2: phi_n(rho) = E ||lambda||_1 of n Gaussian points in R^4
with unit total variance and equicorrelation rho, and the observed windows against it. Also the
elliptical factor of Proposition 3 for Student-t clouds with the same covariance (nu = 3...30).

Writes results/gaussian_phi.json and paper/figures/markets_phi.pdf.
"""
from __future__ import annotations

from pathlib import Path

import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
from joblib import Parallel, delayed

import style
import tda
from util import dump_json

ROOT = Path(__file__).resolve().parents[1]
FIG, RES = ROOT / "paper" / "figures", ROOT / "results"
style.setup()

N, M, B = 50, 4, 400
RHOS = [-0.2, -0.1, 0.0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.85, 0.9, 0.95, 0.98]


def draws(rho: float, seed: int) -> np.ndarray:
    C = np.full((M, M), rho) + (1 - rho) * np.eye(M)
    C /= np.trace(C)
    rng = np.random.default_rng(seed)
    out = np.empty(B)
    for b in range(B):
        Z = rng.multivariate_normal(np.zeros(M), C, size=N)
        out[b] = tda.landscape_norm(tda.diagrams(Z)[1], 1)
    return out


NUS = [3.0, 4.0, 6.0, 10.0, 30.0]
T_RHOS = [0.0, 0.5, 0.85]


def draws_t(rho: float, nu: float, seed: int) -> np.ndarray:
    """Student-t clouds (an elliptical family) with the same covariance as draws(rho)."""
    C = np.full((M, M), rho) + (1 - rho) * np.eye(M)
    C /= np.trace(C)
    rng = np.random.default_rng(seed)
    out = np.empty(B)
    for b in range(B):
        Z = rng.multivariate_normal(np.zeros(M), C, size=N)
        g = rng.chisquare(nu, size=N) / nu
        Z = Z / np.sqrt(g)[:, None] * np.sqrt((nu - 2) / nu)  # unit-covariance scaling
        out[b] = tda.landscape_norm(tda.diagrams(Z)[1], 1)
    return out


def main() -> None:
    jobs = [(r, nu) for r in T_RHOS for nu in NUS]
    tres = Parallel(n_jobs=-1)(delayed(draws_t)(r, nu, 500 + i) for i, (r, nu) in enumerate(jobs))
    res = Parallel(n_jobs=-1)(delayed(draws)(r, 100 + i) for i, r in enumerate(RHOS))
    phi = {str(r): {"mean": float(v.mean()), "q05": float(np.quantile(v, 0.05)), "q95": float(np.quantile(v, 0.95)),
                    "sd": float(v.std())} for r, v in zip(RHOS, res)}
    # scale invariance check (Proposition 2): same rho, total variance 9 -> mean multiplied by 9
    C = np.full((M, M), 0.5) + 0.5 * np.eye(M)
    rng = np.random.default_rng(7)
    a = np.mean([tda.landscape_norm(tda.diagrams(rng.multivariate_normal(np.zeros(M), C / np.trace(C), size=N))[1], 1)
                 for _ in range(300)])
    b = np.mean([tda.landscape_norm(tda.diagrams(rng.multivariate_normal(np.zeros(M), 9 * C / np.trace(C), size=N))[1], 1)
                 for _ in range(300)])
    d = pd.read_csv(ROOT / "data" / "markets_windows_w50.csv", index_col=0, parse_dates=True)
    ratio = d["raw_h1_L1"] / d["scale"] ** 2
    fit = np.polyfit(d["mean_corr"], np.log(ratio), 1)
    phi_t = {str(r): {str(nu): float(v.mean()) for (rr, nu), v in zip(jobs, tres) if rr == r} for r in T_RHOS}
    for r in T_RHOS:
        phi_t[str(r)]["gauss"] = phi[str(r)]["mean"]
    out = {"n": N, "m": M, "draws": B, "phi": phi, "phi_student_t": phi_t,
           "scale_check_ratio_tv9_over_tv1": float(b / a),
           "observed": {"median_ratio": float(ratio.median()),
                        "corr_log_ratio_mean_corr": float(np.corrcoef(np.log(ratio), d["mean_corr"])[0, 1]),
                        "loglinear_slope": float(fit[0])}}
    dump_json(RES / "gaussian_phi.json", out)
    print(out["scale_check_ratio_tv9_over_tv1"], out["observed"])

    figure(out, d)


def figure(out: dict | None = None, d: pd.DataFrame | None = None) -> None:
    """(a) the Gaussian factor with its 5-95% band of single draws; (b) the observed windows."""
    import json
    if out is None:
        out = json.loads((RES / "gaussian_phi.json").read_text())
    if d is None:
        d = pd.read_csv(ROOT / "data" / "markets_windows_w50.csv", index_col=0, parse_dates=True)
    phi = out["phi"]
    ratio = d["raw_h1_L1"] / d["scale"] ** 2
    fig, ax = plt.subplots(1, 2, figsize=(style.COL_W, 1.95))
    r = np.array(RHOS)
    mu = np.array([phi[str(x)]["mean"] for x in RHOS])
    lo = np.array([phi[str(x)]["q05"] for x in RHOS])
    hi = np.array([phi[str(x)]["q95"] for x in RHOS])
    ax[0].fill_between(r, lo, hi, color=style.GOLD, alpha=0.22, lw=0)
    ax[0].plot(r, mu, color=style.GOLD, lw=1.1)
    ax[0].set_xlabel(r"equicorrelation $\rho$")
    ax[0].set_ylabel(r"$\varphi_{50}(\rho)$")
    ax[0].set_ylim(0, None)
    ax[0].set_xticks([0, 0.5, 1])
    style.label(ax[0], "a", "Gaussian factor")
    ax[1].scatter(d["mean_corr"], ratio, s=0.8, color=style.BLUE, alpha=0.15, lw=0, rasterized=True)
    ax[1].plot(r, mu, color=style.GOLD, lw=1.1, label=r"$\varphi_{50}(\rho)$")
    ax[1].set_yscale("log")
    ax[1].set_xlabel("mean correlation")
    ax[1].set_ylabel(r"$\|\lambda\|_1/\mathrm{tr}\,\hat\Sigma$", labelpad=1)
    ax[1].set_xlim(-0.25, 1.0)
    floor = 1e-4
    ax[1].set_ylim(floor, 0.1)
    n_out = int((ratio < floor).sum())
    if n_out:
        ax[1].text(0.03, 0.03, f"{n_out} of {len(ratio):,} windows\nlie below the axis", transform=ax[1].transAxes,
                   ha="left", va="bottom", fontsize=6, color=style.GREY)
    ax[1].set_xticks([0, 0.5, 1])
    style.label(ax[1], "b", "observed windows")
    ax[1].legend(loc="upper right", handlelength=1.2, borderaxespad=0.2)
    fig.savefig(FIG / "markets_phi.pdf")
    plt.close(fig)


if __name__ == "__main__":
    import sys
    figure() if "--figure" in sys.argv else main()
