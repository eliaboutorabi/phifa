"""Study 5, report: assemble results/aml.json and draw paper/figures/aml.pdf.

Reads data/cache/aml/<dataset>_models.json (aml_models.py) and results/aml_verify.json
(aml_verify.py). Usage: python3 aml_report.py [--figure]
"""
from __future__ import annotations

import json
from pathlib import Path

import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
from sklearn.metrics import average_precision_score

import style
from util import dump_json

ROOT = Path(__file__).resolve().parents[1]
RES, FIG = ROOT / "results", ROOT / "paper" / "figures"
DATASETS = {"transxion": "TransXion", "amlworld": "AMLworld HI-Small"}
KEYS = ["+FLOW", "+CYC", "+TOPO", "+CYC+TOPO"]
LABEL = {"+FLOW": "base (raw, degree, flow)", "+CYC": "base + exact cycles (C)",
         "+TOPO": "base + topology (T)", "+CYC+TOPO": "base + C + T"}


def assemble() -> dict:
    import aml_features as af  # heavy (numba, pyamg); only needed to rebuild results/aml.json
    out = {"protocol": {"block_hours": af.BLOCK_HOURS, "hub_cap": af.HUB_CAP, "max_cycle": af.MAX_CYCLE,
                        "max_return": af.MAX_RETURN, "windows": af.WINDOWS, "amlworld_end": str(af.END["amlworld"])},
           "datasets": {}}
    for ds in DATASETS:
        p = af.CACHE / f"{ds}_models.json"
        if p.exists():
            out["datasets"][ds] = json.loads(p.read_text())
            df = af.load(ds, truncate=False)
            dt = af.load(ds)
            out["datasets"][ds]["data"] = {
                "transactions_raw": int(len(df)), "laundering_raw": int(df.y.sum()),
                "transactions": int(len(dt)), "laundering": int(dt.y.sum()),
                "accounts": int(pd.concat([dt.src, dt.dst]).nunique()),
                "first": str(dt.t.min()), "last": str(dt.t.max()),
                "self_transfers": int((dt.src == dt.dst).sum())}
            # cyclic laundering of the test period by return distance (2 = the payee paid the payer back)
            F = pd.read_parquet(af.cache_name(ds, "past", "none"), columns=["y", "scc_same", "ret_dist", "scc_size"])
            T = F.iloc[int(0.8 * len(F)):]
            L = T[(T.y == 1) & (T.scc_same > 0)]
            out["datasets"][ds]["cyclic_return_distance"] = {
                "n": int(len(L)), "two": int((L.ret_dist == 2).sum()), "three_to_five": int(L.ret_dist.between(3, 5).sum()),
                "six_plus": int((L.ret_dist >= 6).sum()), "not_found": int((L.ret_dist <= 0).sum()),
                "scc_size_median_laundering": float(L.scc_size.median()),
                "scc_size_median_normal": float(T[(T.y == 0) & (T.scc_same > 0)].scc_size.median())}
            # where the cost on acyclic laundering comes from: AP of acyclic laundering against all
            # normal transfers and against normal transfers that are not on a directed cycle either
            pp = af.CACHE / f"{ds}_ens_preds.npz"
            if pp.exists():
                P = np.load(pp)
                yt, g = T.y.values, T.scc_same.values > 0
                out["datasets"][ds]["acyclic_mechanism"] = {
                    k: {"vs_all_normal": float(average_precision_score(yt[(yt == 0) | ~g], P[k][(yt == 0) | ~g])),
                        "vs_acyclic_normal": float(average_precision_score(yt[~g], P[k][~g])),
                        "median_score_normal_cyclic": float(np.median(P[k][(yt == 0) & g])),
                        "median_score_normal_acyclic": float(np.median(P[k][(yt == 0) & ~g]))}
                    for k in P.files}
    v = RES / "aml_verify.json"
    if v.exists():
        out["verify"] = json.loads(v.read_text())
    return out


