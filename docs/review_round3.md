# Round 3: triage of an AI-generated review (December 3, 2026)

An AI-generated review of the 36-page draft ("Google Deep Review") raised about forty points. Each
was checked against the code, the data and the paper before deciding. Where a point could change a
result, the analysis was rerun or extended; every new number below comes from a file in `results/`.
Verdicts: **accepted** (changed as suggested, or in substance), **partly** (the concern is real but
the suggested reading is not), **rejected** (with the reason).

One claim changes: the paper said the length-free topology features keep a gain on AMLworld when a pass-through account is inserted into every laundering transfer. Split by feature and by stratum (point N2), no topology set keeps its gain on the laundering that goes round, on either benchmark; abstract, introduction, Table I, Sec. VIII, Discussion and the site now say so. Otherwise no headline conclusion changes. Two borderline results move further from significance once the
dependence the reviewer pointed to is respected, and one comparison in Study 4 is now like for like.

## New analyses

| Point | What was run | Result |
|---|---|---|
| AAER nulls ignore serial fraud (S2) | `fraud_topballs_null.py --firm`: label and linear-score nulls that move each firm's run of misstated years as a block (397 misstating firms, 2.39 years each, 56% with two or more) | Concentration in the top balls at ε = 0.45: 58.4% observed; firm-block label null 95th pct 56.3% (p = 0.005); firm-block score null mean 57.1%, p = 0.25 (was 0.09 in-sample / 0.06 cross-fitted with firm-years). Moran's I: score-null p 0.91 and 0.88. Nothing beyond a linear score. |
| Moran's I and isolated balls (S3) | `linear_null.py --connected taiwan\|aaer`: N, mean and denominator over balls that share a point with another ball | Taiwan ε = 0.10: I = 0.85 on 1,456 connected balls, score null 0.94, lower-tail p 0.14 (was 0.03 on the full graph); Bernoulli p 0.28. ε = 0.15: lower-tail p 0.06 (0.09 Bernoulli); ε = 0.20: 0.58. AAER graphs have no isolated balls. No upper-tail rejection anywhere. |
| Size distortion of cross-fitted bins (S3) | `taiwan_power.py` now writes per-sample p-values and size-adjusted power (critical p from the no-pocket design) and the cross-fitted zone test | Existing rejection rates reproduce exactly. After size adjustment the cross-fitted bins lose their apparent advantage (moderate pocket, kNN share: 28% in-sample, 22% cross-fitted; raw 22% / 34%). The largest excess finds the moderate pocket in 55% after adjustment (40% raw). Cross-fitted zone s.d.: size 8%, observed p = 0.66. |
| H0 vs edge lengths not matched (N4) | `elliptic_analysis.py --matched`: sum, max and mean of all edge lengths vs the same three H0 summaries | Identical: AP 0.183 vs 0.182 (forest, Δ +0.000 [−0.010, 0.008]) and 0.227 vs 0.222 (boosting, +0.004 [−0.017, 0.024]). The edge-length block's lead comes from extra summaries (six all-edge stats: 0.263 / 0.270) and direct-neighbour distances (0.151 / 0.208). 1.1% of labelled transactions (0.3% of test) hit the 400-node cap; 70% of ego graphs are trees. |
| Stress test bundles length-free and length-dependent features (N2) | `aml_models.py <dataset> --only lenfree`: ensembles for base + Hodge (11), base + Hodge + same-SCC flag (12) and base + T (14), clean and pass-through test periods | **Both data sets: no topology set keeps its gain on cyclic laundering under the attack** (base + T on laundering on a directed cycle: TransXion −0.007, −0.028 to 0.037; AMLworld +0.003, −0.033 to 0.041). *TransXion:* the Hodge shares alone lose −0.110 against the base (−0.128 to −0.084), with the same-component flag −0.076 (−0.098 to −0.040), the full block −0.056; the length-dependent features reduce the loss (T − (H + S) = +0.020, 0.002 to 0.030). Mechanism: round trips (274 of 293 cyclic laundering transfers), which the Hodge block sees as cancelled flow, become circulating four-cycles (median circulating share of cyclic laundering 0.00 → 0.68), and 85% of laundering transfers share their account pair, same direction, with a normal transfer of the window, so the legs close a triangle with it (all laundering 0.00 → 0.35; 1/3 with unit weights). *AMLworld:* H adds nothing even on clean data (+0.003) and loses on cyclic laundering (−0.068, −0.142 to −0.001); under the attack H −0.005 and H + S −0.003 (both span zero), and the block's surviving +0.022 comes from component size and return distance (T − (H + S) = +0.025, 0.021 to 0.030), earned on acyclic laundering (+0.026, 0.016 to 0.036), where those two features are constant by construction. The reviewer's hypothesis is half right: the AMLworld gain under attack does come from the length-dependent features, but not from rings; and on TransXion the length-free features lose most. |
| Blank firm-clustered cells (S5) | `fraud_cluster_ci.py --firm`: refit of the firm-level recode | Filled in Table XII. All four firm-level-recode differences have firm-clustered intervals that include zero (e.g. RUSBoost, raw + geometry + topology vs raw + geometry: −0.009, −0.020 to 0.000); widths within 0.002 of the stratified ones, so "less than 0.006" in the text still holds. |

