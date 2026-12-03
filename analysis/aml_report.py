"""Study 5, report: assemble results/aml.json and draw paper/figures/aml.pdf.

Reads data/cache/aml/<dataset>_models.json (aml_models.py) and results/aml_verify.json
(aml_verify.py). Usage: python3 aml_report.py
"""
from __future__ import annotations

import json
from pathlib import Path

import matplotlib.pyplot as plt
import numpy as np

import aml_features as af
import style
from util import dump_json

ROOT = Path(__file__).resolve().parents[1]
RES, FIG = ROOT / "results", ROOT / "paper" / "figures"
DATASETS = {"transxion": "TransXion", "amlworld": "AMLworld HI-Small"}
SETS = ["+DEG", "+FLOW", "+CYC", "+TOPO", "+CYC+TOPO"]
LABEL = {"+DEG": "raw + degree", "+FLOW": "+ flow balance", "+CYC": "+ exact cycles (C)",
         "+TOPO": "+ topology (T)", "+CYC+TOPO": "+ C + T"}


def assemble() -> dict:
    out = {"protocol": {"block_hours": af.BLOCK_HOURS, "hub_cap": af.HUB_CAP, "max_cycle": af.MAX_CYCLE,
                        "max_return": af.MAX_RETURN, "windows": af.WINDOWS, "amlworld_end": str(af.END["amlworld"])},
           "datasets": {}}
    for ds in DATASETS:
        p = af.CACHE / f"{ds}_models.json"
        if p.exists():
            out["datasets"][ds] = json.loads(p.read_text())
    v = RES / "aml_verify.json"
    if v.exists():
        out["verify"] = json.loads(v.read_text())
    return out


def figure(R: dict) -> None:
    style.setup()
    fig, ax = plt.subplots(1, 3, figsize=(7.2, 2.5), gridspec_kw={"width_ratios": [1.25, 1, 1]})
    # (a) ladder
    a = ax[0]
    cols = {"transxion": style.BLUE, "amlworld": style.GOLD}
    for j, (ds, name) in enumerate(DATASETS.items()):
        L = R["datasets"].get(ds, {}).get("ladder")
        if not L:
            continue
        for i, s in enumerate(SETS):
            yv = len(SETS) - 1 - i + (0.15 if j == 0 else -0.15)
            e = L[s]
            a.plot(e["ap_ci"], [yv, yv], color=cols[ds], lw=1.0)
            a.plot(e["ap"], yv, "o", ms=3.2, color=cols[ds], label=name if i == 0 else None)
    a.set_yticks(range(len(SETS)))
    a.set_yticklabels([LABEL[s] for s in SETS[::-1]])
    a.set_xlabel("test average precision")
    a.set_title("(a) feature ladder", loc="left")
    a.legend(loc="lower right", handlelength=0.8)
    a.grid(axis="x")
    # (b) planted rings
    b = ax[1]
    P = R.get("verify", {}).get("planted_rings")
    if P:
        Ls = [int(x) for x in P["lengths"]]
        D = P["detect"]
        for key, lab, c, mk in (("exact_cycle_le5", "exact cycles, length <= 5", style.GOLD, "o"),
                                ("temporal_cycle_le5", "temporal cycles, length <= 5", style.GREY, "x"),
                                ("scc_same", "strongly connected (any length)", style.TEAL, "s"),
                                ("hodge_grad_share_below_q05", "Hodge: gradient share < normal 5%", style.VIOLET, "^")):
            b.plot(Ls, [D[str(L)][key] for L in Ls], marker=mk, ms=3, color=c, label=lab)
        b.set_xlabel("length of planted ring")
        b.set_ylabel("share of ring edges detected")
        b.set_ylim(-0.03, 1.05)
        b.set_xticks(Ls)
        b.legend(fontsize=6.2, loc="center right")
    b.set_title("(b) planted rings (TransXion)", loc="left")
    # (c) stress
    c = ax[2]
    for ds, name in DATASETS.items():
        S = R["datasets"].get(ds, {}).get("stress")
        L = R["datasets"].get(ds, {}).get("ladder")
        if not S or not L:
            continue
        for s, ls in (("+FLOW", ":"), ("+CYC", "--"), ("+TOPO", "-")):
            c.plot([0, 1], [L[s]["ap"], S[s]["ap"]], ls=ls, marker="o", ms=3, color=cols[ds],
                   label=f"{name}: {LABEL[s].strip('+ ')}")
    c.set_xticks([0, 1])
    c.set_xticklabels(["clean test", "mule on every\nlaundering edge"])
    c.set_xlim(-0.2, 1.2)
    c.set_ylabel("test average precision")
    c.legend(fontsize=5.8, loc="upper right")
    c.set_title("(c) stress test", loc="left")
    fig.tight_layout()
    fig.savefig(FIG / "aml.pdf")
    fig.savefig(FIG / "aml.png", dpi=200)


if __name__ == "__main__":
    R = assemble()
    dump_json(RES / "aml.json", R)
    figure(R)
    print("wrote results/aml.json and paper/figures/aml.pdf")
