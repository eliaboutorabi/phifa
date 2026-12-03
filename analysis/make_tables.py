"""Write the LaTeX tables of the paper from results/*.json, so no number is typed by hand."""
from __future__ import annotations

import json

import numpy as np
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RES, TAB = ROOT / "results", ROOT / "paper" / "tables"
TAB.mkdir(parents=True, exist_ok=True)


def f(v, d=3, sign=False):
    if v is None:
        return "--"
    s = f"{v:+.{d}f}" if sign else f"{v:.{d}f}"
    return s.replace("-", "$-$") if not sign else s.replace("-", "$-$").replace("+", "$+$")


def fp(p: float) -> str:
    """A p-value to two decimals, or to three where two would round it up to 0.05 or 0.10, so that a
    table never shows (0.05) for a p-value the text counts as below 0.05."""
    for d in (2, 3, 4):
        s = f"{p:.{d}f}"
        if not any(p < t <= float(s) for t in (0.05, 0.10)):
            return s
    return s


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

    # the same two events under the protocol Gidea and Katz state they follow (kernel-detrended residuals)
    if "kendall_gk_protocol" in R:
        g = {}
        for k in R["kendall_gk_protocol"]:
            g.setdefault(k["event"], {})[k["series"]] = k
        lines = [r"\begin{tabular}{@{}l" + "rrrr" * 2 + "@{}}", r"\toprule",
                 r"& \multicolumn{4}{c}{Dot-com peak, 2000-03-10} & \multicolumn{4}{c}{Lehman, 2008-09-15} \\",
                 r"\cmidrule(l){2-5}\cmidrule(l){6-9}",
                 r"Series & $\tau_{\mathrm{var}}$ & $p$ & $\tau_{\mathrm{psd}}$ & $p$ & $\tau_{\mathrm{var}}$ & $p$ "
                 r"& $\tau_{\mathrm{psd}}$ & $p$ \\", r"\midrule"]
        for s_, lab in zip(series, [r"$H_1$ $L^1$ norm", r"$H_1$ $L^2$ norm", r"Gaussian-expected $L^1$",
                                    "Realised variance"]):
            cells = []
            for e in ("Dot-com peak (GK)", "Lehman (GK)"):
                k = g[e][s_]
                cells += [f(k["tau_var"], 2), f(k["p_var"], 2), f(k["tau_psd"], 2), f(k["p_psd"], 2)]
            lines.append(lab + " & " + " & ".join(cells) + r" \\")
        q = R["placebo_tau_quantiles_gk_protocol"]["L1 norm"]
        lines += [r"\midrule",
                  r"\multicolumn{9}{@{}l}{Placebo quantiles of $\tau$ (50\%, 90\%, 95\%) for the $H_1$ $L^1$ norm:} \\",
                  r"\multicolumn{9}{@{}l}{\quad rolling variance " + ", ".join(f(v, 2) for v in q["var"])
                  + "; spectral power " + ", ".join(f(v, 2) for v in q["psd"]) + r"}\\", r"\bottomrule", r"\end{tabular}"]
        (TAB / "markets_kendall_gk.tex").write_text("\n".join(lines) + "\n")

    dd = R["oos_drawdown"]
    lines = [r"\begin{tabular}{@{}lcccc@{}}", r"\toprule",
             r"& \multicolumn{2}{c}{5\% drawdown in 20 days} & \multicolumn{2}{c}{10\% drawdown in 60 days} \\",
             r"\cmidrule(l){2-3}\cmidrule(l){4-5}",
             r"Features & AUC (yearly) & $\Delta$AUC [95\% CI] & AUC (yearly) & $\Delta$AUC [95\% CI] \\", r"\midrule"]
    names = {"RV": "log RV", "RV+VIX": "+ log VIX", "base": r"+ $\bar\rho$ + eigenvalue share (base)",
             "norm alone": r"$H_1$ norm alone", "base+norm": r"base + $H_1$ norm",
             "base+excess": "base + excess over twins", "base+scalefree": "base + scale-free norm"}
    for k, lab in names.items():
        c = []
        for h in ("dd5_h20", "dd10_h60"):
            e = dd[h][k]
            c.append(f"{f(e['auc'])} ({f(e['auc_within_year_mean'], 2)})")
            c.append(f"{f(e['delta_vs_base'], 3, True)} [{f(e['ci95'][0])}, {f(e['ci95'][1])}]" if "delta_vs_base" in e else "")
        lines.append(lab + " & " + " & ".join(c) + r" \\")
    lines.append(r"\midrule")
    lines.append(rf"Base rate; $n$ & \multicolumn{{2}}{{c}}{{{dd['dd5_h20']['base_rate']:.3f}; {dd['dd5_h20']['n']:,}}} & "
                 rf"\multicolumn{{2}}{{c}}{{{dd['dd10_h60']['base_rate']:.3f}; {dd['dd10_h60']['n']:,}}} \\")
    rob = R.get("robustness")
    if rob:
        rl = [r"\begin{tabular}{@{}lrcccc@{}}", r"\toprule",
              r"Window, norm & windows & no $H_1$ & $R^2$ on log RV & $\Delta$AUC, 5\% in 20 days [95\% CI] & volatility $R^2$ gain (DM $p$) \\",
              r"\midrule"]
        for k, lab in (("w30_L1", "30 days, $L^1$"), ("w50_L1", "50 days, $L^1$"), ("w100_L1", "100 days, $L^1$"),
                       ("w50_L2", "50 days, $L^2$")):
            e = rob[k]
            rl.append(f"{lab} & {e['windows']:,} & {100 * e['share_zero_norm']:.1f}\\% & {e['r2_log_norm_on_log_rv']:.2f} & "
                      f"{f(e['dd5_h20_delta_auc'], 3, True)} [{f(e['dd5_h20_ci95'][0])}, {f(e['dd5_h20_ci95'][1])}] & "
                      f"{f(100 * e['vol_oos_r2_vs_HAR_VIX'], 2, True)}\\% ({e['vol_dm'][1]:.2f}) \\\\")
        rl += [r"\bottomrule", r"\end{tabular}"]
        (TAB / "markets_robust.tex").write_text("\n".join(rl) + "\n")

    v = R["oos_volatility"]
    lines += [r"\midrule", r"Volatility, 22 days ahead & MSE & \multicolumn{3}{l}{out-of-sample $R^2$ vs benchmark (DM $p$)} \\", r"\midrule"]
    vn = {"HAR": ("HAR", None), "HAR+L1": (r"HAR + $H_1$ norm", "HAR"), "HAR+VIX": ("HAR + VIX", "HAR"),
          "HAR+VIX+L1": (r"HAR + VIX + $H_1$ norm", "HAR+VIX"), "HAR+VIX+excess": ("HAR + VIX + excess", "HAR+VIX"),
          "HAR+VIX+corr+eig": (r"HAR + VIX + $\bar\rho$ + eig.\ share", "HAR"),
          "HAR+VIX+corr+eig+L1": (r"\quad + $H_1$ norm", "HAR+VIX+corr+eig")}
    for k, (lab, bk) in vn.items():
        e = v[k]
        extra = ""
        if bk:
            p = e[f"dm_vs_{bk}"][1]
            ptxt = "$<0.001$" if p < 0.001 else f"{p:.2f}"
            bkl = {"HAR+VIX+corr+eig": "previous row"}.get(bk, bk.replace('+', ' + '))
            extra = rf"{100 * e[f'oos_r2_vs_{bk}']:+.2f}\% vs {bkl} ({ptxt})".replace("-", "$-$").replace("+", "$+$", 1)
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
    # point estimates: the exact difference of the test metrics (Table fraud_auc), not a bootstrap mean,
    # so that the two interval columns share one estimate
    def ci_(v):
        return f"[{f(v['lo'])}, {f(v['hi'])}]" if v else "--"
    lines = [r"\begin{tabular}{@{}lllcccccc@{}}", r"\toprule",
             r"& & & \multicolumn{3}{c}{$\Delta$AUC} & \multicolumn{2}{c}{$\Delta$NDCG@1\%} \\",
             r"\cmidrule(l){4-6}\cmidrule(l){7-8}",
             r"Model & Features & vs & estimate & stratified & firm-clustered & estimate & firm-clustered \\",
             r"\midrule"]
    for name, sec in (("AAER case", R), ("Firm", R["firm_recode"])):
        title = "Serial-fraud recode by AAER case" if name == "AAER case" else "Firm-level recode"
        Sx = {(r["model"], r["features"]): r for r in sec["summary"]}
        CB = sec.get("cluster_bootstrap", {}).get("differences", {})
        lines.append(rf"\multicolumn{{8}}{{@{{}}l}}{{\emph{{{title}}}}} \\")
        for c, v in sec["paired_bootstrap_delta_auc"].items():
            m, a, b = lab(c)
            mod, rest = c.split(": ")
            fa, fb = rest.split(" vs ")
            d_auc = Sx[(mod, fa)]["auc"] - Sx[(mod, fb)]["auc"]
            d_nd = Sx[(mod, fa)]["ndcg1"] - Sx[(mod, fb)]["ndcg1"]
            cb = CB.get(c, {})
            lines.append(f"{m} & {a} & {b} & {f(d_auc, 3, True)} & {ci_(v)} & {ci_(cb.get('auc'))} & "
                         f"{f(d_nd, 3, True)} & {ci_(cb.get('ndcg1'))} \\\\")
        if name == "AAER case":
            lines.append(r"\midrule")
    lines += [r"\bottomrule", r"\end{tabular}"]
    txt = "\n".join(lines) + "\n"
    (TAB / "fraud_delta.tex").write_text(txt)

    B = R["ball_mapper"]
    lines = [r"\begin{tabular}{@{}lcc@{}}", r"\toprule", r"& $\varepsilon=0.45$ & $\varepsilon=0.55$ \\", r"\midrule"]
    head = lambda t: (rf"\multicolumn{{3}}{{@{{}}l}}{{\emph{{{t}}}}}", None)
    rows = [("balls (edges)", lambda b: f"{b['n_balls']:,} ({b['n_edges']:,})"),
            ("median ball size", lambda b: f"{b['median_ball_size']:,.0f}"),
            head("Moran's $I$ of the AAER rate"),
            ("\\quad observed", lambda b: f(b["morans_I"])),
            ("\\quad labels shuffled: mean; 95th pct.", lambda b: f"{f(b['morans_I_null_mean'])}; {f(b['morans_I_null_q95'])}"),
            ("\\quad labels shuffled: $p$", lambda b: pval(b["morans_I_p"], 200))]
    L = json.loads((RES / "linear_null.json").read_text())["aaer"] if (RES / "linear_null.json").exists() else None
    if L:
        B = {k: {**v, "score": L["moran_score_null"][k]["score_null"], "bern": L["moran_score_null"][k]["bern_null_cf"]}
             for k, v in B.items()}
        rows += [("\\quad score bins: mean; 95th pct.", lambda b: f"{f(b['score']['mean'])}; {f(b['score']['q95'])}"),
                 ("\\quad score bins: $p$", lambda b: f(b["score"]["p"], 2)),
                 ("\\quad Bernoulli: mean ($p$)", lambda b: f"{f(b['bern']['mean'])} ({f(b['bern']['p'], 2)})")]
    rows += [head("Top balls (a tenth of memberships)"),
             ("\\quad distinct firm-years", lambda b: f"{100 * b['top_balls_firm_share']:.1f}\\%"),
             ("\\quad share of misstatements", lambda b: f"{100 * b['top_balls_fraud_capture']:.1f}\\%"),
             ("\\quad labels shuffled: 95th pct.", lambda b: f"{100 * b['top_capture_null_q95']:.1f}\\%")]
    TB = L.get("top_balls_score_null") if L else None
    if TB:
        B = {k: {**v, "tb": TB[k]} for k, v in B.items()}
        rows += [("\\quad score bins: mean; 95th pct.",
                  lambda b: f"{100 * b['tb']['score_null']['mean']:.1f}\\%; {100 * b['tb']['score_null']['q95']:.1f}\\%"),
                 ("\\quad score bins: $p$; cross-fitted",
                  lambda b: f"{f(b['tb']['score_null']['p'], 2)}; {f(b['tb']['score_null_cf']['p'], 2)}")]
    for name, fn in rows:
        lines.append(f"{name} \\\\" if fn is None else f"{name} & {fn(B['0.45'])} & {fn(B['0.55'])} \\\\")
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
    lines.append(f"\\quad shuffled within score bins ($k=10$ only): mean ($p$) & -- & {100 * sn['null_mean']:.1f}\\% ({f(sn['p'], 2)}) & -- \\\\")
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
            ("\\quad labels shuffled: mean (lower-tail $p$)",
             lambda e: f"{100 * bm[e]['cover_half_null_mean']:.1f}\\% ({pval(bm[e]['cover_half_p_lower'], 500)})"),
            ("Moran's $I$ of failed share", lambda e: f(bm[e]["morans_I"])),
            ("\\quad labels shuffled: 95th percentile ($p$)",
             lambda e: f"{f(ms[e]['label_null']['q95'])} ({pval(ms[e]['label_null']['p'], 1000)})"),
            ("\\quad shuffled within score bins: mean ($p$; lower-tail $p$)",
             lambda e: f"{f(ms[e]['score_null']['mean'])} ({f(ms[e]['score_null']['p'], 2)}; {f(ms[e]['score_null']['p_lower'], 2)})"),
            ("\\quad Bernoulli bootstrap, cross-fitted score: mean ($p$; lower-tail $p$)",
             lambda e: f"{f(ms[e]['bern_null_cf']['mean'])} ({f(ms[e]['bern_null_cf']['p'], 2)}; {f(ms[e]['bern_null_cf']['p_lower'], 2)})")]
    for name, fn in rows:
        lines.append(f"{name} & " + " & ".join(fn(e) for e in E) + r" \\")
    lines += [r"\bottomrule", r"\end{tabular}"]
    (TAB / "bankruptcy_shape.tex").write_text("\n".join(lines) + "\n")

    cv = R["cv"]
    specs = [k for k in cv if " minus " not in k]
    feat = lambda k: (k.rsplit(" ", 1)[0].replace("Altman-5", "5 ranks").replace("All-95", "all 95 ratios")
                      .replace("geo", "geometry").replace("TDA", "topology"))
    model = lambda k: {"logit": "Logistic regression", "GBM": "Gradient boosting"}[k.rsplit(" ", 1)[1]]
    lines = [r"\begin{tabular}{@{}lcc@{}}", r"\toprule", r"Features & AUC (s.d.) & AP (s.d.) \\", r"\midrule"]
    last = None
    for k in specs:
        if model(k) != last:
            if last is not None:
                lines.append(r"\addlinespace")
            lines.append(rf"\multicolumn{{3}}{{@{{}}l}}{{\emph{{{model(k)}}}}} \\")
            last = model(k)
        a, v = feat(k), cv[k]
        base = a.split(" + ")[0]
        name = a if a == base else r"\quad + " + a.split(" + ", 1)[1]
        if k == "All-95 GBM":
            lines.append(r"\addlinespace[2pt]")
        lines.append(f"{name} & {f(v['auc_mean'])} ({f(v['auc_sd'])}) & {f(v['ap_mean'])} ({f(v['ap_sd'])}) \\\\")
    lines += [r"\midrule", r"Paired difference & $\Delta$AUC (folds $>0$) & $\Delta$AP (folds $>0$) \\", r"\midrule"]
    last = None
    for k in [k for k in cv if " minus " in k]:
        a, b = k.split(" minus ")
        la, lb = feat(a), feat(b)
        extra = la.replace(lb, "").strip(" +") if la.startswith(lb) else la
        root, given = lb.split(" + ")[0], lb.split(" + ")[1:]
        head = f"{model(a)}, {root}"
        if head != last:
            lines.append(rf"\multicolumn{{3}}{{@{{}}l}}{{\emph{{{head}}}}} \\")
            last = head
        v = cv[k]
        name = rf"\quad $+$ {extra}" + (f", given {' and '.join(given)}" if given else "")
        lines.append(f"{name} & {f(v['d_auc_mean'], 4, True)} ({100 * v['d_auc_share_positive']:.0f}\\%) & "
                     f"{f(v['d_ap_mean'], 3, True)} ({100 * v['d_ap_share_positive']:.0f}\\%) \\\\")
    lines += [r"\bottomrule", r"\end{tabular}"]
    (TAB / "bankruptcy_cv.tex").write_text("\n".join(lines) + "\n")


