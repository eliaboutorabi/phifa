"""Data for clip 6, "Laundering rings" (Study 5): from results/aml.json, never typed.

    cd video && python3 scripts/prepare-laundering.py

Writes src/data/laundering.json: the two benchmarks, the planted-ring control, the single-model
ladder, the bagged-ensemble differences (all laundering, laundering on a directed cycle and the
rest, round trips, the rewired null and the pass-through stress test), and the return distances of
cyclic laundering. Every claim the narration makes about these numbers is asserted here, so a change
in results/ that breaks the script stops this script instead of the video.
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
R = json.loads((ROOT.parent / "results" / "aml.json").read_text())

# Chen et al. (2026), their best graph neural network under the same temporal split (Multi-PNA):
# the paper quotes it in sec_aml.tex, from the verified reference.
MULTI_PNA_AP = 0.351


def ci(e: dict, k: str = "d_ap") -> dict:
    return {"d": e[k], "lo": e[k + "_ci"][0], "hi": e[k + "_ci"][1]}


def dataset(key: str) -> dict:
    Dd = R["datasets"][key]
    E = Dd["ens"]
    pairs = {nm: ci(E["pairs"][f"+FLOW -> {k}"]) for k, nm in (("+CYC", "cyc"), ("+TOPO", "topo"), ("+CYC+TOPO", "both"))}
    for nm, k in (("cyc", "+CYC"), ("topo", "+TOPO"), ("both", "+CYC+TOPO")):
        pairs[nm]["reps"] = E["pairs"][f"+FLOW -> {k}"]["rep_d_ap"]
    strata = {
        st: {
            "n": E["strata"][st]["n_pos"],
            "base": E["strata"][st]["+FLOW"]["ap"],
            "cyc": ci(E["strata"][st]["pairs"]["+FLOW -> +CYC"]),
            "topo": ci(E["strata"][st]["pairs"]["+FLOW -> +TOPO"]),
        }
        for st in ("cyclic", "acyclic")
    }
    cov = Dd["coverage"]["endpoints in one SCC"]
    ret = Dd["cyclic_return_distance"]
    return {
        "n": Dd["data"]["transactions"],
        "pos": Dd["data"]["laundering"],
        "acc": Dd["data"]["accounts"],
        "testPos": Dd["test_pos"],
        "nTest": Dd["n_test"],
        "schemes": Dd["test_schemes"],
        "first": Dd["data"]["first"],
        "last": Dd["data"]["last"],
        "single": {"raw": Dd["ladder"]["RAW"]["ap"], "deg": Dd["ladder"]["+DEG"]["ap"], "rawTopo": Dd["ladder"]["RAW+TOPO"]["ap"]},
        "singleCyc": {"A": ci(Dd["pairs"]["+FLOW -> +CYC"]), "B": ci(Dd["hp_B_pairs"]["+FLOW -> +CYC"])},
        "base": {"ap": E["ladder"]["+FLOW"]["ap"], "lo": E["ladder"]["+FLOW"]["ap_ci"][0], "hi": E["ladder"]["+FLOW"]["ap_ci"][1]},
        "reps": E["reps"],
        "seeds": E["seeds"],
        "pairs": pairs,
        "strata": strata,
        "share": {"laundering": cov["laundering"], "normal": cov["normal"]},
        "returns": {"n": ret["n"], "two": ret["two"], "threeToFive": ret["three_to_five"], "sixPlus": ret["six_plus"]},
        "pair": {
            "cycFlowPair": ci(E["pair_strata"]["cyclic"]["pairs"]["+FLOW -> +PAIR"]),
            "cycPairTopo": ci(E["pair_strata"]["cyclic"]["pairs"]["+PAIR -> +TOPO"]),
            "cycPairBoth": ci(E["pair_strata"]["cyclic"]["pairs"]["+PAIR -> +CYC+TOPO"]),
            "pairTopo": ci(E["pair_pairs"]["+PAIR -> +TOPO"]),
            "pairBoth": ci(E["pair_pairs"]["+PAIR -> +CYC+TOPO"]),
        },
        "null": {nm: ci(E["null_pairs"][f"+FLOW -> {k}"]) for k, nm in (("+CYC", "cyc"), ("+TOPO", "topo"), ("+CYC+TOPO", "both"))},
        "stress": {nm: ci(E["stress_pairs"][f"+FLOW -> {k}"]) for k, nm in (("+CYC", "cyc"), ("+TOPO", "topo"))},
        "stressAP": {nm: E["stress"][k]["ap"] for k, nm in (("+FLOW", "base"), ("+CYC", "cyc"), ("+TOPO", "topo"))},
        "cleanAP": {nm: E["ladder"][k]["ap"] for k, nm in (("+FLOW", "base"), ("+CYC", "cyc"), ("+TOPO", "topo"))},
        "stressScc": E["stress_coverage"]["endpoints in one SCC"],
    }


tx, aml = dataset("transxion"), dataset("amlworld")
P = R["verify"]["planted_rings"]
L = P["lengths"]
det = [P["detect"][str(k)] for k in L]
control = {
    "lengths": L,
    "rings": P["n_rings"],
    "exact": [d["exact_cycle_le5"] for d in det],
    "scc": [d["scc_same"] for d in det],
    "hodge": [d["hodge_grad_share_below_q05"] for d in det],
    "auc": [d["hodge_grad_share_auc"] for d in det],
    "normal": {"exact": P["normal_rates"]["exact_cycle_le5"], "scc": P["normal_rates"]["scc_same"], "hodge": 0.05},
    "normalEdges": P["normal_edges"],
}

# --- the narration's claims ---------------------------------------------------------------------
assert 2.5e6 < tx["n"] < 3.5e6 and 4.5e6 < aml["n"] < 5.5e6, "three million and five million transfers"
for k, e, s in zip(L, control["exact"], control["scc"]):
    assert (e > 0.99) if k <= 5 else (e < 0.01), "exact counts: every ring up to five steps, none beyond"
    assert s == 1.0, "components find every ring"
assert 0.04 < control["normal"]["scc"] < 0.06, "components flag one ordinary transfer in twenty"
assert min(control["auc"]) > 0.85, "the Hodge decomposition tells ring payments from ordinary ones at any length"
assert tx["single"]["deg"] >= MULTI_PNA_AP, "the transfer and its accounts' counts match the best published GNN"
for d in (tx, aml):
    assert 0.005 < d["pairs"]["topo"]["d"] < 0.05, "topology adds a few points"
assert tx["pairs"]["topo"]["lo"] < 0 < tx["pairs"]["topo"]["hi"], "the interval includes zero on TransXion"
assert aml["pairs"]["topo"]["lo"] > 0, "and excludes it on AMLworld"
assert 0.28 < tx["share"]["laundering"] < 0.38, "a third of TransXion's laundering goes round"
assert 0.07 < aml["share"]["laundering"] < 0.095, "one transfer in twelve of AMLworld's"
assert 0.08 < tx["strata"]["cyclic"]["topo"]["d"] < 0.13, "rises by a tenth on TransXion"
assert 0.17 < aml["strata"]["cyclic"]["topo"]["d"] < 0.25, "and by a fifth on AMLworld"
assert tx["strata"]["acyclic"]["topo"]["hi"] < 0, "on TransXion the rest pays for it"
assert tx["pair"]["cycFlowPair"]["d"] > 0.5 * tx["strata"]["cyclic"]["topo"]["d"], "on TransXion round trips are most of it"
assert aml["pair"]["pairTopo"]["lo"] > 0, "on AMLworld the length-free features add beyond round trips"
for d in (tx, aml):
    assert d["null"]["both"]["lo"] < 0 < d["null"]["both"]["hi"] or abs(d["null"]["both"]["d"]) < 0.001, "rewired: the gain disappears"
    assert d["stress"]["cyc"]["hi"] < 0, "exact cycle counts turn into a loss on both benchmarks"
assert aml["stress"]["topo"]["lo"] > 0 and tx["stress"]["topo"]["d"] < 0, "length-free keeps its gain on AMLworld, not TransXion"
a, b = aml["singleCyc"]["A"], aml["singleCyc"]["B"]
assert a["hi"] < 0 < b["lo"], "single models: the sign of the cycle gain changes with the settings"

out = {"tx": tx, "aml": aml, "control": control, "multiPnaAP": MULTI_PNA_AP, "protocol": {"blockHours": R["protocol"]["block_hours"], "hubCap": R["protocol"]["hub_cap"]}}
p = ROOT / "src" / "data" / "laundering.json"
p.write_text(json.dumps(out, separators=(",", ":")))
print(f"wrote {p.relative_to(ROOT)} ({p.stat().st_size / 1024:.1f} kB)")
