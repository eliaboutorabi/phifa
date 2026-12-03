# phifa: what does topology add to finance and accounting?

A critical review of topological data analysis (TDA) in finance and accounting, four
null-calibrated case studies, a short methods note on testing Mapper-type outcome maps, an
in-browser persistent-homology engine, and an interactive companion site.

- **Site:** https://eliaboutorabi.github.io/phifa/ (built from `main` by GitHub Actions)
- **Paper:** `static/paper/phifa-paper.pdf`, also on the site at `/paper` (source in `paper/`)
- **Methods note:** `static/paper/phifa-methods-note.pdf` ("Is it the shape or the score?",
  source in `paper/methods-note/`)
- **Review:** `docs/review.md`, also rendered at `/review` on the site
- **Tutorial:** `/tutorial` on the site, ten interactive chapters on everything the paper assumes
  (point clouds, Rips complexes, homology, persistence, landscapes, null models, Ball Mapper,
  testing maps, honest evaluation, graph cycles). The site has a day and a night theme.

## The four studies

| Study | Data | Question | Short answer |
|---|---|---|---|
| 1. Markets | US index returns and VIX, 1992–2026, plus nine more universes (regional indices, sector ETFs, large caps, cross-asset, crypto, delay embeddings) | Do persistence landscapes of return windows (Gidea & Katz 2018) carry information beyond volatility, correlation and tails? | No: elliptical twins (same covariance and radial law) calibrate the norm in six of ten universes, the rest depart mainly towards fewer loops; Gaussian twins mistake heavy tails for missing topology; nothing is added to VIX out of sample. |
| 2. Accounting fraud | AAER benchmark of Bao et al. (2020), 146,045 firm-years | Does local topology of a firm-year's neighbourhood in ratio space predict misstatement out of time? Where do misstatements sit? | Misstatement is spatially clustered on the Ball Mapper graph, but a linear score on the same ratios explains the clustering; local topology does not add to raw accounting items. |
| 3. Corporate failure | UCI Taiwanese bankruptcy data, 6,819 company records | Can Ball Mapper's picture of failure be tested, and does local topology predict failure? | Failure is strongly localised and a linear danger zone is heterogeneous, but a linear score explains both; local topology adds nothing. |
| 4. Payment networks | Elliptic Bitcoin transaction graph (Weber et al. 2019), 203,769 transactions | Do cycles and persistent homology of a transaction's neighbourhood help to detect illicit payments in later periods? | Informative alone, redundant given the transaction's features; trees beat a GCN; every model using transaction features fails after the dark-market shutdown; illicit transactions sit near fewer cycles. |

## Reproduce

```sh
npm ci && npm run dev                       # the site
npx vitest run --project server             # engine tests against ripser.py fixtures

cd analysis && pip install -r requirements.txt
python3 download_data.py                    # index prices, AAER panel, Taiwan data, Elliptic graph
python3 markets_compute.py 50 40            # also 30 and 100 for robustness
python3 markets_panel.py download && python3 markets_panel.py   # ten universes, three twins
python3 markets_analysis.py                 # after the panel: its figures read the panel files
python3 markets_panel_analysis.py
python3 markets_twin_calibration.py 400 && python3 markets_twin_calibration.py --compare   # calibrate the elliptical-twin test
python3 fraud_features.py && python3 fraud_analysis.py
python3 fraud_cluster_ci.py                 # firm-clustered bootstrap intervals (AUC, NDCG)
python3 fraud_protocol_check.py             # learner sizes and serial-fraud recode counts
python3 bankruptcy.py && python3 bankruptcy.py --inductive   # the latter: features from training folds only
python3 taiwan_power.py 200 200             # power of the score null at the Taiwanese configuration
python3 linear_null.py                      # Ball Mapper maps against a linear-score null
python3 fraud_topballs_null.py              # top-ball concentration against the same null
python3 -c "import score_null_sim as s; s.main(200)"   # methods-note simulation
python3 elliptic_features.py && python3 elliptic_analysis.py && python3 elliptic_web.py
python3 gaussian_phi.py
python3 ballmapper_figures.py
python3 make_tables.py
cd ../paper && latexmk -pdf main.tex && cp main.pdf ../static/paper/phifa-paper.pdf
cd methods-note && latexmk -pdf main.tex && cp main.pdf ../../static/paper/phifa-methods-note.pdf
```

Every reference in the paper and the review was checked against its Crossref or arXiv record
(`paper/refs/`), and every number in the paper and on the site is read from `results/`.

See `AGENTS.md` for the code layout, conventions and design system.

## Data licences

Index prices come from Yahoo Finance and are not redistributed (the scripts download them).
The AAER panel is the public release accompanying Bao et al. (2020). The Elliptic transaction graph
is the public release of Weber et al. (2019); it is not redistributed (the script downloads it). The Taiwanese bankruptcy
data are from the UCI Machine Learning Repository under CC BY 4.0.