def score_null_sim() -> None:
    """Methods note: rejection rates of the linear-score null and its variants (alpha = 0.05)."""
    p = RES / "score_null_sim.json"
    if not p.exists():
        return
    R = json.loads(p.read_text())
    res, reps = R["results"], R["design"]["reps"]
    nulls = ["label", "bin_in", "bin_cf", "bin_cf_fine", "bern_in", "bern_cf"]
    head = ["labels", "bins", "bins, CF", "fine bins, CF", "Bernoulli", "Bernoulli, CF"]
    lab = {"H0 logit": "$H_0$: logistic", "H0 step": "$H_0$: step link", "H0 curved": "$H_0$: curved link",
           "H0 U-link": "$H_0$: U-shaped link", "H1 additive": "$H_1$: additive", "H1 pocket": "$H_1$: pocket", "H1 interact": "$H_1$: interaction",
           "H1 off-index": "$H_1$: off-index"}
    lab = {k: v for k, v in lab.items() if k in res}
    lines = [r"\begin{tabular}{@{}ll" + "c" * len(nulls) + "@{}}", r"\toprule",
             "Design & $n$ & " + " & ".join(head) + r" \\", r"\midrule"]
    for stat, title, key in (("moran", "(a) Moran's $I$ on the Ball Mapper graph, two-sided", "reject_05_twosided"),
                             ("knn", "(b) share of cases among the 10 nearest neighbours of cases, upper tail", "reject_05")):
        lines.append(rf"\multicolumn{{{2 + len(nulls)}}}{{@{{}}l}}{{\emph{{{title}}}}} \\")
        for k in lab:
            for n in ("2000", "7000"):
                e = res[k][n]
                cells = [f"{100 * e[f'{stat}_{nl}'][key]:.0f}" for nl in nulls]
                lines.append(f"{lab[k] if n == '2000' else ''} & {int(n):,} & " + " & ".join(cells) + r" \\")
        if stat == "moran":
            lines.append(r"\midrule")
    lines += [r"\bottomrule", r"\end{tabular}"]
    (TAB / "score_null_sim.tex").write_text("\n".join(lines) + "\n")


