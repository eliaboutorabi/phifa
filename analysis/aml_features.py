"""Study 5, features: laundering rings in account-to-account payment graphs.

Two synthetic AML benchmarks share one schema: IBM AMLworld HI-Small (Altman et al., 2023) and
TransXion (Chen et al., KDD 2026). Every transaction is an edge u -> v at time t. Features are
computed for every edge from the payment graph alone (labels are never used) and grouped in a
ladder, so that the value of each group can be measured on top of the groups before it:

  RAW   the transaction itself: log amounts, payment format, currency, hour, same-bank, self-loop.
  DEG   size and degree controls: cumulative and windowed in/out degree, distinct counterparties
        and volume of u and v, hub flags (nothing that needs a path longer than one edge).
  FLOW  flow balance: windowed net flow (divergence) of u and v relative to their throughput.
  CYC   exact, length-capped motif counts, as a pattern miner such as IBM's Graph Feature
        Preprocessor computes them: the number of simple directed cycles of length 2, 3, 4 and 5
        through the pair (u, v); the number of those cycles that can be traversed in time order
        (temporal cycles); simple parallel paths u -> w -> v and u -> a -> b -> v (scatter-gather
        and diamonds); and the share of u's and v's counterparties with two-way exchange
        (reciprocity) and with an equal number of payments each way (balanced pairs).
  TOPO  length-free (co)homological summaries of the window graph:
          * Hodge decomposition of the edge flow, f = grad(phi) + r, on the graph with all
            multi-edges merged into one net flow per pair. The residual r is the projection of
            f on the cycle space (first homology) of the graph: no 2-cells are filled, so curl
            and harmonic parts are taken together. |r_e| / gross_e is the share of the pair's
            flow that goes round, |f_e - r_e| / gross_e the share that runs downhill along the
            potential (gradient); the node versions summarise both at u and v. Shares can exceed
            1, since a pair can carry the residual of other pairs' flows. It needs no cycle
            length: a ring that carries only its own flow has share 1 at any length, also after
            a pass-through account is inserted. (For mixed flows the L2 projection is not
            invariant under subdivision, since a subdivided edge counts twice in the norm.)
          * Strongly connected component of the hub-free window graph: whether u and v lie on a
            common directed cycle of any length, and the size of that component.
          * Return distance: the length of the shortest directed cycle through the pair (up to
            MAX_RETURN + 1; -1 inside a component of more than MAX_SCC_BFS accounts).

Time windows: time is cut into blocks of BLOCK_HOURS. In the main, causal protocol ("past") an
edge in block b is scored at the end of block b and sees the edges in blocks b-2, b-1 and b, and
its cumulative degree features count every edge up to the end of block b. The "centered"
protocol (blocks b-1..b+1, lifetime degrees from the whole data set) matches the transductive
setting of the published graph-learning baselines and is kept as a robustness check.

Accounts with more than HUB_CAP distinct counterparties in the window are removed from the cycle,
path, SCC and return-distance computations (they would connect everything; they are flagged in
DEG), but not from the Hodge decomposition.

AMLworld is truncated at 2022-09-11 00:00: after that date the simulator emits mostly laundering
transactions (655 of the 1,108 transactions on 11-18 September, against 0.09% before), so any
feature that sees the density of the graph would detect them trivially.

Output: data/cache/aml/<dataset>[_<mode>][_<variant>].parquet (one row per transaction, time order).
Usage: python3 aml_features.py amlworld|transxion [--mode past|centered] [--variant none|rewire|split]
"""
from __future__ import annotations

import argparse
import time
from pathlib import Path

import numpy as np
import pandas as pd
import scipy.sparse as sp
from scipy.sparse.csgraph import connected_components, dijkstra
from scipy.sparse.linalg import lsqr
import pyamg
from numba import njit

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"
CACHE = DATA / "cache" / "aml"
CACHE.mkdir(parents=True, exist_ok=True)

BLOCK_HOURS = 36.0
HUB_CAP = 50
MAX_CYCLE = 5            # exact simple cycles are enumerated up to this length
MAX_RETURN = 12          # return distances are searched up to this length (0 beyond)
MAX_SCC_BFS = 3000       # in larger components the return distance is not searched (-1)
LSQR_TOL = 1e-10
WINDOWS = {"past": (-2, 0), "centered": (-1, 1)}