def figure(R: dict | None = None) -> None:
    """Four panels at the paper's text width: (a) feature-set ladder, (b) the stress test on the same
    rows and scale, (c) gain over the base by kind of laundering, (d) the planted-ring control."""
    from matplotlib.lines import Line2D
    if R is None:
        R = json.loads((RES / "aml.json").read_text())
    style.setup()
    fig, ax = plt.subplots(2, 2, figsize=(style.TEXT_W, 4.25),
                           gridspec_kw={"height_ratios": [1, 1.08]})
    cols = {"transxion": style.BLUE, "amlworld": style.GOLD}
    off = {"transxion": 0.16, "amlworld": -0.16}
    n = len(KEYS)
    # (a) ensemble ladder and (b) stress test, on shared rows and a shared scale
    a, b = ax[0]
    for ds, name in DATASETS.items():
        E = R["datasets"].get(ds, {}).get("ens", {})
        L = E.get("ladder")
        if not L:
            continue
        for i, s in enumerate(KEYS):
            yv = n - 1 - i + off[ds]
            a.plot(L[s]["ap_ci"], [yv, yv], color=cols[ds], lw=1.0, solid_capstyle="butt")
            a.plot(L[s]["ap"], yv, "o", ms=3.4, color=cols[ds], mec="white", mew=0.3)
            if "stress" in E:
                x0, x1 = L[s]["ap"], E["stress"][s]["ap"]
                b.annotate("", xy=(x1, yv), xytext=(x0, yv),
                           arrowprops=dict(arrowstyle="-|>,head_length=0.35,head_width=0.16", color=cols[ds],
                                           lw=0.8, shrinkA=2.2, shrinkB=0.5))
                b.plot(x0, yv, "o", ms=3.4, color=cols[ds], mec="white", mew=0.3)
        a.text(L["+FLOW"]["ap"], n - 1 + 0.42, name, color=cols[ds], ha="center", va="bottom", fontsize=7)
    for p in (a, b):
        p.set_yticks(range(n))
        p.set_ylim(-0.5, n - 0.05)
        p.set_xlim(0.26, 0.68)
        p.grid(axis="x")
        p.set_xlabel("test average precision")
    a.set_yticklabels([LABEL[s] for s in KEYS[::-1]])
    b.set_yticklabels([])
    b.tick_params(axis="y", length=0)
    style.label(a, "a", "feature sets, with 95% cluster-bootstrap intervals")
    style.label(b, "b", "stress test: pass-through accounts")
    b.legend(handles=[Line2D([], [], ls="", marker="o", ms=3.4, color=style.GREY, label="clean test period"),
                      Line2D([], [], color=style.GREY, lw=0.8, marker=">", ms=3, label="with pass-through accounts")],
             loc="upper center", ncol=2, fontsize=6.5, borderaxespad=0.15)
    # (c) gain over the base, by stratum
    c = ax[1, 0]
    rows = [(ds, st) for ds in DATASETS for st in ("cyclic", "acyclic")]
    marks = (("+CYC", "o", "exact cycles"), ("+TOPO", "s", "topology"), ("+CYC+TOPO", "^", "cycles + topology"))
    for k, (ds, st) in enumerate(rows):
        E = R["datasets"].get(ds, {}).get("ens", {}).get("strata", {}).get(st)
        if not E:
            continue
        for j, (s, mk, _) in enumerate(marks):
            d = E["pairs"][f"+FLOW -> {s}"]
            yv = len(rows) - 1 - k + (1 - j) * 0.22
            c.plot(d["d_ap_ci"], [yv, yv], color=cols[ds], lw=0.9, solid_capstyle="butt")
            c.plot(d["d_ap"], yv, mk, ms=3.4, color=cols[ds], mew=0.7,
                   mfc=cols[ds] if st == "cyclic" else "white")
    c.axvline(0, color=style.INK, lw=0.5)
    c.set_yticks(range(len(rows)))
    c.set_yticklabels([f"{DATASETS[ds].split()[0]}: {'on a directed cycle' if st == 'cyclic' else 'not on a cycle'}"
                       for ds, st in rows[::-1]])
    c.set_ylim(-0.5, len(rows) - 0.5)
    c.set_xlabel("gain in average precision over the base")
    c.grid(axis="x")
    style.label(c, "c", "gain by kind of laundering")
    c.legend(handles=[Line2D([], [], ls="", marker=mk, ms=3.4, color=style.INK, label=lab) for _, mk, lab in marks],
             loc="upper right", fontsize=6.5, title="added to the base", title_fontsize=6.5)
    # (d) planted rings
    d_ = ax[1, 1]
    P = R.get("verify", {}).get("planted_rings")
    if P:
        Ls = [int(x) for x in P["lengths"]]
        D = P["detect"]
        spec = (("scc_same", "strongly connected component", style.TEAL, "s", 5.0, "none", "-"),
                ("exact_cycle_le5", "exact cycle, length ≤ 5", style.GOLD, "o", 3.0, None, "-"),
                ("temporal_cycle_le5", "exact cycle in time order", style.ROSE, "x", 3.6, None, "--"),
                ("hodge_grad_share_below_q05", "Hodge gradient share below\nthe 5th pct. of normal edges", style.VIOLET, "^",
                 3.4, None, "-"))
        for key, lab, col, mk, ms, mfc, ls in spec:
            kw = {"mfc": mfc} if mfc else {}
            d_.plot(Ls, [D[str(L)][key] for L in Ls], marker=mk, ms=ms, color=col, ls=ls, lw=0.9,
                    label=lab, mew=0.8, **kw)
        d_.set_xlabel("length of the planted ring")
        d_.set_ylabel("share of ring edges flagged")
        d_.set_ylim(-0.04, 1.06)
        d_.set_xticks(Ls)
        d_.set_xlim(1.5, 12.5)
        d_.legend(loc="center right", bbox_to_anchor=(1.0, 0.70), fontsize=6.5)
    style.label(d_, "d", "positive control: planted rings in TransXion")
    fig.savefig(FIG / "aml.pdf")
    fig.savefig(FIG / "aml.png", dpi=200)
    plt.close(fig)


if __name__ == "__main__":
    import sys
    if "--figure" in sys.argv:          # redraw from results/aml.json, without the feature cache
        figure()
        raise SystemExit
    R = assemble()
    dump_json(RES / "aml.json", R)
    figure(R)
    print("wrote results/aml.json and paper/figures/aml.pdf")
