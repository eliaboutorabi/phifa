"""Shared topological helpers for the phifa analyses.

All persistent homology is Vietoris-Rips over the Euclidean metric, computed
with ripser.py (Bauer 2021; Tralie, Saul & Bar-On 2018).

Landscape norms use the identity
    ||lambda||_p^p = sum_k int lambda_k(t)^p dt = sum_i 2 h_i^(p+1) / (p+1),
with h_i = (d_i - b_i) / 2, which holds because, pointwise in t, the layers
lambda_1(t) >= lambda_2(t) >= ... are a re-ordering of the tent functions.
So the full-landscape L^p norm is a power sum of lifetimes.
"""

from __future__ import annotations

import numpy as np
from ripser import ripser


def diagrams(X: np.ndarray, maxdim: int = 1) -> list[np.ndarray]:
    """Finite persistence pairs (birth, death) per homological dimension."""
    dgms = ripser(np.asarray(X, dtype=float), maxdim=maxdim)["dgms"]
    out = []
    for d in dgms:
        d = d[np.isfinite(d[:, 1])]
        out.append(d)
    return out


def lifetimes(dgm: np.ndarray) -> np.ndarray:
    if len(dgm) == 0:
        return np.zeros(0)
    return dgm[:, 1] - dgm[:, 0]


def landscape_norm(dgm: np.ndarray, p: float = 1.0) -> float:
    """Exact L^p norm of the full persistence landscape (all layers)."""
    h = lifetimes(dgm) / 2.0
    if len(h) == 0:
        return 0.0
    s = np.sum(2.0 * h ** (p + 1) / (p + 1))
    return float(s ** (1.0 / p))


def landscape_norm_layers(dgm: np.ndarray, p: float = 1.0, k_max: int | None = None,
                          grid: int = 2000) -> float:
    """Numerical L^p norm on a grid, optionally truncated to the first k layers.
    Used only to validate the closed form above in tests."""
    if len(dgm) == 0:
        return 0.0
    lo, hi = dgm[:, 0].min(), dgm[:, 1].max()
    t = np.linspace(lo, hi, grid)
    b = dgm[:, 0][:, None]
    d = dgm[:, 1][:, None]
    tents = np.maximum(0.0, np.minimum(t[None, :] - b, d - t[None, :]))
    lam = -np.sort(-tents, axis=0)
    if k_max is not None:
        lam = lam[:k_max]
    val = np.trapezoid(np.sum(lam ** p, axis=0), t)
    return float(val ** (1.0 / p))


def persistence_entropy(dgm: np.ndarray) -> float:
    L = lifetimes(dgm)
    L = L[L > 0]
    if len(L) == 0:
        return 0.0
    q = L / L.sum()
    return float(-(q * np.log(q)).sum())


def summary(X: np.ndarray) -> dict[str, float]:
    """A compact vector of topological statistics of a point cloud."""
    d0, d1 = diagrams(X, maxdim=1)
    l0, l1 = lifetimes(d0), lifetimes(d1)
    return {
        "h0_total": float(l0.sum()),
        "h0_max": float(l0.max()) if len(l0) else 0.0,
        "h1_L1": landscape_norm(d1, 1),
        "h1_L2": landscape_norm(d1, 2),
        "h1_total": float(l1.sum()),
        "h1_max": float(l1.max()) if len(l1) else 0.0,
        "h1_count": float(len(l1)),
        "h1_entropy": persistence_entropy(d1),
        "h0_entropy": persistence_entropy(d0),
    }


def ball_mapper(X: np.ndarray, eps: float, order: np.ndarray | None = None):
    """Ball Mapper (Dlotko 2019): greedy eps-net, balls of radius eps,
    edges between balls that share at least one point.

    Returns (centres, membership list, edges)."""
    n = len(X)
    if order is None:
        order = np.arange(n)
    covered = np.zeros(n, dtype=bool)
    centres = []
    for i in order:
        if covered[i]:
            continue
        centres.append(i)
        dist = np.linalg.norm(X - X[i], axis=1)
        covered |= dist <= eps
    C = X[centres]
    members = []
    # membership: each point belongs to every ball whose centre is within eps
    from scipy.spatial import cKDTree

    tree = cKDTree(C)
    point_balls = tree.query_ball_point(X, r=eps)
    members = [[] for _ in centres]
    for p, bl in enumerate(point_balls):
        for b in bl:
            members[b].append(p)
    edges = set()
    for bl in point_balls:
        bl = sorted(bl)
        for a in range(len(bl)):
            for c in range(a + 1, len(bl)):
                edges.add((bl[a], bl[c]))
    return np.array(centres), [np.array(m) for m in members], sorted(edges)
