# Audit of Studies 1–4 (December 2026)

An independent audit of the code, methods and evaluation of the four case studies and the methods
note, run after a string of negative results to check that they were not caused by mistakes. Four
auditors worked in parallel, one per study, each reproducing the committed results from the raw data
and re-running anything suspect. Their findings were merged with an outside review
(`PHIFA-code-audit.md`, supplied by the author), and every claim of that review was checked
independently. This file records what was found, what was fixed, and what changed in the paper.

## Summary

- **Every committed result reproduces.** The audit rebuilt features, predictions and nulls from raw
  data with empty caches. Results match the committed JSON to float precision, except where a
  computation is not deterministic: the GCN, trained in floating point over 400 epochs, gives AUCs
  that vary by a few hundredths between runs.
- **No bug turns a negative result into a positive one.** In each study, the fair-chance experiments
  (stronger learners, other spaces, other summaries, tuned settings) found no robust gain from topology.
- **Several claims in the paper were wrong or too strong, and are corrected:**
  - the dot-com trend of Gidea and Katz does replicate under their protocol, though not against a placebo;
  - in two of the four universes the "fewer loops" finding was partly an artefact of the twin test
    itself (the sector-fund shortfall disappears once calibrated; the large-cap one shrinks);
  - the standalone signal of the Elliptic "topology" block is edge-length geometry, not homology;
  - illicit transactions sit *near* fewer cycles, not *on* fewer;
  - the Study 2 learners are library implementations, not the learner of Bao et al.;
  - the firm-level recode is barely stricter than the case rule;
  - the linear-score null needs a monotone link;
  - the null's power at the size of our data is limited, so non-rejection means "no strong pocket",
    not "nothing there".
- **Hazards fixed even where they had no effect:**
  - prediction caches keyed too loosely (Studies 2 and 4);
  - kNN self-removal by position;
  - Monte Carlo p-values stored as 0;
  - a full-sample drawdown threshold;
  - covariates scaled on test periods (Study 4).

## Study 1: markets

**Reproduction.** All 357 numbers in `results/markets.json` reproduce to within 1e-6 (relative).
The panel forecasts and trend tests reproduce in all ten universes. Ripser agrees with GUDHI on real
windows, and the closed-form landscape norm agrees with persim's exact norm.

**Bugs, fixed.**
1. *The trend test did not follow Gidea and Katz.* They detrend with a Gaussian kernel smoother
   (bandwidth 25 days) and use a tapered periodogram over the lowest eighth of frequencies.
   `markets_analysis.py` now also runs that protocol (`kendall_gk_protocol`, with its own placebo).
   Under it, both published trends replicate:
   - dot-com: τ 0.87 (variance) and 0.96 (spectral);
   - Lehman: τ 0.96 and 0.97.

   But detrended indicators trend so often that the placebo p-values are 0.08–0.20. The norm's
   Gaussian expectation, a function of the covariance alone, trends as strongly (0.91–0.99). The
   paper's sentence "the dot-com trend does not replicate" was wrong and is rewritten
   (`tab:mkts-kendall-gk`).
2. *The panel drawdown threshold used the whole sample.* `markets_panel_analysis.py` now takes the
   15th percentile of forward returns that had matured before the first test date. No universe
   becomes a significant win. The drawdown ΔAUC now ranges from −0.035 to +0.030. Its interval
   covers zero in nine universes and is negative for sector ETFs. The Americas' negative result and
   Bitcoin's near-positive one (+0.043 → +0.024) both lose significance.
3. *Kurtosis reference.* The Mardia ratio of a Gaussian window of 50 points (unbiased covariance) is
   about 0.92, not 1. The table now gives the reference.