## Verdicts

### Framing, review, references

| # | Point | Verdict | What changed |
|---|---|---|---|
| F1 | Future dates (title, data to 27 Nov 2026, arXiv 2610.12396, JPM 52(10)) | Rejected | The paper is written in December 2026 and the data run to November 2026. arXiv 2610.12396 and the JPM issue were re-checked against arXiv and Crossref (`MANUAL_VERIFICATION.md`). |
| F2 | Study 1 summaries (calibrated counts, "never more", VIX-only phrasing) | Accepted | Abstract, contributions, Table I and Discussion now say six universes within calibrated twins and four short (large caps, both delay embeddings, narrowly the European indices), "never significantly more", the delay-embedding upper-tail excess (1.9 points, −0.8 to 4.6), and "nor to volatility models that include the window's own variance". |
| F3 | Address-level blockchain graphs; "real data untested" | Accepted | Elliptic++ (Elmougy and Liu 2023) added to Sec. III.F, Table II, Study 4's reading, Discussion and agenda; the intro now distinguishes untested bank payment data and ledgers from address-level blockchain graphs. |
| F4 | AAER power caveat missing from summaries | Accepted | Abstract, Table I, Sec. IX.A and IX.D now say the power is unmeasured and likely lower, with the closest call (top balls p = 0.06 with firm-year bins, 0.25 with firm blocks). |
| F-m1 | No affiliation | Not changed | Author's choice; REVTeX `\affiliation` can be added. |
| F-m2 | Goel et al. "insider networks" | Rejected | The article's abstract describes insider networks. |
| F-m3 | "ĳ" ligature in a DOI | Accepted | `\DisableLigatures[i]` in `preamble.tex` (also fixes "Shijia"). |
| F-m4 | "Younng-Jin" Kim | Rejected | Crossref and the authors' arXiv record spell it so (documented since round 2). |

### Preliminaries, Study 1, engine

| # | Point | Verdict | What changed |
|---|---|---|---|
| P1 | Elliptical twins match Σ̂ only in expectation; Prop. 3 independence; divisor; calibration MC error | Accepted (partly) | Prop. 3 states that the radius vector is independent of the direction vector; Σ̂ uses divisor w − 1 (Cholesky); the twins keep the covariance in expectation, and the observed window, whitened by its own moments, is not exchangeable with them (the reason for the calibration). The calibration intervals already included Monte Carlo error; now said. "Compound spreading" is not an error: the bootstrap reproduces the twin construction on a truly elliptical window. |
| P2 | Independent-point twins on delay embeddings | Accepted | Summaries separate the eight cross-sectional universes from the two delay embeddings, for which independent-point twins are not exact and the time-shuffled surrogate is the valid null; 50 points from 53 returns stated. |
| P3 | E log vs log E; R² "ceiling"; empty diagrams | Accepted | Both forms with the Jensen gap; "twin mean" defined as the log of the mean norm of 100 twins; the ceiling is one draw and has noise (the Americas block exceeds it); no 50-day window has an empty H1 diagram. |
| P4 | Enclosing radius with absent edges | Partly | The engine is correct: in a flag complex the cone triangle over an edge jk exists whenever jk does, and r is infinite (no truncation) when no vertex is joined to all others. Appendix A now says so, and describes lexicographic triangle keys and zero columns. |
| P5 | Drawdown thresholds, gap rule | Accepted | Wording in Sec. IV.A and table captions. |
| P-m1 | Prop. 2 exponent | Accepted | s^((p+1)/p) = (tr Σ)^((p+1)/(2p)). |
| P-m2 | Sector ETFs 8.0% vs 8.1% | Accepted | 8.1% (excess 0.9, −2.2 to 3.9; was truncated to 0.8). |
| P-m3 | Asia-Pacific DM p printed as 0.05 | Accepted | p-values near 0.05 and 0.10 now printed with enough digits to show which side they fall. |

### Studies 2 and 3