SOURCES = {
    "amlworld": DATA / "amlworld" / "HI-Small_Trans.csv",
    "transxion": DATA / "transxion" / "tx.csv",
}
END = {"amlworld": pd.Timestamp("2022-09-11"), "transxion": None}

HODGE_LOG: list[float] = []   # relative norm of the divergence of the residual, per solve


def load(name: str, truncate: bool = True) -> pd.DataFrame:
    df = pd.read_csv(SOURCES[name], dtype=str)
    assert df.shape[1] == 11
    # AMLworld repeats the column name "Account"; TransXion names them From/To Account.
    df.columns = ["ts", "bank_s", "acc_s", "bank_d", "acc_d", "amt_rec", "cur_rec", "amt_paid",
                  "cur_paid", "fmt", "y"]
    df["t"] = pd.to_datetime(df.ts, format="mixed")
    df["src"] = df.bank_s + "_" + df.acc_s
    df["dst"] = df.bank_d + "_" + df.acc_d
    df["amt_paid"] = df.amt_paid.astype(float)
    df["amt_rec"] = df.amt_rec.astype(float)
    df["y"] = df.y.astype(int)
    if truncate and END[name] is not None:
        df = df[df.t < END[name]]
    df = df.sort_values("t", kind="stable").reset_index(drop=True)
    df = df[["t", "src", "dst", "bank_s", "bank_d", "amt_paid", "amt_rec", "cur_paid", "cur_rec",
             "fmt", "y"]].copy()
    df["val"] = df.amt_paid * df.cur_paid.map(usd_rates(df)).fillna(1.0)
    return df


def usd_rates(df: pd.DataFrame) -> dict[str, float]:
    """Implied exchange rates to the most common currency, from cross-currency transactions."""
    base = df.cur_paid.value_counts().index[0]
    x = df[df.cur_paid != df.cur_rec]
    ratio = (x.amt_rec / x.amt_paid).replace([np.inf, 0], np.nan)
    pair = x.assign(r=np.log(ratio)).groupby(["cur_paid", "cur_rec"]).r.median().dropna()
    rate = {base: 0.0}           # log value of one unit in base currency
    for _ in range(5):
        for (a, b), lr in pair.items():   # 1 a = exp(lr) b  =>  log v(a) = lr + log v(b)
            if b in rate and a not in rate:
                rate[a] = lr + rate[b]
            if a in rate and b not in rate:
                rate[b] = rate[a] - lr
    return {c: float(np.exp(v)) for c, v in rate.items()}