**Methodological findings.**
- *The elliptical-twin test is not exact.* The twins are drawn from the window's own sample
  covariance and radii, so the observed window is not exchangeable with them. In 9–10 dimensions
  with heavy tails, a truly elliptical window falls below its twins' 5th percentile in 7–9% of
  windows. A new script, `markets_twin_calibration.py`, calibrates the test universe by universe
  with a parametric bootstrap (400 windows each) and compares the observed shares with the
  calibrated null.
  - The sector-fund shortfall is the test's own bias.
  - Single stocks keep a smaller excess shortfall (about 5 points).
  - The two delay embeddings and, narrowly, European indices also fall short.
  - No universe has more loops than an elliptical cloud.

  The paper's "factor structure in sector funds" reading is withdrawn.
- *The volatility gain is a variance gain.* Adding the log trace of the 50-day window to the HAR
  model improves the forecast by 2.0–9.4% in every universe (`with_trace` block). With the trace in
  the model, the norm adds −5.1% to +1.5%. No gain has a Diebold–Mariano p below 0.29, and the norm
  significantly worsens the forecast for cross-asset ETFs and cryptocurrencies.
- The Diebold–Mariano p for Asia (0.047) is fragile to the HAC lag (0.08–0.14 with 44–150 lags).
- Power against irregular loops is low. Planted evenly spaced loops are flagged 49–100% of the time,
  loops at random angles only 5–10%.

**Fair chance.** None of the following beat HAR plus VIX by more than 0.4% of out-of-sample MSE
(p ≥ 0.6), or moved the drawdown AUC by more than 0.002:
- 16 norm variants;
- z-scored clouds;
- correlation-distance networks of 19 assets;
- delay embeddings;
- all 29 summaries together, in a ridge model.

## Study 2: accounting fraud (AAER)

**Reproduction.** Features rebuilt from scratch are identical. Every AUC and NDCG cell checked
matches to 4 decimals. The Ball Mapper statistics are identical. Ripser agrees with GUDHI to 6e-8.

**Bugs, fixed.**
1. *Cache keys* covered only mode, model, set, year and seed. A changed feature or row order would
   reuse a stale prediction. The key now hashes the training and test data, labels, row ids and the
   model settings. A cache-free rerun confirms the committed numbers were not stale.
2. *Alignment.* The labels file and the features file were checked on `gvkey` only. They are now
   checked on `gvkey`, `fyear` and `misstate`, with (gvkey, fyear) unique.
3. *p-values stored as 0.0* (`morans_I_p`, `top_capture_p`) are now (1+b)/(B+1). The table already
   printed "<0.005".
4. *kNN self-removal by position* (`linear_null.py`). It affected 0.3% of rows and no misstating row.
   The neighbour is now dropped by identity.
5. *Description of the learners.* imbalanced-learn's RUSBoost is SAMME boosting of unpruned trees.
   It stops early, keeping 114–227 trees on the raw items rather than 300. Bao et al.'s MATLAB
   learner is AdaBoost.M2 on shallow trees. Gradient boosting stops early after 38–88 iterations,
   not 400. A new script, `fraud_protocol_check.py`, records these counts. The paper now says so.
6. *Firm-level recode.* It recodes only 0–3 more training misstatements per year than the case rule
   (100/97, 111/109, 109/107, 45/43, 28/28, 23/23). The claim that "all models lose a little
   accuracy" under it was seed noise and is removed.

**Benchmark.** The released file carries the corrected AAER coding. The comparable published
figures are therefore the 2022 erratum's AUC 0.7228 and NDCG 0.0237 (10 hits), as tabulated by
Walker (2022). Walker's reruns of that code give 0.7210/0.7230 and 0.0174/0.0179 (8 hits). Ours is
0.7216 and 0.0136 (6 hits): AUC matches, and the NDCG gap is two firms. "Raw beats ratios" holds for
AUC, not for NDCG at 1%.

**Methodological findings.**
- The local topology block is mostly geometry plus noise. Geometry explains H0 almost completely
  (R² 0.90–0.98). The scale-free H1 features have test–retest correlations of 0.46–0.76 under
  resampled neighbours.
- Row-wise permutations ignore within-firm dependence: 530 adjacent-year misstating pairs, against
  6.7 expected. Case-block nulls keep the conclusions:
  - the label null still rejects (p = 0.005);
  - the score null still does not (Moran p 0.22–0.40, kNN p 0.36).
