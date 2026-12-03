"""Write the LaTeX tables of the paper from results/*.json, so no number is typed by hand."""
from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RES, TAB = ROOT / "results", ROOT / "paper" / "tables"
TAB.mkdir(parents=True, exist_ok=True)


def f(v, d=3, sign=False):
    if v is None:
        return "--"
    s = f"{v:+.{d}f}" if sign else f"{v:.{d}f}"
    return s.replace("-", "$-$") if not sign else s.replace("-", "$-$").replace("+", "$+$")


def markets() -> None:
    R = json.loads((RES / "markets.json").read_text())
    rows = {}
    for k in R["kendall"]:
        rows.setdefault(k["event"], {})[k["series"]] = k
    order = sorted([e for e in rows if "GK" not in e], key=lambda e: rows[e]["L1 norm"]["date"])
    order = ["Dot-com peak (GK)", "Lehman (GK)"] + order
    series = ["L1 norm", "L2 norm", "Gaussian-expected L1", "Realised variance"]
    head = " & ".join([r"\multicolumn{2}{c}{" + s.replace("L1", "$L^1$").replace("L2", "$L^2$") + "}" for s in
                       ["$H_1$ L1 norm", "$H_1$ L2 norm", "Gaussian-expected L1", "Realised variance"]])
    lines = [r"\begin{tabular}{@{}l" + "rr" * 4 + "@{}}", r"\toprule",
             "Event & " + head + r" \\",
             " ".join(rf"\cmidrule(l){{{2 + 2 * i}-{3 + 2 * i}}}" for i in range(4)),
             " & " + " & ".join([r"$\tau$ & $p$"] * 4) + r" \\", r"\midrule"]
    for e in order:
        name = e.replace(" (GK)", ", 2000" if "Dot" in e else ", 2008").replace("Dot-com peak", "Dot-com peak (G--K)")
        name = name.replace("Lehman, 2008", "Lehman (G--K), 2008")
        if name.startswith("S&P peak"):
            name = "S\\&P peak " + name[9:]
        cells = []
        for s in series:
            k = rows[e][s]
            cells += [f(k["tau_var"], 2), f(k["p_var"], 2)]
        lines.append(name.replace("%", r"\%").replace("(-", "($-$") + " & " + " & ".join(cells) + r" \\")
        if e == "Lehman (GK)":
            lines.append(r"\midrule")
    q = R["placebo_tau_quantiles"]
    lines += [r"\midrule",
              r"\multicolumn{9}{@{}l}{Placebo quantiles of $\tau$ (50\%, 90\%, 95\%), $H_1$ $L^1$ norm: "
              + ", ".join(f(v, 2) for v in q["L1 norm"]["var"]) + r"}\\",
              r"\bottomrule", r"\end{tabular}"]
    (TAB / "markets_kendall.tex").write_text("\n".join(lines) + "\n")

    dd = R["oos_drawdown"]
    lines = [r"\begin{tabular}{@{}lcccc@{}}", r"\toprule",
             r"& \multicolumn{2}{c}{5\% drawdown in 20 days} & \multicolumn{2}{c}{10\% drawdown in 60 days} \\",
             r"\cmidrule(l){2-3}\cmidrule(l){4-5}",
             r"Features & AUC & $\Delta$AUC [95\% CI] & AUC & $\Delta$AUC [95\% CI] \\", r"\midrule"]
    names = {"RV": "log RV", "RV+VIX": "+ log VIX", "RV+VIX+corr": r"+ log VIX + $\bar\rho$ (base)",
             "L1 only": r"$H_1$ norm alone", "RV+VIX+corr+L1": r"base + $H_1$ norm",
             "RV+VIX+corr+excess": "base + excess over twins", "RV+VIX+corr+shape": "base + scale-free norm"}
    for k, lab in names.items():
        c = []
        for h in ("dd5_h20", "dd10_h60"):
            e = dd[h][k]
            c.append(f(e["auc"]))
            c.append(f"{f(e['delta_vs_base'], 3, True)} [{f(e['ci95'][0])}, {f(e['ci95'][1])}]" if "delta_vs_base" in e else "")
        lines.append(lab + " & " + " & ".join(c) + r" \\")
    lines.append(r"\midrule")
    lines.append(rf"Base rate; $n$ & \multicolumn{{2}}{{c}}{{{dd['dd5_h20']['base_rate']:.3f}; {dd['dd5_h20']['n']:,}}} & "
                 rf"\multicolumn{{2}}{{c}}{{{dd['dd10_h60']['base_rate']:.3f}; {dd['dd10_h60']['n']:,}}} \\")
    v = R["oos_volatility"]
    lines += [r"\midrule", r"Volatility, 22 days ahead & MSE & \multicolumn{3}{l}{out-of-sample $R^2$ vs benchmark (DM $p$)} \\", r"\midrule"]
    vn = {"HAR": ("HAR", None), "HAR+L1": (r"HAR + $H_1$ norm", "HAR"), "HAR+VIX": ("HAR + VIX", "HAR"),
          "HAR+VIX+L1": (r"HAR + VIX + $H_1$ norm", "HAR+VIX"), "HAR+VIX+excess": ("HAR + VIX + excess", "HAR+VIX")}
    for k, (lab, bk) in vn.items():
        e = v[k]
        extra = ""
        if bk:
            p = e[f"dm_vs_{bk}"][1]
            ptxt = "$<0.001$" if p < 0.001 else f"{p:.2f}"
            extra = rf"{100 * e[f'oos_r2_vs_{bk}']:+.1f}\% vs {bk.replace('+', ' + ')} ({ptxt})".replace("-", "$-$").replace("+", "$+$", 1)
        lines.append(f"{lab} & {f(e['mse'])} & \\multicolumn{{3}}{{l}}{{{extra}}} \\\\")
    lines += [r"\bottomrule", r"\end{tabular}"]
    (TAB / "markets_oos.tex").write_text("\n".join(lines) + "\n")


