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
    G = nx.Graph()
    for n in nodes:
        G.add_node(n["id"])
    for l in links:
        G.add_edge(l["source"], l["target"], weight=np.log1p(l["w"]))
    pos = nx.spring_layout(G, seed=3, iterations=300, k=1.6 / np.sqrt(len(nodes)), weight="weight")
    xy = np.array([pos[n["id"]] for n in nodes])
    size = np.array([n["size"] for n in nodes], float)
    rate = np.array([n["rate"] for n in nodes])
    s = 4 + 90 * np.sqrt(size / size.max())
    k = 1 + len(panels)
    fig, ax = plt.subplots(1, k, figsize=(7.0, 2.55), gridspec_kw={"width_ratios": [1.6] + [1] * len(panels)})
    for a in ax:
        for l in links:
            p, q = pos[l["source"]], pos[l["target"]]
            a.plot([p[0], q[0]], [p[1], q[1]], color=style.LIGHT, lw=0.15, zorder=1, alpha=0.6)
        a.set_xticks([])
        a.set_yticks([])
        a.set_aspect("equal")
        for sp in a.spines.values():
            sp.set_visible(False)
    o = np.argsort(rate)
    sc = ax[0].scatter(xy[o, 0], xy[o, 1], s=s[o], c=rate[o], cmap="magma_r", vmin=0, vmax=vmax,
                       edgecolor=style.INK, linewidth=0.2, zorder=2)
    cb = fig.colorbar(sc, ax=ax[0], shrink=0.75, pad=0.02)
    cb.set_label(label, fontsize=7)
    cb.ax.tick_params(labelsize=6)
    ax[0].set_title(title, fontsize=8)
    for a, d in zip(ax[1:], panels):
        j = dims.index(d)
        c = np.array([n["centre"][j] for n in nodes])
        a.scatter(xy[:, 0], xy[:, 1], s=s * 0.5, c=c, cmap="viridis", vmin=0, vmax=1, linewidth=0, zorder=2)
        a.set_title(f"centre percentile: {LABELS.get(d, d)}", fontsize=7)
    fig.tight_layout()
    fig.savefig(out, dpi=300)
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
    draw(F["nodes"], F["links"], F["dims"], 0.025, "AAER rate in ball", FIG / "fraud_ballmapper.pdf",
         f"AAER rate, $\\varepsilon={F['eps']}$")


if __name__ == "__main__":
    main()