def score_null_apps() -> None:
    """Methods note: the two applications under the label null and the variants of the score null."""
    L = json.loads((RES / "linear_null.json").read_text())
    Bk = json.loads((RES / "bankruptcy.json").read_text())
    tw, aa = L["taiwan"], L["aaer"]
    two = lambda e: min(1.0, 2 * min(e["p"], e["p_lower"]))

    def m_cells(r, keys):
        out = []
        for k in keys:
            e = r.get(k) if k else None
            out.append("--" if e is None else f"{e['mean']:.2f} ({two(e):.2f})")
        return out

    rows = []
    for eps, r in tw["moran_score_null"].items():
        rows.append(("Taiwan", f"Moran's $I$, $\\varepsilon={float(eps):.2f}$", f"{r['morans_I']:.2f}",
                     f"{r['label_null']['q95']:.2f}",
                     *m_cells(r, ["score_null", "score_null_cf20", "score_null_cf", "bern_null_cf"])))
    nb = [tw["neighbours_score_null"], None, tw["neighbours_score_null_cf"], tw["neighbours_bern_null_cf"]]
    rows.append(("Taiwan", "neighbour share$^\\dagger$", f"{nb[0]['obs_share']:.3f}",
                 f"{Bk['neighbours']['10']['null_q95']:.3f}",
                 *["--" if e is None else f"{e['null_mean']:.3f} ({e['p']:.2f})" for e in nb]))
    for eps, r in aa["moran_score_null"].items():
        rows.append(("AAER", f"Moran's $I$, $\\varepsilon={float(eps):.2f}$", f"{r['morans_I']:.2f}",
                     f"{r['label_null']['q95']:.2f}",
                     *m_cells(r, ["score_null", "score_null_cf", None, "bern_null_cf"])))
    a = aa["neighbours"]
    rows.append(("AAER", "neighbour share$^\\dagger$", f"{a['obs_share']:.4f}", f"{a['label_null']['q95']:.4f}",
                 f"{a['score_null']['mean']:.4f} ({a['score_null']['p']:.2f})", "--",
                 f"{a['score_null_cf_fine']['mean']:.4f} ({a['score_null_cf_fine']['p']:.2f})", "--"))
    lines = [r"\begin{tabular}{@{}llcccccc@{}}", r"\toprule",
             r"& & & labels & \multicolumn{4}{c}{linear-score null: mean ($p$)} \\", r"\cmidrule(l){5-8}",
             r"Data & Statistic & observed & 95th pct. & bins & bins, CF & fine bins, CF & Bernoulli, CF \\",
             r"\midrule"]
    prev = None
    for row in rows:
        lines.append(" & ".join([row[0] if row[0] != prev else ""] + list(row[1:])) + r" \\")
        if prev == "Taiwan" and row[0] == "AAER":
            pass
        prev = row[0]
    # rule between the two data sets
    k = next(i for i, l in enumerate(lines) if l.startswith("AAER"))
    lines.insert(k, r"\midrule")
    lines += [r"\bottomrule", r"\end{tabular}"]
    (TAB / "score_null_apps.tex").write_text("\n".join(lines) + "\n")


def taiwan_power() -> None:
    """Rejection rates of the score-null tests at the Taiwanese configuration (taiwan_power.py).
    Laid out to fit one column: in-sample / cross-fitted rates in each cell, and the observed
    p-values on two rows."""
    R = json.loads((RES / "taiwan_power.json").read_text())
    pct = lambda v: f"{100 * v:.0f}"
    stack = lambda a, b: rf"\begin{{tabular}}[b]{{@{{}}c@{{}}}}{a}\\{b}\end{{tabular}}"
    cols = [("knn", stack("kNN", "share")), ("moran_twosided", stack("Moran's", "$I$")),
            ("scan_max", stack("largest", "excess")), ("scan_min", stack("smallest", "excess"))]
    lines = [r"\begin{tabular}{@{}lccccc@{}}", r"\toprule",
             "Design & " + " & ".join(c for _, c in cols) + " & " + stack("zone", "s.d.") + r" \\", r"\midrule"]
    names = {"H0 linear": "no pocket (size)", "risky pocket 1%, rate 0.4": "risky pocket, rate 0.4",
             "risky pocket 1%, rate 0.2": "risky pocket, rate 0.2",
             "safe pocket 1% in danger zone": "safe pocket in zone, 1\\%",
             "safe pocket 2% in danger zone": "safe pocket in zone, 2\\%"}
    cols5 = [k for k, _ in cols] + ["zone_sd"]
    for d, e in R["designs"].items():
        cells = [f"{pct(e['in_' + k])} / {pct(e['cf_' + k])}" for k in cols5]
        lines.append(f"{names.get(d, d)} & " + " & ".join(cells) + r" \\")
        if d == "H0 linear":
            lines.append(r"\midrule")
    SA = R.get("size_adjusted")
    if SA:   # power at the empirical critical p-value of the no-pocket design (taiwan_power.size_adjusted)
        lines += [r"\midrule", r"\multicolumn{6}{@{}l}{\emph{Size-adjusted}} \\"]
        for d, e in SA["designs"].items():
            if d == "H0 linear":
                continue
            kk = [k.replace("_twosided", "") for k in cols5]
            cells = [f"{pct(e['in_' + k])} / {pct(e['cf_' + k])}" for k in kk]
            lines.append(f"{names.get(d, d)} & " + " & ".join(cells) + r" \\")
    O = R.get("observed")
    if O:
        def two(o):
            return min(1.0, 2 * min(o[0], o[1]))
        ins = [f(O["in_knn"], 2), f(two((O["in_moran_up"], O["in_moran_lo"])), 2), f(O["in_scan_max"], 2),
               f(O["in_scan_min"], 2), f(O["in_zone_sd"], 2)]
        cfs = [f(O["cf_knn"], 2), f(two((O["cf_moran_up"], O["cf_moran_lo"])), 2), f(O["cf_scan_max"], 2),
               f(O["cf_scan_min"], 2), f(O["cf_zone_sd"], 2)]
        lines += [r"\midrule", "observed $p$, in-sample bins & " + " & ".join(ins) + r" \\",
                  r"\quad cross-fitted bins & " + " & ".join(cfs) + r" \\"]
    lines += [r"\bottomrule", r"\end{tabular}"]
    (TAB / "taiwan_power.tex").write_text("\n".join(lines) + "\n")