LAB = {"raw28": "28 raw items", "raw28+geo": "raw + geometry", "raw28+tda": "raw + topology",
       "raw28+geo+tda": "raw + geometry + topology", "ratios": "15 ratio ranks", "ratios+geo": "ratios + geometry",
       "ratios+geo+tda": "ratios + geometry + topology", "geo": "geometry only", "tda": "topology only"}


def fraud() -> None:
    R = json.loads((RES / "fraud.json").read_text())
    S = {(r["model"], r["features"]): r for r in R["summary"]}
    lines = [r"\begin{tabular}{@{}lcccc@{}}", r"\toprule",
             r"& \multicolumn{2}{c}{RUSBoost} & \multicolumn{2}{c}{Gradient boosting} \\",
             r"\cmidrule(l){2-3}\cmidrule(l){4-5}", r"Features & AUC & NDCG@1\% & AUC & NDCG@1\% \\", r"\midrule"]
    for k, lab in LAB.items():
        a, b = S[("rusboost", k)], S[("hgb", k)]
        lines.append(f"{lab} & {f(a['auc'])} & {f(a['ndcg1'])} & {f(b['auc'])} & {f(b['ndcg1'])} \\\\")
        if k in ("raw28+geo+tda", "ratios+geo+tda"):
            lines.append(r"\addlinespace")
    lines += [r"\bottomrule", r"\end{tabular}"]
    (TAB / "fraud_auc.tex").write_text("\n".join(lines) + "\n")

    def lab(c):
        m, rest = c.split(": ")
        a, b = rest.split(" vs ")
        return ("RUSBoost" if m == "rusboost" else "HGB"), LAB[a], LAB[b]
    lines = [r"\begin{tabular}{@{}llllc@{}}", r"\toprule",
             r"Recode & Model & Features & vs & $\Delta$AUC [95\% CI] \\", r"\midrule"]
    for name, block in (("AAER case", R["paired_bootstrap_delta_auc"]),
                        ("Firm", R["firm_recode"]["paired_bootstrap_delta_auc"])):
        for c, v in block.items():
            m, a, b = lab(c)
            lines.append(f"{name} & {m} & {a} & {b} & {f(v['mean'], 3, True)} [{f(v['lo'])}, {f(v['hi'])}] \\\\")
        if name == "AAER case":
            lines.append(r"\midrule")
    lines += [r"\bottomrule", r"\end{tabular}"]
    txt = "\n".join(lines) + "\n"
    (TAB / "fraud_delta.tex").write_text(txt)

    B = R["ball_mapper"]
    lines = [r"\begin{tabular}{@{}lcc@{}}", r"\toprule", r"& $\varepsilon=0.45$ & $\varepsilon=0.55$ \\", r"\midrule"]
    rows = [("balls (edges)", lambda b: f"{b['n_balls']:,} ({b['n_edges']:,})"),
            ("median ball size", lambda b: f"{b['median_ball_size']:,.0f}"),
            ("Moran's $I$ of AAER rate", lambda b: f(b["morans_I"])),
            ("\\quad null mean; 95th percentile", lambda b: f"{f(b['morans_I_null_mean'])}; {f(b['morans_I_null_q95'])}"),
            ("\\quad permutation $p$ (200 draws)", lambda b: "$<0.005$" if b["morans_I_p"] == 0 else f(b["morans_I_p"])),
            ("top balls: share of firm-years", lambda b: f"{100 * b['top_balls_firm_share']:.1f}\\%"),
            ("top balls: share of misstatements", lambda b: f"{100 * b['top_balls_fraud_capture']:.1f}\\%"),
            ("\\quad null 95th percentile", lambda b: f"{100 * b['top_capture_null_q95']:.1f}\\%")]
    if (RES / "linear_null.json").exists():
        L = json.loads((RES / "linear_null.json").read_text())["aaer"]["moran_score_null"]
        B = {k: {**v, "score": L[k]["score_null"]} for k, v in B.items()}
        rows += [("Moran's $I$, labels shuffled within score bins:", lambda b: ""),
                 ("\\quad null mean; 95th percentile", lambda b: f"{f(b['score']['mean'])}; {f(b['score']['q95'])}"),
                 ("\\quad permutation $p$ (200 draws)", lambda b: f(b["score"]["p"], 2))]
    for name, fn in rows:
        lines.append(f"{name} & {fn(B['0.45'])} & {fn(B['0.55'])} \\\\")
    lines += [r"\bottomrule", r"\end{tabular}"]
    (TAB / "fraud_bm.tex").write_text("\n".join(lines) + "\n")


