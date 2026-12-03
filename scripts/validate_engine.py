"""Compare the TypeScript Rips engine with ripser.py on random clouds.

Writes the clouds and ripser's finite pairs to a temporary JSON, runs
scripts/validate_engine.ts on them with tsx, and prints the largest absolute
difference between matched birth/death values. Result goes to results/engine_validation.json.
"""
import json
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
from ripser import ripser

ROOT = Path(__file__).resolve().parents[1]
rng = np.random.default_rng(2026)
cases = []
for k in range(200):
    n = int(rng.integers(10, 90))
    d = int(rng.integers(2, 7))
    kind = k % 4
    if kind == 0:
        X = rng.standard_normal((n, d))
    elif kind == 1:  # noisy circle embedded in d dims
        t = rng.uniform(0, 2 * np.pi, n)
        X = np.zeros((n, d))
        X[:, 0], X[:, 1] = np.cos(t), np.sin(t)
        X += 0.1 * rng.standard_normal((n, d))
    elif kind == 2:  # heavy tails
        X = rng.standard_t(3, size=(n, d))
    else:  # correlated Gaussian
        A = rng.standard_normal((d, d))
        X = rng.standard_normal((n, d)) @ A
    dg = ripser(X, maxdim=1)["dgms"]
    cases.append({"points": X.tolist(),
                  "h0": sorted(float(e) for b, e in dg[0] if np.isfinite(e)),
                  "h1": sorted([[float(b), float(e)] for b, e in dg[1] if np.isfinite(e) and e > b])})
with tempfile.TemporaryDirectory() as tmp:
    p = Path(tmp) / "cases.json"
    p.write_text(json.dumps(cases))
    out = subprocess.run(["npx", "tsx", str(ROOT / "scripts" / "validate_engine.ts"), str(p)],
                         cwd=ROOT, capture_output=True, text=True)
    if out.returncode:
        print(out.stderr)
        sys.exit(1)
res = json.loads(out.stdout.strip().splitlines()[-1])
res["n_clouds"] = len(cases)
res["sizes"] = "n in [10, 89], d in [2, 6]; Gaussian, noisy circle, Student t(3), correlated Gaussian"
(ROOT / "results" / "engine_validation.json").write_text(json.dumps(res, indent=1))
print(res)