def markets_panel() -> None:
    """Study 1, ten universes: null calibration (a) and what the norm adds (b)."""
    P = json.loads((RES / "markets_panel.json").read_text())
    U = P["universes"]

    # main universe: explained variance (markets.json) and calibration against the three twins
    M = json.loads((RES / "markets.json").read_text())
    ev, c = M["explained_variance"], U["us"]["calibration"]
    ci = lambda e, k: f"{100 * e[k]:.1f} [{100 * e[k + '_ci'][0]:.1f}, {100 * e[k + '_ci'][1]:.1f}]"
    lines = [r"\begin{tabular}{@{}lccc@{}}", r"\toprule", r"& \multicolumn{3}{c}{smoothing (days)} \\",
             r"\cmidrule(l){2-4}", r"$R^2$ of the log norm on & 1 & 20 & 50 \\", r"\midrule",
             "log realised variance & " + " & ".join(f"{ev[f'smooth_{s}']['r2_on_log_rv']:.2f}" for s in (1, 20, 50)) + r" \\",
             "log Gaussian-twin mean & " + " & ".join(f"{ev[f'smooth_{s}']['r2_on_log_gauss_expected']:.2f}" for s in (1, 20, 50)) + r" \\",
             rf"\quad ceiling: one Gaussian draw & {ev['smooth_1']['null_ceiling_r2']:.2f} & & \\",
             rf"log elliptical-twin mean & {U['us']['variance']['r2_ellip_mean']:.2f} & & \\",
             rf"\quad ceiling: one elliptical draw & {U['us']['variance']['ceiling_ellip']:.2f} & & \\",
             r"\midrule", r"Share of windows, \% [95\% CI] & above 95th & below 5th & \\", r"\midrule"]
    for t, name in (("gauss", "Gaussian twins"), ("exact", "exact-covariance twins"), ("ellip", "elliptical twins")):
        e = c[f"norm_{t}"]
        lines.append(f"{name} & {ci(e, 'above')} & {ci(e, 'below')} & \\\\")
    pn = M["permutation_null"]
    lines += [rf"independent permutations & {100 * pn['share_above_95']:.1f} & {100 * pn['share_below_05']:.1f} & \\",
              rf"nominal & {100 * c['nominal']:.2f} & {100 * c['nominal']:.2f} & \\",
              r"\bottomrule", r"\end{tabular}"]
    (TAB / "markets_null.tex").write_text("\n".join(lines) + "\n")
    pc = lambda v: f"{100 * v:.1f}"
    # the elliptical-twin test is not exact; markets_twin_calibration.py gives its rejection rates for truly
    # elliptical windows matched to each universe (parametric bootstrap)
    TC = json.loads((RES / "markets_twin_calibration.json").read_text())["universes"]
    # Mardia ratio of a Gaussian window of n points (unbiased covariance): E = ((n-1)/n)^2 (n-1)/(n+1)
    n = P["window"]
    kurt_ref = ((n - 1) / n) ** 2 * (n - 1) / (n + 1)
    lines = [r"\begin{tabular}{@{}lrrccccc@{}}", r"\toprule",
             r"& & & \multicolumn{4}{c}{norm above 95th / below 5th percentile (\%)} & kurtosis \\",
             r"\cmidrule(l){4-7}",
             r"Universe & $m$ & windows & Gaussian & exact & elliptical & elliptical null & ratio \\", r"\midrule"]
    for k, u in U.items():
        c = u["calibration"]
        cells = [f"{pc(c[f'norm_{t}']['above'])} / {pc(c[f'norm_{t}']['below'])}" for t in ("gauss", "exact", "ellip")]
        cells.append(f"{pc(TC[k]['null_above'])} / {pc(TC[k]['null_below'])}")
        lines.append(f"{u['label'].replace('&', r'\&')} & {u['dim']} & {u['twin_windows']:,} & " + " & ".join(cells)
                     + f" & {u['tails']['median_kurtosis_ratio']:.2f} \\\\")
    lines += [r"\midrule", rf"Nominal; Gaussian window & & & \multicolumn{{4}}{{c}}{{{100 * 5 / (P['twins_per_window'] + 1):.2f} / "
              rf"{100 * 5 / (P['twins_per_window'] + 1):.2f}}} & {kurt_ref:.2f} \\", r"\bottomrule", r"\end{tabular}"]
    (TAB / "markets_panel_null.tex").write_text("\n".join(lines) + "\n")

    lines = [r"\begin{tabular}{@{}lcccccc@{}}", r"\toprule",
             r"& \multicolumn{2}{c}{$R^2$ of log norm on} & \multicolumn{2}{c}{Volatility: $R^2$ gain, \% (DM $p$)} & Drawdowns: & Trend tests \\",
             r"\cmidrule(l){2-3}\cmidrule(l){4-5}",
             r"Universe & log trace & elliptical mean (ceiling) & norm & norm, + trace & $\Delta$AUC [95\% CI] & $p<0.1$: norm / trace \\",
             r"\midrule"]
    for k, u in U.items():
        v, fc, tr = u["variance"], u["forecasts"], u["trends"]
        vol, dd = fc["volatility"], fc["drawdown"]
        lines.append(f"{u['label'].replace('&', r'\&')} & {v['r2_log_trace']:.2f} & {v['r2_ellip_mean']:.2f} ({v['ceiling_ellip']:.2f}) & "
                     f"{f(100 * vol['oos_r2_gain'], 2, True)} ({fp(vol['dm'][1])}) & "
                     f"{f(100 * vol['with_trace']['oos_r2_gain'], 2, True)} ({fp(vol['with_trace']['dm'][1])}) & "
                     f"{f(dd['delta_auc'], 3, True)} [{f(dd['ci95'][0])}, {f(dd['ci95'][1])}] & "
                     f"{tr['norm_p_below_0.1']} / {tr['trace_p_below_0.1']} of {tr['events']} \\\\")
    lines += [r"\bottomrule", r"\end{tabular}"]
    (TAB / "markets_panel_info.tex").write_text("\n".join(lines) + "\n")