def pval(p, B):
    return f"$<{1 / B:.3f}$".rstrip("0") if p <= 1 / (B + 1) + 1e-12 or p == 0 else f(p, 2)


def bankruptcy() -> None:
    R = json.loads((RES / "bankruptcy.json").read_text())
    L = json.loads((RES / "linear_null.json").read_text())["taiwan"]
    nb, bm, ms = R["neighbours"], R["ball_mapper"], L["moran_score_null"]
    lines = [r"\begin{tabular}{@{}lccc@{}}", r"\toprule",
             r"\multicolumn{4}{@{}l}{\emph{(a) Failed firms among the $k$ nearest neighbours of a failed firm}} \\",
             r"& $k=5$ & $k=10$ & $k=20$ \\", r"\midrule"]
    K = ("5", "10", "20")
    lines.append("observed share & " + " & ".join(f"{100 * nb[k]['obs_share_bankrupt_neighbours']:.1f}\\%" for k in K) + r" \\")
    lines.append("\\quad labels shuffled: 95th percentile & " + " & ".join(
        f"{100 * nb[k]['null_q95']:.1f}\\%" for k in K) + r" \\")
    sn = L["neighbours_score_null"]
    lines.append(f"\\quad shuffled within score bins: mean ($p$) & & {100 * sn['null_mean']:.1f}\\% ({f(sn['p'], 2)}) & \\\\")
    lines.append("lift over the base rate & " + " & ".join(f"{nb[k]['lift']:.1f}" for k in K) + r" \\")
    lines.append("failed firms with no failed neighbour & " + " & ".join(
        f"{100 * nb[k]['share_bankrupt_with_no_bankrupt_neighbour']:.1f}\\%" for k in K) + r" \\")
    E = ("0.1", "0.15", "0.2")
    lines += [r"\midrule",
              r"\multicolumn{4}{@{}l}{\emph{(b) Ball Mapper graph on the five Altman-style ranks}} \\",
              r"& $\varepsilon=0.10$ & $\varepsilon=0.15$ & $\varepsilon=0.20$ \\", r"\midrule"]
    rows = [("balls (edges)", lambda e: f"{bm[e]['n_balls']:,} ({bm[e]['n_edges']:,})"),
            ("balls containing a failed firm", lambda e: f"{bm[e]['balls_with_any_bankrupt']}"),
            ("firms in top balls holding half of failures", lambda e: f"{100 * bm[e]['firm_share_to_cover_half_of_bankrupt']:.1f}\\%"),
            ("Moran's $I$ of failed share", lambda e: f(bm[e]["morans_I"])),
            ("\\quad labels shuffled: 95th percentile ($p$)",
             lambda e: f"{f(ms[e]['label_null']['q95'])} ({pval(ms[e]['label_null']['p'], 1000)})"),
            ("\\quad shuffled within score bins: mean ($p$)",
             lambda e: f"{f(ms[e]['score_null']['mean'])} ({f(ms[e]['score_null']['p'], 2)})")]
    for name, fn in rows:
        lines.append(f"{name} & " + " & ".join(fn(e) for e in E) + r" \\")
    lines += [r"\bottomrule", r"\end{tabular}"]
    (TAB / "bankruptcy_shape.tex").write_text("\n".join(lines) + "\n")

    cv = R["cv"]
    specs = [k for k in cv if " minus " not in k]
    lines = [r"\begin{tabular}{@{}llcc@{}}", r"\toprule", r"Features & Model & AUC (s.d.) & AP (s.d.) \\", r"\midrule"]
    lab = lambda k: (k.rsplit(" ", 1)[0].replace("Altman-5", "5 Altman-style ranks").replace("All-95", "all 95 ratios")
                     .replace("geo", "geometry").replace("TDA", "topology"), k.rsplit(" ", 1)[1].replace("GBM", "boosting"))
    for k in specs:
        a, m = lab(k)
        v = cv[k]
        lines.append(f"{a} & {m} & {f(v['auc_mean'])} ({f(v['auc_sd'])}) & {f(v['ap_mean'])} ({f(v['ap_sd'])}) \\\\")
        if k in ("Altman-5 + geo + TDA logit", "Altman-5 + geo + TDA GBM"):
            lines.append(r"\addlinespace")
    lines += [r"\midrule", r"Comparison & & $\Delta$AUC (folds $>0$) & $\Delta$AP (folds $>0$) \\", r"\midrule"]
    for k in [k for k in cv if " minus " in k]:
        a, b = k.split(" minus ")
        la, lb = lab(a)[0], lab(b)[0]
        extra = la.replace(lb, "").strip(" +") if la.startswith(lb) else la
        v = cv[k]
        lines.append(f"{lb}: $+$ {extra} & {lab(a)[1]} & {f(v['d_auc_mean'], 4, True)} ({100 * v['d_auc_share_positive']:.0f}\\%) & "
                     f"{f(v['d_ap_mean'], 3, True)} ({100 * v['d_ap_share_positive']:.0f}\\%) \\\\")
    lines += [r"\bottomrule", r"\end{tabular}"]
    (TAB / "bankruptcy_cv.tex").write_text("\n".join(lines) + "\n")


def engine() -> None:
    E = json.loads((RES / "engine_validation.json").read_text())
    txt = (f"{E['n_clouds']} random clouds ({E['sizes'].replace('t(3)', '$t_3$').replace('n in [10, 89], d in [2, 6]', '$n\\in[10,89]$ points in $\\R^d$, $d\\in[2,6]$')}) matched every finite $H_0$ and $H_1$ pair "
           f"of ripser.py: {E['pairs_compared']:,} pairs, no difference in the number of pairs, and a largest absolute "
           f"difference in a birth or death value of ${E['max_abs_diff']:.1e}".replace("e-0", r"\times10^{-") + "}$, "
           f"consistent with the single-precision arithmetic of Ripser. The median run time was {E['median_ms']:.1f}\\,ms "
           f"(maximum {E['max_ms']:.0f}\\,ms) under Node.js on one core.")
    (TAB / "engine_validation.tex").write_text(txt + "\n")


if __name__ == "__main__":
    engine()
    markets()
    for p in ("fraud", "bankruptcy"):
        if (RES / f"{p}.json").exists():
            globals()[p]() if p in globals() else None