| # | Point | Verdict | What changed |
|---|---|---|---|
| S1 | AAER permutations break serial fraud | Accepted | Firm-block nulls (above); text in Sec. V and Discussion. |
| S2 | Isolated balls distort Moran's I | Accepted | Connected-ball I (above); Sec. VI.B, Appendix A, methods note. |
| S3 | Size distortion, base-rate recalibration, refit absorption | Accepted | Size-adjusted panel in Table XIV; the intercept of the other firms is recalibrated after planting (median 219–221 failures per sample, stated); the refit-absorption caveat stated (power is that of the test as applied). |
| S4 | p-values differ between Tables XIII and XIV | Accepted (wording) | Not a bug: same graph and bins, independent sets of 1,000 null draws. Caption says so and defines the two-sided Moran p as twice the smaller tail. |
| S5 | Zone null not stated; blank cells | Accepted | Stratified zone null stated in the design; cross-fitted zone s.d. filled; firm-level-recode firm-clustered intervals (above). |
| S-m1 | Table XII point estimates differ by 0.001 | Accepted | One exact estimate per comparison, then the two intervals. |
| S-m2 | "eleven topological" features | Accepted | "of which ten are distinct". |
| S-m3 | Inductive ranges vs Table XV | Accepted | Range refers to the four "+ topology" rows, rounded as in the table. |
| S-m4 | "about half"; "< 0.002" | Accepted | Exact ranges; "< 0.002" explained (no permutation as extreme) and the lower-tail direction explained. |

### Studies 4 and 5

| # | Point | Verdict | What changed |
|---|---|---|---|
| N1 | Hodge shares on 2-cycles; formulas; feature count; hubs | Accepted (count rejected) | Formulas for both shares and all 11 Hodge features (the reviewer's 12 + 3 = 15 is off: endpoint gradient shares exist for value flows only, plus \|r_e\|); round trips cancel in the net flow and are seen as cancelled gross flow, not circulation (planted round trips: median shares 0.14, flagged 72% of edges vs 40–50% for longer rings); hubs are kept in the Hodge decomposition and removed from cycles, paths, SCC and return distance. |
| N2 | Length-free vs length-dependent features in the stress test; how legs are scored | Accepted, and it changed a claim | New analysis (above). On TransXion the strictly length-free Hodge features lose most, so the loss is not from length-dependent features; on AMLworld the gain that survives does come from them, on acyclic laundering. No topology set keeps its gain on cyclic laundering under the attack, so the robustness claim is withdrawn (abstract, intro, Table I, Sec. VIII, Discussion, site). Both legs are labelled and scored as separate transfers (stated). |
| N3 | Batch vs per-transfer causality | Accepted | Stated in the design, the limitations and validation standard 3. |
| N4 | H0 vs edge lengths; cap scope | Accepted | Matched comparison (above); the cap applies to persistence only; MST wording fixed. |
| N5 | Static GNN baselines | Accepted (no new training) | "Static graph convolutional networks" in abstract, Table I and Sec. VII; Weber et al.'s Skip-GCN (0.705) and EvolveGCN (0.720) quoted against their forest (0.788); Multi-GNN (Egressy et al. 2024) cited, with the reason its F1 is not comparable (split of the full release, including the final days we drop). Training temporal or multigraph GNNs is not cheap here and does not bear on the paper's question (does topology add to a model's features). |
| N-m1 | Cloud (11) | Accepted | The Study 3 construction (eleven features, ten distinct). |
| N-m2 | "block" in the rewiring null | Accepted | Receivers shuffled within each 36-hour block, windows built from the rewired blocks. |
| N-m3 | R, mule, typology wording | Accepted | R defined with the cycle block; "pass-through (mule) account"; "transfer" in table labels; typology recall is base + T against the base. |
| N-m4 | Hyper-parameter sets | Accepted | Values of sets A and B in Sec. VIII.A; Table XX caption says set A. |

## Numbers that changed (for anything quoting the paper)

- Study 1: sector ETFs below their elliptical twins 8.1% (was 8.0%); calibrated excess 0.9 points (−2.2 to 3.9; was 0.8, −2.3 to 3.8). New: S&P 500 delay embedding above its twins by 1.9 points (−0.8 to 4.6). The summary now reads "never *significantly* more".
- Study 2: Table XII prints the exact test-set difference once per row (e.g. RUSBoost ratios + geometry + topology +0.002, not +0.003; the text's range is now −0.007 to +0.002). New firm-block nulls: top-ball concentration p = 0.25 (was 0.09 / 0.06).
- Study 3: Moran's I lower tail at ε = 0.10 is p = 0.14 on connected balls (0.03 on the full graph, still reported). Power table gains a size-adjusted panel and cross-fitted zone cells; the 2% safe pocket is found in "at most 56%" (was "about half").
- Study 4: unchanged numbers; new like-for-like comparison (above).
- Study 5: no published number changes; the robustness claim changes (above). Table XIX gains five blocks (stressed strata; length-free parts of T: all, cyclic, stressed). The explanation of the TransXion stress loss ("the trees learnt short return distances and small components") is replaced by the flow mechanism. For the video: do not say that Hodge or length-free features survive an intermediary; say the gain on laundering that goes round disappears under that attack on both benchmarks.