ELL = {"LF":"local features (LF)", "LF+graph": "LF + graph", "LF+graph+topo": "LF + graph + topology",
       "LF+graph+cloud": "LF + graph + cloud", "AF": "all features (AF)", "AF+graph": "AF + graph",
       "AF+graph+agg": "AF + graph + aggregation", "AF+graph+agg+topo": "AF + graph + agg.\\ + topology",
       "AF+graph+agg+cloud": "AF + graph + agg.\\ + cloud", "graph": "graph only", "topo": "topology only",
       "graph+topo": "graph + topology", "topo_h0": "topology: $H_0$ only", "topo_h1": "topology: $H_1$ only",
       "topo_cycle_rank": "topology: cycle ranks only", "geo": "edge lengths only (geo)",
       "graph+geo": "graph + geo", "graph+geo+topo": "graph + geo + topology"}


def elliptic() -> None:
    """Study 4: models on the Elliptic transaction graph, and paired differences."""
    R = json.loads((RES / "elliptic.json").read_text())
    S, C, n = R["summary"], R["paired_block_bootstrap"], R["feature_counts"]
    lines = [r"\begin{tabular}{@{}lrcccccccc@{}}", r"\toprule",
             r"& & \multicolumn{4}{c}{Random forest} & \multicolumn{4}{c}{Gradient boosting} \\",
             r"\cmidrule(l){3-6}\cmidrule(l){7-10}",
             r"Features & $k$ & AUC & AP & F1 & AP$_{>43}$ & AUC & AP & F1 & AP$_{>43}$ \\", r"\midrule"]
    for key, lab in ELL.items():
        cells = []
        for m in ("rf", "hgb"):
            e = S[m][key]
            cells += [f(e["auc"]), f(e["ap"]), f(e["f1"]), f(e["ap_post_shutdown"])]
        lines.append(f"{lab} & {n[key]} & " + " & ".join(cells) + r" \\")
        if key in ("LF+graph+cloud", "AF+graph+agg+cloud", "graph+topo"):
            lines.append(r"\addlinespace")
    lines.append(r"\midrule")
    for key, lab in (("GCN", "GCN, full graph (AF)"), ("SGC", "SGC, full graph (AF)")):
        if key in S.get("graph", {}):
            e = S["graph"][key]
            lines.append(f"{lab} & 165 & {f(e['auc'])} & {f(e['ap'])} & {f(e['f1'])} & {f(e['ap_post_shutdown'])} "
                         r"& \multicolumn{4}{c}{} \\")
    lines += [r"\bottomrule", r"\end{tabular}"]
    (TAB / "elliptic.tex").write_text("\n".join(lines) + "\n")

    rows = [("LF+graph", "LF"), ("LF+graph+topo", "LF+graph"), ("LF+graph+cloud", "LF+graph"), ("AF", "LF"),
            ("AF+graph+agg", "AF+graph"), ("AF+graph+agg+topo", "AF+graph+agg"), ("AF+graph+agg+cloud", "AF+graph+agg"),
            ("topo", "graph"), ("graph+topo", "graph"), ("geo", "topo"), ("graph+geo", "graph+topo"),
            ("graph+geo+topo", "graph+geo")]
    ci_ = lambda v: f"{f(v['mean'], 3, True)} [{f(v['lo'])}, {f(v['hi'])}]"
    VS = {"AF+graph+agg": "AF + graph + agg.", "graph": "graph only"}
    lines = [r"\begin{tabular}{@{}llcccc@{}}", r"\toprule",
             r"& & \multicolumn{2}{c}{Random forest} & \multicolumn{2}{c}{Gradient boosting} \\",
             r"\cmidrule(l){3-4}\cmidrule(l){5-6}",
             r"Features & vs & $\Delta$AUC & $\Delta$AP & $\Delta$AUC & $\Delta$AP \\", r"\midrule"]
    for a, b in rows:
        cells = []
        for m in ("rf", "hgb"):
            e = C[f"{m}: {a} vs {b}"]
            cells += [ci_(e["auc"]), ci_(e["ap"])]
        lines.append(f"{ELL[a]} & {VS.get(b, ELL[b].split(' (')[0])} & " + " & ".join(cells) + r" \\")
    lines += [r"\bottomrule", r"\end{tabular}"]
    (TAB / "elliptic_delta.tex").write_text("\n".join(lines) + "\n")

AML_SETS = {"RAW": "raw transaction features", "+DEG": "+ degrees", "+FLOW": "+ flow balance (base)",
            "+CYC": "base + exact cycles (C)", "+TOPO": "base + topology (T)", "+CYC+TOPO": "base + C + T",
            "+HODGE": "base + Hodge only", "+SCC": "base + SCC only", "+CYC+HODGE": "base + C + Hodge",
            "+CYC+SCC": "base + C + SCC", "RAW+CYC": "raw + exact cycles", "RAW+TOPO": "raw + topology",
            "+PAIR": "base + reverse transfer (R)"}
AML_SHORT = {"+FLOW": "base", "+CYC": "base + C", "+TOPO": "base + T", "+CYC+TOPO": "base + C + T",
             "+PAIR": "base + R", "+HODGE": "base + H", "+HODGE+SCC1": "base + H + S"}
AML_DS = {"transxion": "TransXion", "amlworld": "AMLworld HI-Small"}


