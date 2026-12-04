<div align="center">

# What does topology add?

**Topological data analysis in finance and accounting, tested against null models that match its claims**

[**Website**](https://eliaboutorabi.github.io/phifa/) &nbsp;·&nbsp;
[**Paper**](https://eliaboutorabi.github.io/phifa/paper/phifa-paper.pdf) (PDF, 39 pp) &nbsp;·&nbsp;
[**Methods note**](https://eliaboutorabi.github.io/phifa/paper/phifa-methods-note.pdf) (PDF, 6 pp) &nbsp;·&nbsp;
[**Video**](https://youtu.be/BdMKvffQpOU) (18 min) &nbsp;·&nbsp;
[**Tutorial**](https://eliaboutorabi.github.io/phifa/tutorial/) &nbsp;·&nbsp;
[**Cite**](#citation)

<a href="https://youtu.be/BdMKvffQpOU"><img src=".github/readme/video.jpg" width="840" alt="What does topology add? Topological data analysis in finance and accounting. Watch the 18-minute video on YouTube."></a>

</div>

**phifa** (persistent homology in finance and accounting) is a research project by Elham Aboutorabi.
Topological data analysis (TDA) promises to see the shape of financial data: loops in clouds of
returns before a crash, pockets of ratio space where fraud and failure gather, cycles in payment
networks. The project reviews what the field has claimed and puts its central claims to the test
in five case studies on public data, each against a null model that keeps everything the claim takes
as given. It comes as a paper, a short methods note, an audit of its own code, an interactive
companion website with a persistence engine that runs in the browser, and a narrated video. Every
number in the paper and on the site is read from a file in [`results/`](results/) that a script in
this repository writes, and every reference was checked against its Crossref or arXiv record
(or, for the few without one, its primary landing page).

## The short answer

Topology draws faithful, readable pictures of financial data. In our data, what those pictures show
is what the covariance matrix, the tails or a linear score already know. The one place where topology
adds to the predictors a practitioner would already use is synthetic payment data in which money
goes round a directed cycle, and a single pass-through account inserted into every laundering
transfer removes even that gain.

| Study | Data | Does topology add to the usual predictors? |
|---|---|---|
| [**1. Markets**](https://eliaboutorabi.github.io/phifa/markets/) | Index returns, 1992–2026, in ten universes | **No.** The landscape norm is a picture of covariance and tails. |
| [**2. Accounting fraud**](https://eliaboutorabi.github.io/phifa/fraud/) | AAER benchmark, 146,045 firm-years | **No.** The Ball Mapper map is a picture of a linear score. |
| [**3. Corporate failure**](https://eliaboutorabi.github.io/phifa/bankruptcy/) | Taiwanese bankruptcies, 6,819 firms | **No.** A linear score explains where failure gathers. |
| [**4. A payment network**](https://eliaboutorabi.github.io/phifa/network/) | Elliptic Bitcoin graph, 203,769 transactions | **No.** Informative alone, redundant given the transaction’s features. |
| [**5. Laundering rings**](https://eliaboutorabi.github.io/phifa/laundering/) | TransXion and AMLworld, synthetic | **Yes, where money goes round,** until a pass-through account is inserted. |

<details open>
<summary><b>Study by study</b></summary>

- **Markets.** Do persistence landscapes of return windows (Gidea and Katz, 2018) carry information
  beyond volatility, correlation and tails? The data are US index returns and VIX, 1992–2026, and
  nine more universes: regional indices, sector funds, large caps, a cross-asset block,
  cryptocurrencies and two delay embeddings. Against *elliptical twins*, clouds with the window’s
  covariance and radial law and nothing else, the calibrated landscape norm stays within range in
  six of ten markets and falls short in four (fewer loops, never significantly more). Gaussian twins
  mistake heavy tails for missing topology in 8–43% of windows. The pre-crash trends of Gidea and
  Katz replicate, but trends as strong are common at ordinary dates; before 46 drawdowns the trend
  test fires about as often as chance, and out of sample the norm adds nothing to VIX.
- **Accounting fraud.** On the AAER misstatement benchmark of Bao et al. (2020), Ball Mapper shows
  misstatement concentrated far beyond what label permutations produce, but shuffling labels within
  bins of a linear score reproduces all of it. Local topology adds nothing to raw accounting items
  out of time. On these rarer events the power of the score test is likely lower than in Study 3,
  and unmeasured.
- **Corporate failure.** On 6,819 Taiwanese firms, failure is strongly localised in ratio space, and
  a linear score explains the localisation. At this sample size the test would usually find a strong
  pocket of risk, though rarely a moderate one. Local topology adds nothing under repeated
  cross-validation.
- **A payment network.** On the Elliptic Bitcoin graph (Weber et al., 2019), the topology of a
  transaction’s neighbourhood predicts illicit activity on its own, mostly through feature distances
  along its edges rather than homology, and adds nothing to the transaction’s own features. Static
  graph convolutional networks do no better than trees, and every model that uses the transaction
  features fails after a dark market shuts down. Illicit transactions sit *near* fewer cycles, not
  *on* fewer.
- **Laundering rings.** On two synthetic payment benchmarks with labelled laundering, TransXion
  (3.0 million transfers) and IBM AMLworld HI-Small (5.1 million), exact cycles, Hodge circulation
  and strongly connected components add +0.106 average precision on TransXion’s laundering that
  lies on a directed cycle and +0.214 on AMLworld’s (95% intervals 0.052–0.184 and 0.042–0.363),
  and nothing on a degree-preserving rewired graph. Over all laundering the gain is a few points
  (+0.014 on TransXion, an interval that includes zero; +0.027 on AMLworld, 0.012–0.047), much of it
  from round trips between two accounts. A pass-through account inserted into every laundering
  transfer removes the gain on cyclic laundering on both benchmarks; what AMLworld keeps (+0.022) is
  earned on laundering that is not on a cycle.

</details>

### What changed along the way

Negative results invite the suspicion that the code is wrong, so the project audited itself.

- **Audit of Studies 1–4** ([`docs/audit.md`](docs/audit.md)). Every committed result was rebuilt
  from raw data with empty caches, and the fair-chance experiments (stronger learners, other spaces
  and summaries) found no robust gain from topology. No bug turned a negative result into a positive
  one, but several claims were too strong and are corrected: the dot-com trend of Gidea and Katz
  *does* replicate under their protocol, though not against a placebo; part of the “fewer loops”
  finding was a bias of the twin test itself, now calibrated; the standalone signal of Study 4’s
  topology block is edge-length geometry, not homology; and the linear-score null needs a monotone link.
- **A withdrawn claim** ([`docs/review_round3.md`](docs/review_round3.md)). An earlier version said
  that the length-free topology features (the Hodge shares and the same-component flag) keep a gain
  on AMLworld when a pass-through account is inserted into every laundering transfer. Split by
  feature and by stratum ([`results/aml_lenfree.json`](results/aml_lenfree.json)), no topology set
  keeps its gain on the laundering that goes round, on either benchmark. The paper and the site now
  say so.

## What is here

- **Paper.** *What Does Topology Add? A Critical Review of Topological Data Analysis in Finance and
  Accounting, with Five Null-Calibrated Case Studies.* The review, three elementary results on
  landscape norms, the five studies, seven validation standards and a research agenda.
  [PDF](https://eliaboutorabi.github.io/phifa/paper/phifa-paper.pdf) · source in [`paper/`](paper/)
- **Methods note.** *Is It the Shape or the Score? A Linear-Score Null for Outcome Maps Built with
  Mapper and Ball Mapper.* Why label permutations are the wrong null for outcome maps, a null that
  permutes labels within bins of a cross-fitted linear score, and its size and power by simulation.
  [PDF](https://eliaboutorabi.github.io/phifa/paper/phifa-methods-note.pdf) · source in
  [`paper/methods-note/`](paper/methods-note/)
- **Literature review.** TDA in markets, corporate finance, credit, accounting, surveillance and
  blockchains. The paper cites 97 references, each checked against its Crossref or arXiv record or
  landing page ([`paper/refs/`](paper/refs/)). [`docs/review.md`](docs/review.md) ·
  [on the site](https://eliaboutorabi.github.io/phifa/review/)
- **Website.** A page per study with live figures, a
  [ten-chapter tutorial](https://eliaboutorabi.github.io/phifa/tutorial/) on everything the paper
  assumes, from point clouds to graph cycles, a [playground](https://eliaboutorabi.github.io/phifa/primer/),
  and a [laundering-ring playground](https://eliaboutorabi.github.io/phifa/laundering/) that recomputes
  Study 5’s features as you plant rings. Day and night themes.
- **Persistence engine.** Vietoris–Rips H0/H1 persistence, landscapes and Ball Mapper in
  dependency-free TypeScript ([`src/lib/tda/`](src/lib/tda/)). It agrees with Ripser to within
  single-precision rounding on 200 random clouds, and its tests compare it with ripser.py fixtures.
- **Video.** An 18-minute narrated tour: [the tools](https://youtu.be/BdMKvffQpOU?t=47),
  [markets](https://youtu.be/BdMKvffQpOU?t=192), [fraud and failure](https://youtu.be/BdMKvffQpOU?t=366),
  [payment networks](https://youtu.be/BdMKvffQpOU?t=571),
  [laundering rings](https://youtu.be/BdMKvffQpOU?t=725) and
  [what it means](https://youtu.be/BdMKvffQpOU?t=973).

<p align="center">
  <a href="https://eliaboutorabi.github.io/phifa/"><img src=".github/readme/site-home.jpg" width="49%" alt="The landing page of the companion website: two loops are born and filled in as the radius grows."></a>
  <a href="https://eliaboutorabi.github.io/phifa/laundering/"><img src=".github/readme/site-rings.jpg" width="49%" alt="The laundering-ring playground: a planted ring in a toy payment window, with the transfers each detector flags."></a>
</p>

### Seven validation standards

The paper distils seven minimum standards for empirical work on topology in finance and accounting:
(1) a null that matches the claim, such as elliptical twins for “shape beyond covariance”;
(2) second-moment controls reported alongside any norm; (3) strict causality, with only past data
in thresholds, standardisation and fitted models; (4) placebo calibration of trend statistics;
(5) simple and geometric baselines, so that topology is not credited with what geometry does;
(6) parameter transparency; and (7) published benchmark protocols followed exactly.

## Repository layout

```
analysis/      Python pipeline: one script per step, writing results/ and paper figures
results/       machine-readable results (JSON, CSV), read by the paper and the site
paper/         the paper (main.tex, sections/, generated tables/, figures/),
               methods-note/, refs/ (citation checks), ARXIV.md, SUBMISSION.md
docs/          review.md (literature review), audit.md, review_round3.md
src/lib/tda/   the TypeScript persistence engine and its tests
src/lib/aml/   Study 5 in the browser, tested against fixtures from the Python code
src/routes/    the website: landing page, five studies, tutorial, playground, paper
static/        the paper PDFs, compact data extracts for the demos, video posters
scripts/       review_to_svx.py (docs/review.md to the /review page), engine checks
ref/           the three AI-assisted literature scans the review started from
```

[`AGENTS.md`](AGENTS.md) describes the code, the conventions and the design system in detail.

## Reproduce

You need Node 22 and npm for the website, Python 3 (tested with 3.13) for the analysis, and TeX Live
with REVTeX 4.2 for the paper. All data are downloaded by scripts into `data/`, which git ignores.

### The website

```sh
npm ci
npm run dev                        # http://localhost:5173
npx vitest run --project server    # unit tests: engine vs ripser.py, Study 5, tutorial
npm run check                      # svelte-check
BASE_PATH=/phifa npm run build     # the static site, as deployed to GitHub Pages
```

Every push to `main` builds the site and deploys it to GitHub Pages
([`.github/workflows/pages.yml`](.github/workflows/pages.yml)).

### The studies

Run the scripts from `analysis/`, in the order below. Each writes its numbers to `results/` (and,
where it draws one, its figure to `paper/figures/`); `make_tables.py` turns the results into the
paper’s tables.

```sh
cd analysis
pip install -r requirements.txt
python3 download_data.py     # index prices, AAER panel, Taiwanese data, Elliptic graph
```

<details>
<summary><b>Study 1: markets</b></summary>

```sh
python3 markets_compute.py 50 40          # also 30 and 100, for robustness
python3 markets_panel.py download         # prices for the ten universes
python3 markets_panel.py                  # Gaussian, exact and elliptical twins
python3 markets_analysis.py               # after the panel: its figures read the panel
python3 markets_panel_analysis.py
python3 markets_twin_calibration.py 400   # calibrates the elliptical-twin test
python3 markets_twin_calibration.py --compare
python3 gaussian_phi.py
```
</details>

<details>
<summary><b>Studies 2 and 3: fraud and failure, and the linear-score null</b></summary>

```sh
python3 fraud_features.py && python3 fraud_analysis.py
python3 fraud_cluster_ci.py               # firm-clustered intervals
python3 fraud_cluster_ci.py --firm        # the same for the firm-level recode
python3 fraud_protocol_check.py           # learner sizes, serial-fraud recode counts
python3 fraud_topballs_null.py
python3 fraud_topballs_null.py --firm     # nulls that move whole firms
python3 bankruptcy.py
python3 bankruptcy.py --inductive         # features from training folds only
python3 taiwan_power.py 200 200           # power of the score null at Taiwan's size
python3 linear_null.py                    # Ball Mapper maps against a linear-score null
python3 linear_null.py --connected taiwan # Moran's I without isolated balls
python3 linear_null.py --connected aaer
python3 ballmapper_figures.py
python3 -c "import score_null_sim as s; s.main(200)"   # methods-note simulation
```
</details>

<details>
<summary><b>Study 4: a payment network</b></summary>

```sh
python3 elliptic_features.py
python3 elliptic_analysis.py
python3 elliptic_analysis.py --matched    # H0 summaries vs the same edge-length summaries
python3 elliptic_web.py                   # data for the site
```
</details>

<details>
<summary><b>Study 5: laundering rings</b></summary>

```sh
python3 aml_download.py      # TransXion and AMLworld HI-Small, checked by SHA-256
for d in transxion amlworld; do
  python3 aml_features.py $d
  python3 aml_features.py $d --variant rewire   # degree-preserving null
  python3 aml_features.py $d --variant split    # pass-through account in every hop
  python3 aml_features.py $d --mode centered    # transductive protocol
done
python3 aml_verify.py        # unit tests, brute-force recount, planted rings
for d in transxion amlworld; do
  AML_SEEDS=3 python3 aml_models.py $d \
    --only ladder,strata,hp,null,stress,centered,ens,pair,lenfree
  python3 aml_models.py $d --only overlap       # shared account pairs
done
python3 aml_report.py        # assembles results/aml.json and the figure
python3 aml_web.py           # fixtures for the browser's feature code
```
</details>

Every plotting script also takes `--figure`, which redraws its figure from `results/` (or a cached
input) without recomputing.

### The paper

```sh
python3 analysis/make_tables.py                # tables from results/
cd paper && latexmk -pdf main.tex              # paper/main.pdf, 39 pages
cp main.pdf ../static/paper/phifa-paper.pdf    # the PDF the site serves
cd methods-note && latexmk -pdf main.tex       # the methods note, 6 pages
cp main.pdf ../../static/paper/phifa-methods-note.pdf
```

On Debian or Ubuntu, these packages are enough to build both:

```sh
sudo apt-get install latexmk texlive-latex-extra texlive-publishers texlive-fonts-extra \
  texlive-fonts-recommended texlive-science texlive-plain-generic tex-gyre
```

## Data

The raw data are not redistributed: the scripts download them from their sources. The site ships
small derived extracts for its demos in [`static/data/`](static/data/) (daily returns of four US
indices, five ratios of the 6,819 Taiwanese firms with their labels, 96 Elliptic ego graphs and an
aggregated AAER Ball Mapper graph); they stay under the terms of their sources.

| Data | Study | Source | Terms |
|---|---|---|---|
| Daily prices of indices, sector funds, stocks, cross-asset funds and cryptocurrencies | 1 | Yahoo Finance chart endpoint ([`download_data.py`](analysis/download_data.py), [`markets_panel.py`](analysis/markets_panel.py)) | Yahoo’s terms of service |
| AAER misstatement panel, 1990–2014 | 2 | Bao, Ke, Li, Yu and Zhang (2020), [JarFraud/FraudDetection](https://github.com/JarFraud/FraudDetection); built from Compustat | No licence stated; the authors ask users to cite the paper |
| Taiwanese bankruptcy prediction | 3 | [UCI Machine Learning Repository](https://archive.ics.uci.edu/dataset/572/taiwanese+bankruptcy+prediction) (doi:10.24432/C5004D) | CC BY 4.0 |
| Elliptic Bitcoin transaction graph | 4 | Weber et al. (2019), released by Elliptic on Kaggle; downloaded from the PyTorch Geometric mirror | Set by Elliptic; no licence is stated on its announcement pages |
| TransXion | 5 | Chen et al. (2026), [chaos-max/TransXion](https://github.com/chaos-max/TransXion) | MIT for the generator code; no licence stated for the data |
| AMLworld HI-Small | 5 | Altman et al. (2023), [IBM/AML-Data](https://github.com/IBM/AML-Data); downloaded from a public mirror and checked against the official size | CDLA-Sharing-1.0 |

## Citation

If you use this work, please cite the paper. GitHub’s “Cite this repository” button reads
[`CITATION.cff`](CITATION.cff).

```bibtex
@misc{aboutorabi2026topology,
  author       = {Aboutorabi, Elham},
  title        = {What Does Topology Add? {A} Critical Review of Topological Data Analysis
                  in Finance and Accounting, with Five Null-Calibrated Case Studies},
  year         = {2026},
  month        = dec,
  howpublished = {Working paper},
  url          = {https://eliaboutorabi.github.io/phifa/paper/phifa-paper.pdf}
}

@misc{aboutorabi2026shape,
  author       = {Aboutorabi, Elham},
  title        = {Is It the Shape or the Score? {A} Linear-Score Null for Outcome Maps
                  Built with {Mapper} and {Ball Mapper}},
  year         = {2026},
  month        = dec,
  howpublished = {Methods note},
  url          = {https://eliaboutorabi.github.io/phifa/paper/phifa-methods-note.pdf}
}
```

## How this was made

The literature search was assisted by three AI deep-research tools, whose scans are in
[`ref/`](ref/), and the analysis and drafting by an AI coding assistant. Every reference was then
checked against its Crossref or arXiv record or landing page, every number is produced by the
scripts here, and the code and methods were audited ([`docs/audit.md`](docs/audit.md)).

## Licence

- **Code** (the analysis pipeline, the engine, the website’s source): [Apache License 2.0](LICENSE).
- **Text and figures** (the paper, the methods note, the literature review, the documents in
  `docs/`, the figures and the website’s written content): [Creative Commons Attribution 4.0
  International](LICENSE-CC-BY-4.0).
- **Data** keep the terms of their sources (see [Data](#data)).

Copyright © 2026 Elham Aboutorabi. See [`NOTICE`](NOTICE).
