"""Study 5 for the website: fixtures that tie the browser's feature code to the paper's.

The playground on /laundering recomputes the Study 5 graph features in TypeScript
(src/lib/aml/flow.ts). This script runs the paper's own feature code (aml_features.window_features,
the function behind every number in Study 5) on small random payment graphs with planted rings,
round trips, parallel and opposite transfers, self-transfers and a hub, and writes the features
it returns to src/lib/aml/fixtures/flow.json. flow.spec.ts then requires the TypeScript code to
reproduce every one of them.

Usage: python3 aml_web.py
"""
from __future__ import annotations

from pathlib import Path

import numpy as np
import pandas as pd

import aml_features as af
from util import dump_json

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "src" / "lib" / "aml" / "fixtures" / "flow.json"


def random_graph(rng: np.random.Generator, n: int, m: int, rings=(), hub: bool = False,
                 round_trips: int = 0, self_loops: int = 0) -> pd.DataFrame:
    """A random payment window: m random transfers among n accounts, plus planted structure.
    All transfers fall in one 36-hour block, so every row is a target of the same window."""
    s = list(rng.integers(0, n, m))
    d = list(rng.integers(0, n, m))
    for L in rings:
        acc = rng.choice(n, size=L, replace=False)
        s += list(acc)
        d += list(np.roll(acc, -1))
    for _ in range(round_trips):
        a, b = rng.choice(n, size=2, replace=False)
        s += [a, b]
        d += [b, a]
    for _ in range(self_loops):
        a = int(rng.integers(0, n))
        s.append(a)
        d.append(a)
    if hub:  # one account with more than HUB_CAP distinct counterparties
        h = n
        others = rng.choice(n, size=af.HUB_CAP + 5, replace=False)
        for k, o in enumerate(others):
            s.append(h if k % 2 else o)
            d.append(o if k % 2 else h)
    k = len(s)
    t0 = pd.Timestamp("2025-01-01")
    t = t0 + pd.to_timedelta(np.sort(rng.uniform(0, 30 * 3600, k)), unit="s")
    val = np.round(np.exp(rng.normal(4, 1.2, k)), 2)
    order = rng.permutation(k)
    df = pd.DataFrame({"src": np.array(s)[order], "dst": np.array(d)[order], "val": val})
    df.insert(0, "t", t)
    return df


def main() -> None:
    rng = np.random.default_rng(5)
    cases = [
        dict(n=12, m=14, rings=(3,), round_trips=1, self_loops=1),
        dict(n=25, m=30, rings=(4, 6), round_trips=2),
        dict(n=40, m=50, rings=(5, 7, 12), round_trips=3, self_loops=2),
        dict(n=60, m=110, rings=(2, 3, 8), round_trips=4, hub=True),
        dict(n=80, m=200, rings=(6, 10), round_trips=6, self_loops=3),
        dict(n=30, m=90, rings=(), round_trips=8),
    ]
    out = []
    for c in cases:
        df = random_graph(rng, **c)
        W = af.window_features(df, "past", verbose=False)
        assert (af.blocks_of(df) == 0).all()
        out.append({
            "case": {k: (list(v) if isinstance(v, tuple) else v) for k, v in c.items()},
            "n": int(max(df.src.max(), df.dst.max()) + 1),
            "edges": df[["src", "dst", "val"]].values.tolist(),
            "cyc": W[["cyc2", "cyc3", "cyc4", "cyc5"]].sum(axis=1).astype(int).tolist(),
            "cyc_by_len": W[["cyc2", "cyc3", "cyc4", "cyc5"]].astype(int).values.tolist(),
            "scc_same": W.scc_same.astype(int).tolist(),
            "scc_size": W.scc_size.astype(int).tolist(),
            "ret": W.ret_dist.astype(int).tolist(),
            "hub": (W.src_hub.astype(int) | W.dst_hub.astype(int)).tolist(),
            "circ": W.hodge_edge_share.tolist(),
            "grad": W.hodge_grad_share.tolist(),
            "circ_cnt": W.hodge_cnt_edge_share.tolist(),
        })
        print(f"case {c}: {len(df)} transfers, {int((W[['cyc2','cyc3','cyc4','cyc5']].sum(axis=1) > 0).sum())} on "
              f"a short cycle, {int(W.scc_same.sum())} in one SCC, hubs {int(W.src_hub.sum() + W.dst_hub.sum())}")
    OUT.parent.mkdir(parents=True, exist_ok=True)
    dump_json(OUT, out, compact=True)
    print(f"wrote {OUT.relative_to(ROOT)} ({OUT.stat().st_size / 1024:.0f} KB)")


if __name__ == "__main__":
    main()