def aml() -> None:
    """Study 5: bagged-ensemble comparison, single-model sensitivity, typologies, and the numbers
    quoted in the text (as LaTeX macros, so that no number is typed by hand)."""
    R = json.loads((RES / "aml.json").read_text())
    D = {k: v for k, v in R["datasets"].items() if "ens" in v}
    ds = [k for k in AML_DS if k in D]
    ci = lambda v: f"[{f(v[0])}, {f(v[1])}]"
    dci = lambda e, k="ap": f"{f(e['d_' + k], 3, True)} [{f(e['d_' + k + '_ci'][0])}, {f(e['d_' + k + '_ci'][1])}]"
    keys = ["+FLOW", "+CYC", "+TOPO", "+CYC+TOPO"]

    # 1. headline: ensembles, with null and stress
    lines = [r"\begin{tabular}{@{}l" + "cccc" * len(ds) + "@{}}", r"\toprule",
             "".join(rf" & \multicolumn{{4}}{{c}}{{{AML_DS[d]}}}" for d in ds) + r" \\",
             "".join(rf"\cmidrule(l){{{2 + 4 * i}-{5 + 4 * i}}}" for i in range(len(ds))),
             "Features" + r" & AP [95\% interval] & F1 & AP$_{\text{null}}$ & AP$_{\text{mule}}$" * len(ds) + r" \\",
             r"\midrule"]
    for k in ["+FLOW", "+PAIR", "+CYC", "+TOPO", "+CYC+TOPO"]:
        if not all(k in D[d]["ens"]["ladder"] for d in ds):
            continue
        cells = []
        for d in ds:
            E = D[d]["ens"]
            nul = E["null"][k]["ap"] if k in E.get("null", {}) else None
            st = E["stress"][k]["ap"] if k in E["stress"] else None
            cells += [f"{f(E['ladder'][k]['ap'])} {ci(E['ladder'][k]['ap_ci'])}", f(E["ladder"][k]["f1"]), f(nul), f(st)]
        lab = {"+FLOW": "base (raw, degree, flow)"}.get(k, AML_SETS[k])
        lines.append(f"{lab} & " + " & ".join(cells) + r" \\")
    lines += [r"\bottomrule", r"\end{tabular}"]
    (TAB / "aml.tex").write_text("\n".join(lines) + "\n")

    # 2. differences: ensembles (all laundering, by stratum, null, stress), then single models
    lines = [r"\begin{tabular}{@{}l" + "cc" * len(ds) + "@{}}", r"\toprule",
             "".join(rf" & \multicolumn{{2}}{{c}}{{{AML_DS[d]}}}" for d in ds) + r" \\",
             "".join(rf"\cmidrule(l){{{2 + 2 * i}-{3 + 2 * i}}}" for i in range(len(ds))),
             "Comparison" + r" & $\Delta$AP [95\% interval] & $\Delta$F1 [95\% interval]" * len(ds) + r" \\",
             r"\midrule"]

    def block(title, get, pairs, partial=False):
        rows = []
        for a, b in pairs:
            es = [get(D[d], f"{a} -> {b}") for d in ds]
            if all(e is None for e in es) or (not partial and any(e is None for e in es)):
                continue
            rows.append(rf"\quad {AML_SHORT.get(b, b)} vs {AML_SHORT.get(a, a)} & "
                        + " & ".join(f"{dci(e)} & {dci(e, 'f1')}" if e is not None else "-- & --" for e in es)
                        + r" \\")
        if rows:
            lines.append(rf"\multicolumn{{{1 + 2 * len(ds)}}}{{@{{}}l}}{{\emph{{{title}}}}} \\")
            lines.extend(rows)

    P3 = [("+FLOW", "+CYC"), ("+FLOW", "+TOPO"), ("+FLOW", "+CYC+TOPO")]
    g = lambda *path: (lambda Dd, k: _dig(Dd, *path, k))
    block("Bagged ensembles, all laundering", g("ens", "pairs"), P3 + [("+CYC", "+CYC+TOPO")])
    block("Bagged ensembles, laundering on a directed cycle", g("ens", "strata", "cyclic", "pairs"), P3)
    block("Bagged ensembles, laundering not on a directed cycle", g("ens", "strata", "acyclic", "pairs"), P3)
    block("Bagged ensembles, against base + reverse transfer (R), all laundering", g("ens", "pair_pairs"),
          [("+FLOW", "+PAIR"), ("+PAIR", "+CYC"), ("+PAIR", "+TOPO")])
    block("Bagged ensembles, against base + R, laundering on a directed cycle",
          g("ens", "pair_strata", "cyclic", "pairs"), [("+FLOW", "+PAIR"), ("+PAIR", "+CYC"), ("+PAIR", "+TOPO")])
    block("Bagged ensembles, rewired graph (null)", g("ens", "null_pairs"), P3)
    block("Bagged ensembles, pass-through (mule) account inserted into every test laundering transfer",
          g("ens", "stress_pairs"), P3)
    block("Bagged ensembles, pass-through account inserted, laundering on a directed cycle",
          g("ens", "stress_strata", "cyclic", "pairs"), P3)
    block("Bagged ensembles, pass-through account inserted, laundering not on a directed cycle",
          g("ens", "stress_strata", "acyclic", "pairs"), P3)
    # length-free parts of T (aml_models.py --only lenfree): H, the 11 Hodge features; S, the same-component flag
    LF = json.loads((RES / "aml_lenfree.json").read_text()) if (RES / "aml_lenfree.json").exists() else {}
    if any(d in LF for d in ds):
        P_LF = [("+FLOW", "+HODGE"), ("+FLOW", "+HODGE+SCC1")]

        def flip(e):   # "b -> a" read as "a -> b": negate the differences and swap the interval ends
            if e is None:
                return None
            return {"d_ap": -e["d_ap"], "d_ap_ci": [-e["d_ap_ci"][1], -e["d_ap_ci"][0]],
                    "d_f1": -e["d_f1"], "d_f1_ci": [-e["d_f1_ci"][1], -e["d_f1_ci"][0]]}

        def gl(*path):
            def get(Dd, k):
                L = LF.get([d for d in ds if D[d] is Dd][0], {})
                a, b = k.split(" -> ")
                e = _dig(L, *path, k)
                return e if e is not None else flip(_dig(L, *path, f"{b} -> {a}"))
            return get
        block("Bagged ensembles, length-free parts of T, all laundering", gl("pairs"), P_LF, True)
        block("Bagged ensembles, length-free parts of T, laundering on a directed cycle",
              gl("strata", "cyclic", "pairs"), P_LF, True)
        block("Bagged ensembles, length-free parts of T, pass-through account inserted", gl("stress_pairs"),
              P_LF + [("+HODGE+SCC1", "+TOPO")], True)
    block("Single models (3 seeds), hyper-parameters A", g("pairs"), P3)
    block("Single models (3 seeds), hyper-parameters B", g("hp_B_pairs"), [("+FLOW", "+CYC"), ("+FLOW", "+TOPO")])
    block("Single models (3 seeds), transductive protocol", g("centered_pairs"), [("+FLOW", "+CYC"), ("+FLOW", "+TOPO")])
    lines += [r"\bottomrule", r"\end{tabular}"]
    (TAB / "aml_delta.tex").write_text("\n".join(lines) + "\n")

    # 3. single-model ladder (hyper-parameters A)
    order = ["RAW", "+DEG", "+FLOW", "+CYC", "+TOPO", "+CYC+TOPO", "+HODGE", "+SCC", "+CYC+HODGE", "+CYC+SCC",
             "RAW+CYC", "RAW+TOPO"]
    lines = [r"\begin{tabular}{@{}lr" + "cc" * len(ds) + "@{}}", r"\toprule",
             "&" + "".join(rf" & \multicolumn{{2}}{{c}}{{{AML_DS[d]}}}" for d in ds) + r" \\",
             "".join(rf"\cmidrule(l){{{3 + 2 * i}-{4 + 2 * i}}}" for i in range(len(ds))),
             "Features & $k$" + r" & AP [95\% interval] & F1" * len(ds) + r" \\", r"\midrule"]
    for k in order:
        if not all(k in D[d].get("ladder", {}) for d in ds):
            continue
        cells = [f"{f(D[d]['ladder'][k]['ap'])} {ci(D[d]['ladder'][k]['ap_ci'])} & {f(D[d]['ladder'][k]['f1'])}" for d in ds]
        lines.append(f"{AML_SETS[k]} & {D[ds[0]]['ladder'][k]['n_features']} & " + " & ".join(cells) + r" \\")
        if k in ("+FLOW", "+CYC+TOPO", "+CYC+SCC"):
            lines.append(r"\addlinespace")
    lines += [r"\bottomrule", r"\end{tabular}"]
    (TAB / "aml_ladder.tex").write_text("\n".join(lines) + "\n")

    # 4. AMLworld recall by typology (ensembles)
    T = D.get("amlworld", {}).get("ens", {}).get("typology")
    if T:
        typs = sorted(T["+FLOW"], key=lambda t: (t == "NONE", -T["+FLOW"][t]["n"]))
        lines = [r"\begin{tabular}{@{}lr" + "c" * len(keys) + "@{}}", r"\toprule",
                 "Typology & $n$ & " + " & ".join(AML_SHORT[k] for k in keys) + r" \\", r"\midrule"]
        for t in typs:
            lab = t.lower().capitalize() if t != "NONE" else "not in the pattern file"
            lines.append(f"{lab} & {T['+FLOW'][t]['n']:,} & " + " & ".join(f(T[k][t]["recall"]) for k in keys) + r" \\")
        lines += [r"\bottomrule", r"\end{tabular}"]
        (TAB / "aml_typology.tex").write_text("\n".join(lines) + "\n")

    # 5. numbers quoted in the text
    class Once(dict):
        """A macro may be defined only once: a second definition would silently replace the first."""

        def __setitem__(self, k, v):
            if k in self:
                raise KeyError(f"macro \\aml{k} defined twice")
            super().__setitem__(k, v)

    M = Once()
    pct = lambda v: f"{100 * v:.0f}"
    for d in ds:
        tag = {"transxion": "Tx", "amlworld": "Aml"}[d]
        Dd, E = D[d], D[d]["ens"]
        M[f"{tag}N"] = f"{Dd['data']['transactions']:,}"
        M[f"{tag}Pos"] = f"{Dd['data']['laundering']:,}"
        M[f"{tag}Acc"] = f"{Dd['data']['accounts']:,}"
        M[f"{tag}TestPos"] = f"{Dd['test_pos']:,}"
        M[f"{tag}Rate"] = f"{100 * Dd['data']['laundering'] / Dd['data']['transactions']:.2f}"
        late_n = Dd["data"]["transactions_raw"] - Dd["data"]["transactions"]
        if late_n:
            late_y = Dd["data"]["laundering_raw"] - Dd["data"]["laundering"]
            M[f"{tag}LateN"], M[f"{tag}LatePos"] = f"{late_n:,}", f"{late_y:,}"
            M[f"{tag}LateShare"] = f"{100 * late_y / late_n:.0f}"
        M[f"{tag}Schemes"] = f"{Dd['test_schemes']:,}"
        for k, nm in (("+FLOW", "Base"), ("+CYC", "Cyc"), ("+TOPO", "Topo"), ("+CYC+TOPO", "CycTopo")):
            M[f"{tag}{nm}AP"] = f(E["ladder"][k]["ap"])
            M[f"{tag}{nm}Fone"] = f(E["ladder"][k]["f1"])
            M[f"{tag}{nm}HP"] = E["ladder"][k]["hp"]
            M[f"{tag}Stress{nm}AP"] = f(E["stress"][k]["ap"])
        for k, nm in (("+CYC", "Cyc"), ("+TOPO", "Topo"), ("+CYC+TOPO", "CycTopo")):
            for blk, bn in (("pairs", ""), ("null_pairs", "Null"), ("stress_pairs", "Stress")):
                e = E[blk][f"+FLOW -> {k}"]
                M[f"{tag}{bn}d{nm}"] = f(e["d_ap"], 3, True)
                M[f"{tag}{bn}d{nm}Lo"], M[f"{tag}{bn}d{nm}Hi"] = f(e["d_ap_ci"][0]), f(e["d_ap_ci"][1])
            for st, sn in (("cyclic", "Cyc"), ("acyclic", "Acyc")):
                e = E["strata"][st]["pairs"][f"+FLOW -> {k}"]
                M[f"{tag}{sn}d{nm}"] = f(e["d_ap"], 3, True)
                M[f"{tag}{sn}d{nm}Lo"], M[f"{tag}{sn}d{nm}Hi"] = f(e["d_ap_ci"][0]), f(e["d_ap_ci"][1])
                # the same strata of the stressed test period (pass-through account in every laundering transfer)
                e = E["stress_strata"][st]["pairs"][f"+FLOW -> {k}"]
                M[f"{tag}Stress{sn}d{nm}"] = f(e["d_ap"], 3, True)
                M[f"{tag}Stress{sn}d{nm}Lo"], M[f"{tag}Stress{sn}d{nm}Hi"] = f(e["d_ap_ci"][0]), f(e["d_ap_ci"][1])
            M[f"{tag}RepSd{nm}"] = f(E["pairs"][f"+FLOW -> {k}"]["rep_d_ap_sd"])
        e = E["pairs"]["+CYC -> +CYC+TOPO"]
        M[f"{tag}dCycToCycTopo"] = f(e["d_ap"], 3, True)
        M[f"{tag}dCycToCycTopoLo"], M[f"{tag}dCycToCycTopoHi"] = f(e["d_ap_ci"][0]), f(e["d_ap_ci"][1])
        for st, sn in (("cyclic", "Cyc"), ("acyclic", "Acyc")):
            M[f"{tag}{sn}N"] = f"{E['strata'][st]['n_pos']:,}"
            M[f"{tag}{sn}BaseAP"] = f(E["strata"][st]["+FLOW"]["ap"])
            # "With": {tag}CycTopoAP is the whole test period's +CYC+TOPO
            M[f"{tag}{sn}WithCycAP"] = f(E["strata"][st]["+CYC"]["ap"])
            M[f"{tag}{sn}WithTopoAP"] = f(E["strata"][st]["+TOPO"]["ap"])
            M[f"{tag}{sn}BaseRec"] = f(E["strata"][st]["+FLOW"]["recall"])
            M[f"{tag}{sn}WithCycRec"] = f(E["strata"][st]["+CYC"]["recall"])
        Cr = Dd.get("cyclic_return_distance")
        if Cr:
            M[f"{tag}RetN"], M[f"{tag}RetTwo"] = f"{Cr['n']:,}", f"{Cr['two']:,}"
            M[f"{tag}RetThreeFive"], M[f"{tag}RetSix"] = f"{Cr['three_to_five']:,}", f"{Cr['six_plus']:,}"
        if "+PAIR" in E["ladder"]:
            M[f"{tag}PairAP"] = f(E["ladder"]["+PAIR"]["ap"])
            for (a, b), nm in ((("+FLOW", "+PAIR"), "FlowPair"), (("+PAIR", "+CYC"), "PairCyc"),
                               (("+PAIR", "+TOPO"), "PairTopo"), (("+PAIR", "+CYC+TOPO"), "PairCycTopo")):
                for src, bn in ((E["pair_pairs"], ""), (E["pair_strata"]["cyclic"]["pairs"], "Cyc"),
                                (E["pair_strata"]["acyclic"]["pairs"], "Acyc")):
                    e = src[f"{a} -> {b}"]
                    M[f"{tag}{bn}d{nm}"] = f(e["d_ap"], 3, True)
                    M[f"{tag}{bn}d{nm}Lo"], M[f"{tag}{bn}d{nm}Hi"] = f(e["d_ap_ci"][0]), f(e["d_ap_ci"][1])
            M[f"{tag}CycPairAP"] = f(E["pair_strata"]["cyclic"]["+PAIR"]["ap"])
        Am = Dd.get("acyclic_mechanism")
        if Am:
            for k, nm in (("pFLOW", "Base"), ("pCYC", "Cyc"), ("pTOPO", "Topo")):
                M[f"{tag}AcycOnly{nm}AP"] = f(Am[k]["vs_acyclic_normal"])
                M[f"{tag}NormCycMed{nm}"] = f"{Am[k]['median_score_normal_cyclic'] / Am[k]['median_score_normal_acyclic']:.1f}"
        M[f"{tag}CycShare"] = pct(Dd["coverage"]["endpoints in one SCC"]["laundering"])
        M[f"{tag}CycShareNormal"] = f"{100 * Dd['coverage']['endpoints in one SCC']['normal']:.1f}"
        M[f"{tag}StressSccShare"] = pct(E["stress_coverage"]["endpoints in one SCC"])
        M[f"{tag}StressShortShare"] = pct(E["stress_coverage"]["on a cycle of length <= 5"])
        for k, nm in (("RAW", "Raw"), ("+DEG", "Deg"), ("RAW+TOPO", "RawTopo"), ("RAW+CYC", "RawCyc")):
            M[f"{tag}Single{nm}AP"] = f(Dd["ladder"][k]["ap"])
        for blk, bn in (("pairs", "A"), ("hp_B_pairs", "B"), ("centered_pairs", "Cent")):
            for k, nm in (("+CYC", "Cyc"), ("+TOPO", "Topo")):
                e = Dd[blk][f"+FLOW -> {k}"]
                M[f"{tag}Single{bn}d{nm}"] = f(e["d_ap"], 3, True)
                M[f"{tag}Single{bn}d{nm}Lo"], M[f"{tag}Single{bn}d{nm}Hi"] = f(e["d_ap_ci"][0]), f(e["d_ap_ci"][1])
    sds = [D[d]["ens"]["pairs"][k]["rep_d_ap_sd"] for d in ds for k in D[d]["ens"]["pairs"]
           if "rep_d_ap_sd" in D[d]["ens"]["pairs"][k]]
    M["RepSdMin"], M["RepSdMax"] = f(min(sds)), f(max(sds))
    T = D.get("amlworld", {}).get("ens", {}).get("typology")
    if T:
        named = [t for t in T["+FLOW"] if t != "NONE"]
        M["AmlTypNoneN"] = f"{T['+FLOW']['NONE']['n']:,}"
        M["AmlTypNoneRecMax"] = f(max(T[k]["NONE"]["recall"] for k in keys))
        M["AmlTypNamedN"] = f"{sum(T['+FLOW'][t]['n'] for t in named):,}"
        M["AmlTypCycleN"] = f"{T['+FLOW']['CYCLE']['n']:,}"
        M["AmlTypCycleBase"], M["AmlTypCycleTopo"] = f(T["+FLOW"]["CYCLE"]["recall"]), f(T["+TOPO"]["CYCLE"]["recall"])
        up = [t for t in named if T["+TOPO"][t]["recall"] > T["+FLOW"][t]["recall"]]
        M["AmlTypTopoUp"] = str(len(up))
        M["AmlTypNamed"] = str(len(named))
        words = "zero one two three four five six seven eight nine ten".split()
        nn = words[len(named)] if len(named) < len(words) else str(len(named))
        M["AmlTypTopoUpText"] = (f"all {nn}" if len(up) == len(named)
                                 else f"{len(up)} of the {len(named)}")
    LF = json.loads((RES / "aml_lenfree.json").read_text()) if (RES / "aml_lenfree.json").exists() else {}
    for d in ds:
        if d not in LF:
            continue
        tag, L = {"transxion": "Tx", "amlworld": "Aml"}[d], LF[d]
        for nm, k in (("Hodge", "+HODGE"), ("HodgeScc", "+HODGE+SCC1")):
            for where, blk in (("Clean", "pairs"), ("Stress", "stress_pairs")):
                e = L[blk][f"+FLOW -> {k}"]
                M[f"{tag}Lf{where}d{nm}"] = f(e["d_ap"], 3, True)
                M[f"{tag}Lf{where}d{nm}Lo"], M[f"{tag}Lf{where}d{nm}Hi"] = f(e["d_ap_ci"][0]), f(e["d_ap_ci"][1])
            M[f"{tag}Lf{nm}AP"] = f(L["ladder"][k]["ap"])
            M[f"{tag}LfStress{nm}AP"] = f(L["stress"][k]["ap"])
            # the same comparisons on laundering that lies on a directed cycle (clean and stressed test)
            for where, blk in (("Cyc", "strata"), ("StressCyc", "stress_strata")):
                e = L[blk]["cyclic"]["pairs"][f"+FLOW -> {k}"]
                M[f"{tag}Lf{where}d{nm}"] = f(e["d_ap"], 3, True)
                M[f"{tag}Lf{where}d{nm}Lo"], M[f"{tag}Lf{where}d{nm}Hi"] = f(e["d_ap_ci"][0]), f(e["d_ap_ci"][1])
        for where, blk in (("Cyc", "strata"), ("StressCyc", "stress_strata")):
            e = L[blk]["cyclic"]["pairs"]["+FLOW -> +TOPO"]
            M[f"{tag}Lf{where}dTopo"] = f(e["d_ap"], 3, True)
        # what the length-dependent parts of T (component size, return distance) add to H + S under the
        # stress test: T minus (H + S), sign flipped from the stored H + S minus T
        for where, blk in (("Clean", "pairs"), ("Stress", "stress_pairs")):
            e = L[blk]["+TOPO -> +HODGE+SCC1"]
            M[f"{tag}Lf{where}dLen"] = f(-e["d_ap"], 3, True)
            M[f"{tag}Lf{where}dLenLo"], M[f"{tag}Lf{where}dLenHi"] = f(-e["d_ap_ci"][1]), f(-e["d_ap_ci"][0])
        med = L["laundering_feature_medians"]
        # circulating share of laundering transfers (value weights), clean and stressed test period
        c = med["hodge_edge_share"]
        M[f"{tag}LfCircClean"], M[f"{tag}LfCircStress"] = f(c["clean"], 2), f(c["stressed"], 2)
        M[f"{tag}LfCircCycClean"], M[f"{tag}LfCircCycStress"] = f(c["clean_cyclic"], 2), f(c["stressed_cyclic"], 2)
        c = med["hodge_grad_share"]
        M[f"{tag}LfGradClean"], M[f"{tag}LfGradStress"] = f(c["clean"], 2), f(c["stressed"], 2)
        if "pair_overlap" in L:
            M[f"{tag}PairSameNormal"] = f"{100 * L['pair_overlap']['same_direction_normal']:.0f}"
        M[f"{tag}LfRetClean"], M[f"{tag}LfRetStress"] = (f"{med['ret_dist']['clean_cyclic']:.0f}",
                                                       f"{med['ret_dist']['stressed_cyclic']:.0f}")
        M[f"{tag}LfSizeClean"], M[f"{tag}LfSizeStress"] = (f"{med['scc_size']['clean_cyclic']:,.0f}",
                                                         f"{med['scc_size']['stressed_cyclic']:,.0f}")
        rt = L["round_trips"]["features"]["hodge_grad_share"]
        if rt.get("laundering_round_trip") is not None:
            M[f"{tag}RtGradMed"] = f(rt["laundering_round_trip"], 2)
            M[f"{tag}RtGradMedNormal"] = f(rt["normal"], 2)
            M[f"{tag}RtGradAuc"] = f(rt["auc_round_trip_vs_normal_low_is_laundering"], 2)
    V = R.get("verify", {})
    if V:
        M["VerTests"] = str(V["unit_tests"]["passed"])
        M["VerTestsTotal"] = str(V["unit_tests"]["total"])
        M["VerRecount"] = f"{sum(V['recount'][d]['cycles_checked'] for d in V['recount']):,}"
        hd = max(V["recount"][d]["hodge_max_abs_diff_share"] for d in V["recount"])
        M["VerHodgeDiff"] = f"{hd / 10 ** np.floor(np.log10(hd)):.0f}\\times10^{{{int(np.floor(np.log10(hd)))}}}"
        P = V["planted_rings"]
        long_ = [P["detect"][str(L)] for L in P["lengths"] if L >= 3]
        M["VerRingAucLo"] = f(min(e["hodge_grad_share_auc"] for e in long_), 2)
        M["VerRingAucHi"] = f(max(e["hodge_grad_share_auc"] for e in long_), 2)
        M["VerRingGradMedLo"] = f(min(e["hodge_grad_share_median"] for e in long_), 2)
        M["VerRingGradMedHi"] = f(max(e["hodge_grad_share_median"] for e in long_), 2)
        M["VerRingGradMedNormal"] = f(P["normal_rates"]["hodge_grad_share_median"], 2)
        M["VerRingSccNormal"] = f"{100 * P['normal_rates']['scc_same']:.1f}"
        two = P["detect"]["2"]   # round trips: the two transfers cancel in the net pair flow
        M["VerRingTwoGradMed"] = f(two["hodge_grad_share_median"], 2)
        M["VerRingTwoCircMed"] = f(two["hodge_share_median"], 2)
        M["VerRingTwoAuc"] = f(two["hodge_grad_share_auc"], 2)
        M["VerRingTwoFlag"] = f"{100 * two['hodge_grad_share_below_q05']:.0f}"
        M["VerRingFlagLo"] = f"{100 * min(e['hodge_grad_share_below_q05'] for e in long_):.0f}"
        M["VerRingFlagHi"] = f"{100 * max(e['hodge_grad_share_below_q05'] for e in long_):.0f}"
    lines = [f"\\newcommand{{\\aml{k}}}{{{v}}}" for k, v in M.items()]
    (TAB / "aml_numbers.tex").write_text("% generated by analysis/make_tables.py from results/aml.json\n"
                                         + "\n".join(lines) + "\n")


def _dig(d, *path):
    for p in path:
        if not isinstance(d, dict) or p not in d:
            return None
        d = d[p]
    return d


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
    score_null_sim()
    score_null_apps()
    for p in ("fraud", "bankruptcy", "elliptic", "markets_panel", "taiwan_power", "aml"):
        if (RES / f"{p}.json").exists():
            globals()[p]() if p in globals() else None