- *The score null's power in the AAER geometry is weak.* A planted pocket of 200 cases is not
  detected on the full panel. On one row per case, a pocket of about 100 cases is detected, one of
  about 50 is not. The paper's "statistically unambiguous" and "the structure is the linear score"
  are softened accordingly.

**Fair chance.** None of these adds to the raw items:
- other learners (an AdaBoost.M2 reimplementation, a regularised deterministic HGB);
- other spaces;
- Ball Mapper rates as features.

A planted topological signal is detected (+0.117 AUC), so the pipeline itself can find one.

## Study 3: corporate failure (Taiwan)

**Reproduction.** `bankruptcy.py` and `linear_null.py` reproduce exactly, as do two full cells of the
methods-note simulation (24 rejection rates).

**Bugs, fixed.**
1. *"Firms in the top balls holding half of failures" had no null.* `bankruptcy.py` now permutes
   labels for it.
   - At ε = 0.15 and 0.20 the concentration is real: 3.8% and 4.3% of firms, against 7.1% and
     14.9% under shuffled labels (p < 0.002).
   - At ε = 0.10 it is chance: 2.5% against 2.3% (p = 0.96). About half the balls at that radius
     hold a single firm.

   The ball ranking is now a stable sort, because the old ranking depended on tie order.
2. Monte Carlo p-values stored as 0 are now (b+1)/(B+1).
3. *The lower-tail Moran result at ε = 0.10 is the cover, not the failures.* 2,460 of 3,916 balls
   are isolated. Failed firms land in isolated balls more often than under the null (30.9% vs 25.1%),
   while their 10-NN distances do not differ. The paper's "arranged less smoothly than a linear
   gradient" is withdrawn.

**Methodological findings.**
- *Transduction.* The paper said computing features on all firms "favours the local features".
  `bankruptcy.py --inductive` recomputes ranks, neighbourhoods and features from the training folds
  only (`results/bankruptcy_cv_inductive.json`). Adding topology then moves the AUC by −0.0005 to
  +0.0012 and the AP by −0.0075 to −0.0002, against an AP change of −0.019 to −0.004 with
  transductive features. If anything, transduction slightly hurt topology. The paper's sentence is
  replaced by these results.
- *Power at Taiwan's configuration* (new `taiwan_power.py`). Failures are simulated on the 6,819
  firms' own ranks, with planted pockets of 68 firms; 200 samples per design. Detection rates:

  | Pocket | kNN share | Moran's I | scan statistic |
  |---|---|---|---|
  | risky, rate 0.4 | 84–88% | 22–24% | — |
  | risky, rate 0.2 | 22–34% | — | — |
  | safe, 1% inside the danger zone | 24–34% | — | up to 40% (smallest excess) |
  | safe, 2% inside the danger zone | about half | — | about half |

  Cross-fitted bins are anti-conservative here: the kNN share has a size of 10%. On the observed
  failures nothing rejects; the closest is the safe-pocket scan, p = 0.07. New table
  `tab:taiwan-power` (paper and methods note).
- *Link check.* The failure rate rises across 20 cross-fitted score bins (Spearman 0.93), so the
  monotone-link premise of the null holds.
- *U-shaped link.* A single index with the link sigmoid(a + 3|s|) is rejected by every version of
  the linear-score null in 68–100% of samples. The methods note now adds a design for it and says
  that the null needs a monotone link.
- Boosting on the five ranks was not tuned. Tuned, monotone and spline models reach 0.924–0.925,
  still at or below the logit (0.927). The paper notes the lack of tuning.

**Fair chance.** All within noise, corrected resampled t-test p ≥ 0.15:
- 20-fold out-of-fold kNN failure shares as features;
- Ball Mapper rates;
- kNN shares in a PCA of all 94 ratio ranks;
- local persistent homology in that space.

## Study 4: payment network (Elliptic)

