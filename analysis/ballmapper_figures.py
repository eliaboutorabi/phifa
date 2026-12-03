"""Paper figure of the Ball Mapper atlas of Study 2, drawn from the same JSON the website uses
(static/data/fraud_ballmapper.json), and the profile of its high-rate balls.
Writes paper/figures/fraud_ballmapper.pdf and results/fraud_bm_profile.json."""
from __future__ import annotations

import json
from pathlib import Path

import matplotlib.pyplot as plt
import networkx as nx
import numpy as np

import style

ROOT = Path(__file__).resolve().parents[1]
FIG, WEB = ROOT / "paper" / "figures", ROOT / "static" / "data"
style.setup()

LABELS = {"ch_rsst": "accruals", "dch_rec": "Δ receivables", "dch_inv": "Δ inventory", "soft_assets": "soft assets",
          "ch_cs": "Δ cash sales", "ch_roa": "Δ ROA", "log_at": "size"}


def draw(nodes, links, dims, vmax, label, out, title, panels=("ch_rsst", "soft_assets", "log_at")):
    from matplotlib.collections import LineCollection
    from matplotlib.ticker import PercentFormatter
    G = nx.Graph()
    for n in nodes:
        G.add_node(n["id"])
    for l in links:
        G.add_edge(l["source"], l["target"], weight=np.log1p(l["w"]))
    pos = nx.spring_layout(G, seed=3, iterations=300, k=1.6 / np.sqrt(len(nodes)), weight="weight")
    xy = np.array([pos[n["id"]] for n in nodes])
    size = np.array([n["size"] for n in nodes], float)
    rate = np.array([n["rate"] for n in nodes])
    s = 3 + 60 * np.sqrt(size / size.max())
    segs = [(pos[l["source"]], pos[l["target"]]) for l in links]
    k = 1 + len(panels)
    fig, ax = plt.subplots(1, k, figsize=(style.TEXT_W, 2.05),
                           gridspec_kw={"width_ratios": [1.3] + [1] * len(panels)})
    pad = 0.06 * (xy.max(0) - xy.min(0))
    for a in ax:
        a.add_collection(LineCollection(segs, colors=style.LIGHT, linewidths=0.15, alpha=0.7, zorder=1,
                                        rasterized=True))
        a.set_xlim(xy[:, 0].min() - pad[0], xy[:, 0].max() + pad[0])
        a.set_ylim(xy[:, 1].min() - pad[1], xy[:, 1].max() + pad[1])
        a.set_xticks([])
        a.set_yticks([])
        a.set_aspect("equal")
        for sp in a.spines.values():
            sp.set_visible(False)
    o = np.argsort(rate)
    sc = ax[0].scatter(xy[o, 0], xy[o, 1], s=s[o], c=rate[o] * 100, cmap="magma_r", vmin=0, vmax=vmax * 100,
                       edgecolor=style.INK, linewidth=0.15, zorder=2)
    cb = fig.colorbar(sc, ax=ax[0], shrink=0.8, pad=0.01, aspect=18, extend="max")
    cb.set_label(label, fontsize=7)
    cb.ax.yaxis.set_major_formatter(PercentFormatter(decimals=1))
    cb.ax.tick_params(labelsize=6.5, width=0.4, length=2)
    cb.outline.set_linewidth(0.4)
    style.label(ax[0], "a", title)
    for m, (a, d) in enumerate(zip(ax[1:], panels)):
        j = dims.index(d)
        c = np.array([n["centre"][j] for n in nodes]) * 100
        sc2 = a.scatter(xy[:, 0], xy[:, 1], s=s * 0.55, c=c, cmap="viridis", vmin=0, vmax=100, linewidth=0, zorder=2)
        style.label(a, "bcd"[m], LABELS.get(d, d))
    cb2 = fig.colorbar(sc2, ax=list(ax[1:]), shrink=0.8, pad=0.01, aspect=18)
    cb2.set_label("percentile of the ball's centre", fontsize=7)
    cb2.ax.tick_params(labelsize=6.5, width=0.4, length=2)
    cb2.outline.set_linewidth(0.4)
    fig.savefig(out)
    plt.close(fig)


def profile(F: dict) -> dict:
    """Mean centre percentiles of the top-decile-rate balls vs the lower half (size-weighted)."""
    C = np.array([n["centre"] for n in F["nodes"]])
    r = np.array([n["rate"] for n in F["nodes"]])
    s = np.array([n["size"] for n in F["nodes"]], float)
    top, low = r >= np.quantile(r, 0.9), r <= np.quantile(r, 0.5)
    return {"dims": F["dims"], "rate_min": float(r.min()), "rate_max": float(r.max()),
            "top_decile_profile": np.average(C[top], axis=0, weights=s[top]).round(3).tolist(),
            "lower_half_profile": np.average(C[low], axis=0, weights=s[low]).round(3).tolist(),
            "corr_rate_centre": [round(float(np.corrcoef(C[:, j], r)[0, 1]), 3) for j in range(C.shape[1])]}


def main() -> None:
    F = json.loads((WEB / "fraud_ballmapper.json").read_text())
    (ROOT / "results" / "fraud_bm_profile.json").write_text(json.dumps(profile(F), indent=1))
    draw(F["nodes"], F["links"], F["dims"], 0.025, "share of firm-years in an AAER", FIG / "fraud_ballmapper.pdf",
         f"AAER rate, $\\varepsilon={F['eps']}$")


if __name__ == "__main__":
    main()
