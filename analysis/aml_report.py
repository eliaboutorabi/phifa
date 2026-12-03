"""Study 5, report: assemble results/aml.json and draw paper/figures/aml.pdf.

Reads data/cache/aml/<dataset>_models.json (aml_models.py) and results/aml_verify.json
(aml_verify.py). Usage: python3 aml_report.py
"""
from __future__ import annotations

import json
from pathlib import Path

import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
from sklearn.metrics import average_precision_score

import aml_features as af
import style
from util import dump_json

ROOT = Path(__file__).resolve().parents[1]
RES, FIG = ROOT / "results", ROOT / "paper" / "figures"
DATASETS = {"transxion": "TransXion", "amlworld": "AMLworld HI-Small"}
KEYS = ["+FLOW", "+CYC", "+TOPO", "+CYC+TOPO"]
LABEL = {"+FLOW": "base (raw, degree, flow)", "+CYC": "base + exact cycles (C)",
         "+TOPO": "base + topology (T)", "+CYC+TOPO": "base + C + T"}


def assemble() -> dict:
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


def figure(R: dict) -> None:
    style.setup()
    fig, ax = plt.subplots(2, 2, figsize=(7.2, 5.2))
    cols = {"transxion": style.BLUE, "amlworld": style.GOLD}
    off = {"transxion": 0.15, "amlworld": -0.15}
    # (a) ensemble ladder
    a = ax[0, 0]
    for ds, name in DATASETS.items():
        L = R["datasets"].get(ds, {}).get("ens", {}).get("ladder")
        if not L:
            continue
        for i, s in enumerate(KEYS):
            yv = len(KEYS) - 1 - i + off[ds]
            a.plot(L[s]["ap_ci"], [yv, yv], color=cols[ds], lw=1.0)
            a.plot(L[s]["ap"], yv, "o", ms=3.2, color=cols[ds], label=name if i == 0 else None)
    a.set_yticks(range(len(KEYS)))
    a.set_yticklabels([LABEL[s] for s in KEYS[::-1]])
    a.set_ylim(-1.0, len(KEYS) - 0.5)
    a.set_xlabel("test average precision (95% cluster-bootstrap interval)")
    a.set_title("(a) feature sets, bagged ensembles", loc="left")
    a.legend(loc="lower center", ncol=2, handlelength=0.8, fontsize=6.5)
    a.grid(axis="x")
    # (b) gain over the base, by stratum
    b = ax[0, 1]
    rows = [(ds, st) for ds in DATASETS for st in ("cyclic", "acyclic")]
    for k, (ds, st) in enumerate(rows):
        E = R["datasets"].get(ds, {}).get("ens", {}).get("strata", {}).get(st)
        if not E:
            continue
        for j, (s, mk) in enumerate((("+CYC", "o"), ("+TOPO", "s"), ("+CYC+TOPO", "^"))):
            d = E["pairs"][f"+FLOW -> {s}"]
            yv = len(rows) - 1 - k + (1 - j) * 0.2
            b.plot(d["d_ap_ci"], [yv, yv], color=cols[ds], lw=1.0)
            b.plot(d["d_ap"], yv, mk, ms=3.4, color=cols[ds], mfc="white" if st == "acyclic" else cols[ds],
                   label=LABEL[s] if k == 0 else None)
    b.axvline(0, color=style.GREY, lw=0.6)
    b.set_yticks(range(len(rows)))
    b.set_yticklabels([f"{DATASETS[ds]}\n{'on a directed cycle' if st == 'cyclic' else 'not on a cycle'}"
                       for ds, st in rows[::-1]], fontsize=6.5)
    b.set_xlabel("gain in AP over raw + degree + flow")
    b.set_title("(b) gain by kind of laundering", loc="left")
    leg = b.legend(loc="lower right", fontsize=6.2, handlelength=0.8)
    for h in leg.legend_handles:
        h.set_color(style.INK)
    # (c) planted rings
    c = ax[1, 0]
    P = R.get("verify", {}).get("planted_rings")
    if P:
        Ls = [int(x) for x in P["lengths"]]
        D = P["detect"]
        for key, lab, col, mk in (("exact_cycle_le5", "exact cycles, length <= 5", style.GOLD, "o"),
                                  ("temporal_cycle_le5", "temporal cycles, length <= 5", style.GREY, "x"),
                                  ("scc_same", "same strongly connected component", style.TEAL, "s"),
                                  ("hodge_grad_share_below_q05", "Hodge: gradient share < normal 5%", style.VIOLET, "^")):
            c.plot(Ls, [D[str(L)][key] for L in Ls], marker=mk, ms=3, color=col, label=lab)
        c.set_xlabel("length of planted ring")
        c.set_ylabel("share of ring edges detected")
        c.set_ylim(-0.03, 1.05)
        c.set_xticks(Ls)
        c.legend(fontsize=6.2, loc="center right", bbox_to_anchor=(1.0, 0.72))
    c.set_title("(c) positive control: planted rings (TransXion)", loc="left")
    # (d) stress
    d_ = ax[1, 1]
    for ds, name in DATASETS.items():
        E = R["datasets"].get(ds, {}).get("ens", {})
        if "stress" not in E:
            continue
        for s, ls in (("+FLOW", ":"), ("+CYC", "--"), ("+TOPO", "-")):
            d_.plot([0, 1], [E["ladder"][s]["ap"], E["stress"][s]["ap"]], ls=ls, marker="o", ms=3, color=cols[ds])
    from matplotlib.lines import Line2D
    hs = [Line2D([], [], color=cols[ds], lw=1.2, label=nm) for ds, nm in DATASETS.items()]
    hs += [Line2D([], [], color=style.GREY, ls=ls, lw=1.0, label=LABEL[s])
           for s, ls in (("+FLOW", ":"), ("+CYC", "--"), ("+TOPO", "-"))]
    lo, hi = d_.get_ylim()
    d_.set_ylim(lo, hi + 0.45 * (hi - lo))
    d_.legend(handles=hs, fontsize=5.8, loc="upper center", ncol=2, handlelength=1.8)
    d_.set_xticks([0, 1])
    d_.set_xticklabels(["clean test period", "mule inserted on every\nlaundering transaction"])
    d_.set_xlim(-0.2, 1.2)
    d_.set_ylabel("test average precision")
    d_.set_title("(d) stress test", loc="left")
    fig.tight_layout()
    fig.savefig(FIG / "aml.pdf")
    fig.savefig(FIG / "aml.png", dpi=200)


if __name__ == "__main__":
    R = assemble()
    dump_json(RES / "aml.json", R)
    figure(R)
    print("wrote results/aml.json and paper/figures/aml.pdf")