**Reproduction.** Features are recomputed from raw. Of 380 fields, 359 match to float precision (all
forest and boosting metrics and intervals, the cycle test and the graph facts). The GCN differs by
floating-point non-determinism. Random nodes were checked against networkx (0 mismatches), the flag
complex against GUDHI, and the GCN gradients against finite differences.

**Bugs, fixed.**
1. *Prediction caches* were keyed by model, set and seed only. Reordered rows silently reloaded stale
   predictions. Keys now fingerprint the inputs, settings and source.
2. *Test-period covariates in the scaler and PCA.* The feature space for distances, and the GNN
   scaler, are now fitted on training steps 1–34 only. This weakened the topology block on its own:
   - average precision 0.243 → 0.206;
   - topology vs graph +0.069 [−0.002, 0.129], no longer significant.

   It strengthened the GCN (AP 0.613 averaging three seeds; 0.560–0.597 for single seeds) and SGC.

**Methodological findings.**
- *The topology block's standalone signal is geometry.*
  - Two of its features are identities: β1 of the one-hop ego graph equals the triangle count, and
    β1 of the two-hop graph is E − V + 1.
  - 70% of capped ego graphs are trees, where H0 is just the multiset of edge lengths.
  - A new edge-length block with no homology ("geo") does better than "topo" on its own: AP 0.296
    vs 0.206 (forest), 0.317 vs 0.238 (boosting). "graph+geo" beats "graph+topo", and topology adds
    nothing to "graph+geo".
  - H1 alone and cycle ranks alone are near the base rate.
- *Cycles.*
  - "Near a cycle" (two-hop neighbourhood contains one): 578 illicit against 708 expected with
    coarse strata (ratio 0.82), 620 with exact strata (0.93); both p = 0.0005.
  - "On a cycle" (the transaction itself lies on one): 184 against 179 with exact strata
    (p = 0.89).

  The paper now says "near fewer cycles, not on fewer".
- The 15-step block bootstrap is optimistic with so few blocks. F1 at 0.5 is mostly calibration. The
  forest's three seeds amount to one 150-tree forest.
- Results are a retrospective benchmark. Elliptic's own aggregated features were computed by the
  data provider over the whole graph.

## The outside review, claim by claim

| Claim | Verdict |
|---|---|
| §0 cache keys can return stale predictions | Confirmed as a hazard (Studies 2 and 4), fixed; committed results not stale |
| §0 alignment on gvkey only | Partly: the assert was weak, but nothing is misaligned; assert strengthened |
| §1.1 Gidea–Katz protocol not followed | Confirmed; fixed; the dot-com trend does replicate under it, not against a placebo |
| §1.2 covariance (n−1)/n, ties in norms | Immaterial; ties refuted (no zero norms in 67,265 windows) |
| §1.2 elliptical twin calibration | Confirmed and calibrated; changes the "fewer loops" reading |
| §1.3 pipeline order in README | Confirmed; README fixed |
| §2.1 serial-fraud recode counts | Confirmed (97, 109, 107, 43, 28, 23) |
| §2.1 firm-level recode text | Confirmed wrong; rewritten |
| §2.2 row-wise permutation nulls | Partly: dependence is real; case-block nulls keep every conclusion |
| §3 Taiwan transduction favours topology | Not supported: inductive features help topology no more (see Study 3) |
| §4.1 Elliptic transductive scaling | Partly: real, but it helped topology and hurt the GCN; fixed |
| §4.2 near vs on a cycle | Confirmed and stronger; rewritten |
| §4.3 neighbour-means contrast | Confirmed; immaterial (HGB +0.011) |
| §5 U-shaped link defeats the score null | Confirmed by simulation; methods note revised |

## What would most improve the studies next

1. Make the AAER Ball Mapper tests case-aware: block nulls by AAER case, and a planted-pocket power
   curve at the panel's own configuration.
2. For Study 1, carry the calibrated elliptical null into the figure and test a factor-model twin for
   single stocks.
3. Report seed variance in the Study 2 and 4 intervals, or use deterministic learners.
4. Spend further effort on data where topology has a mechanism: directed cycles in account-based
   payment graphs and ledgers (Study 5).
