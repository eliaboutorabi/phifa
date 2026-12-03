"""Reference persistence diagrams from ripser.py, used by the TypeScript engine's unit tests."""
import json
from pathlib import Path

import numpy as np
from ripser import ripser

out = []
rng = np.random.default_rng(7)
for k, (n, d) in enumerate([(12, 2), (30, 2), (40, 3), (50, 4), (60, 5)]):
    if k == 1:
        t = rng.uniform(0, 2 * np.pi, n)
        X = np.c_[np.cos(t), np.sin(t)] + 0.08 * rng.standard_normal((n, 2))
    else:
        X = rng.standard_normal((n, d))
    dg = ripser(X, maxdim=1)["dgms"]
    out.append({"points": np.round(X, 6).tolist(),
                "h0": [[float(b), float(e)] for b, e in dg[0] if np.isfinite(e)],
                "h1": [[float(b), float(e)] for b, e in dg[1] if np.isfinite(e)]})
p = Path(__file__).resolve().parents[1] / "src" / "lib" / "tda" / "fixtures" / "ripser.json"
p.write_text(json.dumps(out))
print("wrote", p)