def blocks_of(df: pd.DataFrame) -> np.ndarray:
    hours = (df.t - df.t.iloc[0]).dt.total_seconds().values / 3600
    return (hours // BLOCK_HOURS).astype(int)


# --------------------------------------------------------------------------------------------
# RAW and DEG
# --------------------------------------------------------------------------------------------

def raw_features(df: pd.DataFrame) -> pd.DataFrame:
    out = pd.DataFrame(index=df.index)
    out["log_amt"] = np.log1p(df.val)
    out["log_amt_paid_native"] = np.log1p(df.amt_paid)
    out["cents"] = ((df.amt_paid * 100).round() % 100 == 0).astype(int)
    out["cross_cur"] = (df.cur_paid != df.cur_rec).astype(int)
    out["same_bank"] = (df.bank_s == df.bank_d).astype(int)
    out["self_loop"] = (df.src == df.dst).astype(int)
    out["hour"] = df.t.dt.hour
    out["weekday"] = df.t.dt.weekday
    out["fmt"] = df.fmt.astype("category").cat.codes
    out["cur"] = df.cur_paid.astype("category").cat.codes
    return out


def _lookup_cumulative(keys: pd.Series, block: np.ndarray, table: pd.DataFrame) -> pd.DataFrame:
    """Value of a per-(key, block) cumulative table at (key, block), carried forward in time."""
    left = pd.DataFrame({"key": keys.values, "b": block, "i": np.arange(len(keys))}).sort_values("b")
    right = table.reset_index().sort_values("b")
    m = pd.merge_asof(left, right, on="b", by="key", direction="backward")
    return m.sort_values("i").drop(columns=["key", "b", "i"]).fillna(0).reset_index(drop=True)


def degree_features(df: pd.DataFrame, mode: str) -> pd.DataFrame:
    """Degree, distinct counterparties and volume of both endpoints, and the pair count.

    'centered': over the whole data set (lifetime, transductive). 'past': cumulative up to the
    end of the edge's block (what is known when the block is scored)."""
    out = pd.DataFrame(index=df.index)
    block = blocks_of(df) if mode == "past" else np.zeros(len(df), dtype=int)
    for role, col, other in (("out", "src", "dst"), ("in", "dst", "src")):
        g = pd.DataFrame({"key": df[col].values, "b": block, "v": df.val.values})
        t = g.groupby(["key", "b"]).agg(n=("v", "size"), vol=("v", "sum")).groupby(level=0).cumsum()
        first = pd.DataFrame({"key": df[col].values, "o": df[other].values, "b": block}) \
            .groupby(["key", "o"]).b.min().reset_index()
        k = first.groupby(["key", "b"]).size().groupby(level=0).cumsum().rename("k")
        t = t.join(k, how="outer").sort_index().groupby(level=0).ffill().fillna(0)
        for side in ("src", "dst"):
            v = _lookup_cumulative(df[side], block, t)
            out[f"{side}_{role}_n"] = v.n.values
            out[f"{side}_{role}_k"] = v.k.values
            out[f"{side}_{role}_logvol"] = np.log1p(v.vol.values)
    key = df.src + "|" + df.dst
    p = pd.DataFrame({"key": key.values, "b": block}).groupby(["key", "b"]).size() \
        .groupby(level=0).cumsum().rename("pair_n").to_frame()
    out["pair_n"] = _lookup_cumulative(key, block, p).pair_n.values
    return out


# --------------------------------------------------------------------------------------------
# Window features
# --------------------------------------------------------------------------------------------

def hodge_residual(n: int, s: np.ndarray, d: np.ndarray, w: np.ndarray):
    """Least-squares potential: f = B phi + r with B the oriented incidence matrix of the pairs.

    Multi-edges and opposite edges are merged into one net flow per unordered pair first. r is
    the orthogonal projection of f on ker(B^T), the cycle space. Returns per-pair residual r,
    net pair flow f, gross pair flow (sum of |w|; the denominator of the shares, so that a pair
    with equal flows both ways does not divide by zero), the pair index of every input edge
    (-1 for self-loops) and the two endpoints of every pair.
    """
    a, b = np.minimum(s, d), np.maximum(s, d)
    sign = np.where(s < d, 1.0, -1.0)
    keep = a != b
    key = a.astype(np.int64) * n + b
    uk, inv = np.unique(key[keep], return_inverse=True)
    f = np.bincount(inv, weights=(sign * w)[keep], minlength=len(uk))
    gross = np.bincount(inv, weights=np.abs(w)[keep], minlength=len(uk))
    pa, pb = uk // n, uk % n
    m = len(uk)
    pidx = np.full(len(s), -1)
    pidx[keep] = inv
    if m == 0:
        return np.zeros(0), f, gross, pidx, pa, pb
    B = sp.csr_matrix((np.r_[np.ones(m), -np.ones(m)], (np.r_[np.arange(m), np.arange(m)],
                       np.r_[pb, pa])), shape=(m, n))
    phi = solve_potential(B, f)
    r = f - B @ phi
    den = np.linalg.norm(B.T @ f)
    HODGE_LOG.append(float(np.linalg.norm(B.T @ r) / den) if den > 0 else 0.0)
    return r, f, gross, pidx, pa, pb


def solve_potential(B: sp.csr_matrix, f: np.ndarray) -> np.ndarray:
    """Least-squares potential phi = argmin |f - B phi|: the normal equations L phi = B^T f with
    the graph Laplacian L = B^T B, grounded at one account per connected component and solved by
    conjugate gradients preconditioned with aggregation algebraic multigrid (pyamg), then polished
    by LSQR from that start if the divergence of the residual is not yet below 1e-10 of that of f.
    The aggregation is unsmoothed: with smoothing, the coarse operators around accounts with
    thousands of counterparties fill in (operator complexity above 100 on AMLworld windows)."""
    n = B.shape[1]
    L = (B.T @ B).tocsr()
    rhs = B.T @ f
    act = np.flatnonzero(L.diagonal() > 0)
    phi = np.zeros(n)
    if len(act) == 0:
        return phi
    La = L[act][:, act].tocsr()
    # ground one account per connected component: the grounded Laplacian is positive definite,
    # and since B^T f sums to zero on every component its solution solves the singular system
    _, lab = connected_components(La, directed=False)
    keep = np.ones(len(act), bool)
    keep[np.unique(lab, return_index=True)[1]] = False
    Lg = La[keep][:, keep].tocsr()
    x = np.zeros(len(act))
    if Lg.shape[0] > 500:
        ml = pyamg.smoothed_aggregation_solver(Lg, symmetry="symmetric", smooth=None, max_coarse=300)
        x[keep] = ml.solve(rhs[act][keep], tol=1e-13, accel="cg", maxiter=500)
    elif Lg.shape[0] > 0:
        x[keep] = np.linalg.solve(Lg.toarray(), rhs[act][keep])
    phi[act] = x
    den = np.linalg.norm(rhs)
    if den > 0 and np.linalg.norm(B.T @ (f - B @ phi)) / den > 1e-10:
        phi = lsqr(B, f, atol=LSQR_TOL, btol=LSQR_TOL, iter_lim=50000, x0=phi)[0]
    return phi


@njit(cache=True)
def _edge_pos(indptr, indices, a, b):
    lo, hi = indptr[a], indptr[a + 1]
    while lo < hi:
        mid = (lo + hi) // 2
        if indices[mid] < b:
            lo = mid + 1
        else:
            hi = mid
    if lo < indptr[a + 1] and indices[lo] == b:
        return lo
    return -1


@njit(cache=True)
def _temporal_ok(epos, L, tptr, times):
    """Is there a rotation of the cycle (pairs epos[0..L-1] in cycle order) and one transaction
    per pair with strictly increasing times? Greedy earliest-next is optimal for a given start."""
    for r0 in range(L):
        t = times[tptr[epos[r0]]]
        ok = True
        for j in range(1, L):
            e2 = epos[(r0 + j) % L]
            lo, hi = tptr[e2], tptr[e2 + 1]
            end = hi
            while lo < hi:
                mid = (lo + hi) // 2
                if times[mid] <= t:
                    lo = mid + 1
                else:
                    hi = mid
            if lo == end:
                ok = False
                break
            t = times[lo]
        if ok:
            return True
    return False


@njit(cache=True)
def _pair_cycles(indptr, indices, tptr, times, us, vs, maxlen):
    """For each pair (u, v) with u -> v in the graph: the number of simple directed cycles of
    length 2..maxlen through it (depth-first enumeration of simple paths v ~> u), and how many of
    them can be traversed in time order."""
    m = len(us)
    counts = np.zeros((m, maxlen - 1), np.int64)
    tcount = np.zeros(m, np.int64)
    maxd = maxlen - 1
    nodes = np.empty(maxd + 1, np.int64)
    ptr = np.empty(maxd + 1, np.int64)
    epos = np.empty(maxlen + 1, np.int64)
    for i in range(m):
        u, v = us[i], vs[i]
        e0 = _edge_pos(indptr, indices, u, v)
        if e0 < 0:
            continue
        epos[0] = e0
        nodes[0] = v
        ptr[0] = indptr[v]
        d = 0
        while d >= 0:
            x = nodes[d]
            if ptr[d] < indptr[x + 1]:
                k = ptr[d]
                ptr[d] += 1
                y = indices[k]
                if y == u:
                    L = d + 2
                    counts[i, L - 2] += 1
                    epos[d + 1] = k
                    if _temporal_ok(epos, L, tptr, times):
                        tcount[i] += 1
                    continue
                if d + 1 >= maxd:
                    continue
                inpath = False
                for j in range(d + 1):
                    if nodes[j] == y:
                        inpath = True
                        break
                if inpath:
                    continue
                epos[d + 1] = k
                d += 1
                nodes[d] = y
                ptr[d] = indptr[y]
            else:
                d -= 1
    return counts, tcount


def cycle_counts(H: sp.csr_matrix, hs: np.ndarray, hd: np.ndarray, ht: np.ndarray,
                 us: np.ndarray, vs: np.ndarray, max_len: int = MAX_CYCLE):
    """Simple directed cycles of length 2..max_len through each pair (us[i], vs[i]) of the binary
    graph H (no self-loops, indices sorted), and temporal cycles. hs, hd, ht: the transactions
    behind H (one row per transaction) with their times."""
    H = H.tocsr()
    H.sort_indices()
    o = np.lexsort((ht, hd, hs))
    hs, hd, ht = hs[o], hd[o], ht[o]
    key = hs.astype(np.int64) * H.shape[0] + hd
    first = np.r_[True, key[1:] != key[:-1]]
    tptr = np.r_[np.flatnonzero(first), len(key)].astype(np.int64)
    assert len(tptr) - 1 == H.nnz, "transactions and graph disagree"
    return _pair_cycles(H.indptr.astype(np.int64), H.indices.astype(np.int64), tptr,
                        ht.astype(np.float64), us.astype(np.int64), vs.astype(np.int64), max_len)


WINDOW_COLS = [
    "w_src_out_k", "w_src_in_k", "w_dst_out_k", "w_dst_in_k", "src_hub", "dst_hub",
    "w_src_div", "w_dst_div", "w_src_thru", "w_dst_thru",
    "cyc2", "cyc3", "cyc4", "cyc5", "tcyc", "par2", "par3",
    "w_src_recip", "w_dst_recip", "w_src_bal", "w_dst_bal",
    "hodge_edge_share", "hodge_edge_abs", "hodge_src_share", "hodge_dst_share",
    "hodge_cnt_edge_share", "hodge_cnt_src_share", "hodge_cnt_dst_share",
    "hodge_grad_share", "hodge_cnt_grad_share", "hodge_src_grad", "hodge_dst_grad",
    "scc_same", "scc_size", "ret_dist"]


TIMES: dict = {}


def _tick(key: str, t: float) -> float:
    now = time.time()
    TIMES[key] = TIMES.get(key, 0.0) + now - t
    return now


def window_features(df: pd.DataFrame, mode: str = "past", verbose: bool = True, only=None) -> pd.DataFrame:
    """All windowed features. df needs columns t (sorted), src, dst, val. `only`: optional list of
    blocks to compute (for profiling); the other rows stay zero."""
    lo_off, hi_off = WINDOWS[mode]
    block = blocks_of(df)
    nb = block.max() + 1
    node_codes, _ = pd.factorize(pd.concat([df.src, df.dst]), sort=False)
    S, D = node_codes[: len(df)], node_codes[len(df):]
    val = df.val.values
    tsec = (df.t - df.t.iloc[0]).dt.total_seconds().values
    cols = {k: np.zeros(len(df)) for k in WINDOW_COLS}
    starts = np.searchsorted(block, np.arange(nb + 2))
    t0 = time.time()
    for b in range(nb):
        if only is not None and b not in only:
            continue
        tk = time.time()
        lo, hi = starts[max(b + lo_off, 0)], starts[min(b + hi_off + 1, nb)]
        tgt = np.arange(starts[b], starts[b + 1])
        if len(tgt) == 0:
            continue
        ws, wd, wv, wt = S[lo:hi], D[lo:hi], val[lo:hi], tsec[lo:hi]
        loc, inv = np.unique(np.r_[ws, wd], return_inverse=True)
        n = len(loc)
        ls, ld = inv[: hi - lo], inv[hi - lo:]
        ts, td = ls[tgt - lo], ld[tgt - lo]
        self_t = ts == td
        # ---- degrees and flow balance (full window graph) ----
        nz = ls != ld
        A = sp.csr_matrix((np.ones(nz.sum()), (ls[nz], ld[nz])), shape=(n, n))
        A.sum_duplicates()
        A.data[:] = 1.0
        outk = np.asarray(A.sum(1)).ravel()
        ink = np.asarray(A.sum(0)).ravel()
        und = ((A + A.T) > 0).astype(np.float64).tocsr()
        k = np.asarray(und.sum(1)).ravel()
        outv = np.bincount(ls, weights=wv, minlength=n)
        inv_ = np.bincount(ld, weights=wv, minlength=n)
        thru = outv + inv_
        div = (inv_ - outv) / np.maximum(thru, 1e-9)
        cols["w_src_out_k"][tgt], cols["w_src_in_k"][tgt] = outk[ts], ink[ts]
        cols["w_dst_out_k"][tgt], cols["w_dst_in_k"][tgt] = outk[td], ink[td]
        cols["w_src_div"][tgt], cols["w_dst_div"][tgt] = div[ts], div[td]
        cols["w_src_thru"][tgt], cols["w_dst_thru"][tgt] = np.log1p(thru[ts]), np.log1p(thru[td])
        hub = k > HUB_CAP
        tk = _tick("degrees", tk)
        cols["src_hub"][tgt], cols["dst_hub"][tgt] = hub[ts], hub[td]
        # ---- reciprocity and balanced pairs (2-cycles, node level) ----
        recip = A.multiply(A.T)                       # symmetric: both directions present
        nrec = np.asarray(recip.sum(1)).ravel()
        cnt = sp.csr_matrix((np.ones(nz.sum()), (ls[nz], ld[nz])), shape=(n, n))  # sums duplicates
        diff = (recip.multiply(cnt) - recip.multiply(cnt.T)).tocsr()   # nonzero: unequal counts
        diff.eliminate_zeros()
        nbal = nrec - np.asarray((diff != 0).sum(1)).ravel()           # two-way, equal counts
        kk = np.maximum(k, 1)
        cols["w_src_recip"][tgt], cols["w_dst_recip"][tgt] = nrec[ts] / kk[ts], nrec[td] / kk[td]
        cols["w_src_bal"][tgt], cols["w_dst_bal"][tgt] = nbal[ts] / kk[ts], nbal[td] / kk[td]
        tk = _tick("reciprocity", tk)
        # ---- hub-free graph: exact cycles, parallel paths ----
        keepn = sp.diags((~hub).astype(np.float64))
        H = (keepn @ A @ keepn).tocsr()
        H.eliminate_zeros()
        HT = H.T.tocsr()
        H2 = (H @ H).tocsr()
        d2 = H2.diagonal()                            # number of 2-cycles at each node
        hl = (~hub[ls]) & (~hub[ld]) & nz
        pk = ts.astype(np.int64) * n + td
        upk, pinv = np.unique(pk, return_inverse=True)
        cnts, tc = cycle_counts(H, ls[hl], ld[hl], wt[hl], upk // n, upk % n)
        for j, c in enumerate(("cyc2", "cyc3", "cyc4", "cyc5")):
            cols[c][tgt] = cnts[pinv, j]
        cols["tcyc"][tgt] = tc[pinv]
        tk = _tick("cycles", tk)
        huv = np.asarray(H[ts, td]).ravel()
        hvu = np.asarray(H[td, ts]).ravel()
        for i0 in range(0, len(tgt), 50000):
            sl = slice(i0, i0 + 50000)
            u, v, idx = ts[sl], td[sl], tgt[sl]
            Hu, HTv = H[u], HT[v]
            cols["par2"][idx] = np.asarray(Hu.multiply(HTv).sum(1)).ravel()                # u->w->v
            walks3 = np.asarray(H2[u].multiply(HTv).sum(1)).ravel()                       # u->a->b->v
            cols["par3"][idx] = walks3 - huv[sl] * (d2[v] + d2[u]) + huv[sl] * hvu[sl]   # simple only
        cols["par2"][tgt[self_t]] = 0.0               # a self-transfer has no parallel path
        cols["par3"][tgt[self_t]] = 0.0
        tk = _tick("parallel paths", tk)
        # ---- length-free: SCC and return distance ----
        _, lab = connected_components(H, directed=True, connection="strong")
        size = np.bincount(lab)
        same = (lab[ts] == lab[td]) & ~self_t & ~hub[ts] & ~hub[td]
        cols["scc_same"][tgt] = same
        cols["scc_size"][tgt] = np.where(same, size[lab[ts]], 1)
        rd = np.full(len(tgt), np.inf)
        for c in np.unique(lab[ts[same]]) if same.any() else []:
            members = np.flatnonzero(lab == c)
            sel = np.flatnonzero(same & (lab[ts] == c))
            if len(members) > MAX_SCC_BFS:
                rd[sel] = -2.0
                continue
            sub = H[members][:, members]
            pos = {m: i for i, m in enumerate(members)}
            srcs = np.array([pos[x] for x in td[sel]])
            uniq, sinv = np.unique(srcs, return_inverse=True)
            dist = dijkstra(sub, directed=True, unweighted=True, indices=uniq, limit=MAX_RETURN)
            rd[sel] = dist[sinv, [pos[x] for x in ts[sel]]]
        cols["ret_dist"][tgt] = np.where(np.isfinite(rd), rd + 1, 0)
        tk = _tick("scc and return distance", tk)
        # ---- Hodge decomposition of value flow and of count flow (full window graph) ----
        for tag, w in (("", np.log1p(wv)), ("cnt_", np.ones_like(wv))):
            r, f, gross, pidx, pa, pb = hodge_residual(n, ls, ld, w)
            pe = pidx[tgt - lo]
            ok = pe >= 0
            share = np.zeros(len(tgt))
            share[ok] = np.abs(r[pe[ok]]) / np.maximum(gross[pe[ok]], 1e-12)
            cols[f"hodge_{tag}edge_share"][tgt] = share
            if tag == "":
                ab = np.zeros(len(tgt))
                ab[ok] = np.abs(r[pe[ok]])
                cols["hodge_edge_abs"][tgt] = ab
            g = np.abs(f - r)                                   # gradient part |B phi|
            gshare = np.zeros(len(tgt))
            gshare[ok] = g[pe[ok]] / np.maximum(gross[pe[ok]], 1e-12)
            cols[f"hodge_{tag}grad_share"][tgt] = gshare
            nr = np.bincount(pa, weights=np.abs(r), minlength=n) + np.bincount(pb, weights=np.abs(r), minlength=n)
            nf = np.bincount(pa, weights=gross, minlength=n) + np.bincount(pb, weights=gross, minlength=n)
            ns = nr / np.maximum(nf, 1e-12)
            cols[f"hodge_{tag}src_share"][tgt], cols[f"hodge_{tag}dst_share"][tgt] = ns[ts], ns[td]
            if tag == "":
                ng = np.bincount(pa, weights=g, minlength=n) + np.bincount(pb, weights=g, minlength=n)
                ngs = ng / np.maximum(nf, 1e-12)
                cols["hodge_src_grad"][tgt], cols["hodge_dst_grad"][tgt] = ngs[ts], ngs[td]
        tk = _tick("hodge", tk)
        if verbose and (b % 20 == 0 or nb < 20):
            print(f"  block {b}/{nb}  window edges {hi - lo}  nodes {n}  hub-free edges {H.nnz}  "
                  f"max hodge rel {max(HODGE_LOG[-2:]):.1e}  {time.time() - t0:.0f}s  "
                  + " ".join(f"{k} {v:.0f}s" for k, v in TIMES.items()),
                  flush=True)
    return pd.DataFrame(cols, index=df.index)


GROUPS = {
    "RAW": ["log_amt", "log_amt_paid_native", "cents", "cross_cur", "same_bank", "self_loop", "hour",
            "weekday", "fmt", "cur"],
    "DEG": [f"{s}_{r}_{m}" for s in ("src", "dst") for r in ("out", "in") for m in ("n", "k", "logvol")]
           + ["pair_n", "w_src_out_k", "w_src_in_k", "w_dst_out_k", "w_dst_in_k", "src_hub", "dst_hub"],
    "FLOW": ["w_src_div", "w_dst_div", "w_src_thru", "w_dst_thru"],
    "CYC": ["cyc2", "cyc3", "cyc4", "cyc5", "tcyc", "par2", "par3",
            "w_src_recip", "w_dst_recip", "w_src_bal", "w_dst_bal"],
    "TOPO": ["hodge_edge_share", "hodge_edge_abs", "hodge_src_share", "hodge_dst_share",
             "hodge_cnt_edge_share", "hodge_cnt_src_share", "hodge_cnt_dst_share",
             "hodge_grad_share", "hodge_cnt_grad_share", "hodge_src_grad", "hodge_dst_grad",
             "scc_same", "scc_size", "ret_dist"],
}


def build(df: pd.DataFrame, mode: str) -> pd.DataFrame:
    t0 = time.time()
    a = raw_features(df)
    d = degree_features(df, mode)
    print(f"raw+deg {time.time() - t0:.0f}s", flush=True)
    w = window_features(df, mode)
    print(f"window {time.time() - t0:.0f}s; hodge max rel divergence {max(HODGE_LOG):.1e}", flush=True)
    out = pd.concat([a, d, w], axis=1)
    out["y"] = df.y.values
    out["t"] = df.t.values
    return out


def rewire(df: pd.DataFrame, seed: int = 0) -> pd.DataFrame:
    """Configuration-model null: shuffle receivers among the transactions of each time block.

    Every account keeps its number of outgoing and incoming transactions in every block (so all
    degree and windowed degree features keep their distribution), but who pays whom, and with it
    every cycle, is random."""
    rng = np.random.default_rng(seed)
    block = blocks_of(df)
    out = df.copy()
    dst = out.dst.values.copy()
    for b in np.unique(block):
        i = np.flatnonzero(block == b)
        dst[i] = dst[rng.permutation(i)]
    out["dst"] = dst
    return out


def split_hops(df: pd.DataFrame, start: int) -> pd.DataFrame:
    """Stress test: every laundering transaction from row `start` on (the test period) is routed
    through a fresh pass-through (mule) account: u -> v becomes u -> m -> v, one minute apart,
    same amount, both legs labelled as laundering. Every laundering cycle in the test period
    doubles in length (and every scatter-gather path, fan and chain gets one more hop)."""
    te = df.iloc[start:]
    bad = te[te.y == 1]
    mule = "MULE_" + pd.Series(np.arange(len(bad)), index=bad.index).astype(str)
    leg1 = bad.copy()
    leg1["dst"] = mule.values
    leg1["bank_d"] = "MULE"
    leg2 = bad.copy()
    leg2["src"] = mule.values
    leg2["bank_s"] = "MULE"
    leg2["t"] = leg2.t + pd.Timedelta(minutes=1)
    rest = df.drop(index=bad.index)
    return pd.concat([rest, leg1, leg2]).sort_values("t", kind="stable").reset_index(drop=True)


def cache_name(dataset: str, mode: str, variant: str) -> Path:
    return CACHE / f"{dataset}_{mode}_{variant}.parquet"


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("dataset", choices=list(SOURCES))
    ap.add_argument("--mode", choices=list(WINDOWS), default="past")
    ap.add_argument("--variant", choices=["none", "rewire", "split"], default="none")
    args = ap.parse_args()
    df = load(args.dataset)
    if args.variant == "none":
        feats = build(df, args.mode)
    elif args.variant == "rewire":
        feats = pd.read_parquet(cache_name(args.dataset, args.mode, "none"))
        w = window_features(rewire(df), args.mode)
        for c in GROUPS["CYC"] + GROUPS["TOPO"]:
            feats[c] = w[c].values
    else:
        start = int(0.8 * len(df))
        t_start = df.t.iloc[start]
        df2 = split_hops(df, start)
        feats = build(df2, args.mode)
        feats["is_test"] = (df2.t >= t_start).values
    feats.to_parquet(cache_name(args.dataset, args.mode, args.variant))
    print(feats.shape, int(feats.y.sum()), f"hodge max rel divergence {max(HODGE_LOG) if HODGE_LOG else 0:.1e}")
