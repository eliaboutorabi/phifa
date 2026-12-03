---
title: 'Topological Data Analysis in Finance and Accounting: A Critical Review'
subtitle: 'State of the art, what has been deployed, and where the open problems are'
date: 'December 2026'
bibliography: ../paper/refs/refs.csl.json
---

# Topological Data Analysis in Finance and Accounting: A Critical Review

*State of the art, what has been deployed, and where the open problems are.*
*Backbone document for the phifa research programme, December 2026.*

## Abstract

Topological data analysis (TDA) summarises the *shape* of data: how points cluster, connect and enclose holes as one looks at them across scales. In finance it has grown from a single, widely cited demonstration that persistence-landscape norms of equity-index returns rise ahead of the 2000 and 2008 crashes [@gidea2018] into a small but active literature spanning crash warning, volatility forecasting, portfolio construction, credit, blockchain forensics and corporate distress. In accounting proper it is close to absent. This review organises that literature around one question: **what does topology tell us that covariance, volatility and ordinary machine learning do not?** We find three things. First, the market-crash strand is the most developed but also the most entangled with second-moment information; the papers that test against volatility, uncertainty and surrogate nulls report a signal that is real but partly redundant [@aromi2021; @rudkin2023uncertainty; @akingbade2026], and the one strictly causal evaluation we found reports a modest F1 of about 0.5 [@guritanu2025]. Second, TDA has been most convincing where the data are genuinely relational (transaction graphs) or where it is used for exploratory mapping (Ball Mapper of firm ratios), and least convincing as a drop-in feature for tabular prediction. Third, the accounting white space (financial statements, enforcement actions, ledgers and audit) is real: we found no peer-reviewed study that applies persistent homology to the public AAER fraud benchmark [@bao2020] or to general-ledger networks. We close with validation standards and a ranked research agenda. Every reference in this document was checked against Crossref or arXiv metadata.

## 1. Why topology, and how this review was built

Financial data are high-dimensional, heavy-tailed, non-stationary and often relational. Standard summaries (means, covariances, factor loadings, cluster labels) compress them in ways that can hide structure: non-monotone relationships between ratios and outcomes, small pockets of distress inside a broad "danger zone", or cycles in a payment network. TDA offers a vocabulary for such structure that is coordinate-free, multiscale and provably stable under small perturbations of the data [@cohensteiner2007; @chazal2014]. Its two workhorses are **persistent homology**, which tracks connected components ($H_0$), loops ($H_1$) and voids ($H_2$) across a filtration [@edelsbrunner2002; @zomorodian2005], and **Mapper**-type graphs, which give a combinatorial sketch of a point cloud [@singh2007; @dlotko2019ballmapper]. Accessible introductions are @carlsson2009, @ghrist2008, @chazal2021 and the computational roadmap of @otter2017.

**Method.** This review synthesises three independent AI-assisted literature scans (produced with Claude, ChatGPT and Gemini deep-research tools), reconciled by hand. We kept a work only if its bibliographic record could be retrieved from Crossref (by DOI) or arXiv (by identifier); three items not registered with either (the Mapper paper, a UCI dataset and a GitHub data repository) were checked against their primary landing pages. Where a claim below rests on a specific number, it is taken from the source's own abstract. Recent arXiv preprints (2025–2026) are flagged as such; they have not necessarily been peer reviewed.

**A terminology trap.** In accounting, "topological" often means something else: the map topology of self-organising maps [@huang2014], phase-space maps from chaos theory, or plain graph structure. We count a paper as TDA only if it computes persistent homology, Mapper/Ball Mapper, or a closely related algebraic-topological invariant such as a combinatorial Hodge decomposition [@jiang2011hodge].

## 2. A compact primer

### 2.1 From data to persistence diagrams

Given a finite point cloud $X$ with a metric, the **Vietoris–Rips complex** $\mathrm{VR}_\varepsilon(X)$ contains a simplex for every set of points with pairwise distances at most $\varepsilon$. As $\varepsilon$ grows we obtain a nested **filtration**. Each homological feature is *born* at some scale $b$ and *dies* at a scale $d$; the multiset of pairs $(b,d)$ is the **persistence diagram** (equivalently a **barcode**). Points far from the diagonal are robust features; points near it are sampling noise. The stability theorem bounds the bottleneck distance between diagrams by the perturbation of the input [@cohensteiner2007], and this extends to Rips complexes of metric spaces [@chazal2014]. Confidence sets that separate signal from noise exist [@fasy2014]. Fast software (Ripser, @bauer2021; ripser.py, @tralie2018; GUDHI, @maria2014; giotto-tda, @tauzin2021) makes sliding-window computation routine.

**Time series** enter in two ways: a multivariate window is itself a point cloud (as in @gidea2018), or a univariate series is lifted by a delay (Takens) embedding [@takens1981; @perea2015]. **Networks** of assets enter through a correlation-based distance such as $\sqrt{2(1-\rho_{ij})}$ [@mantegna1999], on which a Rips filtration is run [@gidea2017].

### 2.2 Turning diagrams into numbers

Statistics and machine learning need vectors. The main options are:

- **Persistence landscapes** [@bubenik2015], a sequence of piecewise-linear functions $\lambda_k$ that live in a Banach space, have means, and obey a law of large numbers and a central limit theorem; their $L^p$ norms are the most used scalar in finance. Software: @bubenik2017toolbox.
- **Persistence images** [@adams2017], a stable finite-dimensional rasterisation.
- **Simple statistics**: total and maximal persistence, counts, and **persistence entropy**. A large benchmark of thirteen vectorisations found that such simple summaries are often competitive with more elaborate ones [@ali2023], so they should always be reported as baselines.
- **Learned layers** such as PersLay [@carriere2020perslay] and TOGL [@horn2022togl]; see @hensel2021 for a survey of topological machine learning.

*An identity worth knowing.* Pointwise in $t$, the landscape layers $\lambda_1(t)\ge\lambda_2(t)\ge\dots$ are just the tent functions of the diagram's points sorted by height. Hence, summing over **all** layers,

$$\|\lambda\|_p^p=\sum_k\int\lambda_k(t)^p\,dt=\sum_i\frac{2\,h_i^{p+1}}{p+1},\qquad h_i=\tfrac{d_i-b_i}{2}.$$

So the full-landscape $L^1$ norm is a quarter of the sum of squared lifetimes, and the $L^2$ norm is the cube root of a sum of cubed lifetimes, up to constants. Landscape norms are therefore *power sums of persistence*: they weight long bars more than total persistence does, but they carry no information beyond the lifetimes. Scaling the cloud by $c$ multiplies every lifetime by $c$, so $\|\lambda\|_1$ scales as $c^2$. This makes their sensitivity to volatility, discussed below, almost automatic. (We verified the identity numerically against direct integration; it appears to be folklore but is rarely stated in the finance papers.)

### 2.3 Mapper and Ball Mapper

**Mapper** [@singh2007] projects data through a "lens" function, covers the lens range with overlapping intervals, clusters each pre-image, and joins clusters that share points. Its output depends on the lens, cover and clusterer; @carriere2018mapper give statistical guidance on parameters. **Ball Mapper** [@dlotko2019ballmapper] replaces lens and clustering by a single radius $\varepsilon$: a greedy $\varepsilon$-net of the cloud gives one node per ball, with edges between balls that share points. Its single parameter and transparency have made it the tool of choice in the finance and economics papers of Dłotko, Qiu and Rudkin [@dlotko2022bmfinance; @dlotko2019macro], now also available in Stata [@ballmapperstata]. A broad review of Mapper applications to 2025 is @mapperreview2025.

### 2.4 Beyond one-parameter Rips

Flows of money are directed, signed and time-stamped. Relevant extensions include zigzag persistence for evolving graphs (used in Z-GCNETs, @chen2021zgcnets), clique persistence on multilayer networks [@oforiboateng2021], and combinatorial Hodge theory, which splits any edge flow into a gradient part (a potential, i.e. upstream–downstream hierarchy), a locally cyclic part and a globally circulating (harmonic) part tied to $H_1$ [@jiang2011hodge]. Hodge decomposition has already been applied to real inter-firm bank transfers [@fujiwara2021] and to the XRP ledger [@ikeda2023].

## 3. Financial markets

### 3.1 Crash and regime warning: the founding strand

@gidea2018 built a 4-dimensional point cloud from daily log-returns of the S&P 500, DJIA, NASDAQ Composite and Russell 2000, slid a window along it, and tracked the $L^p$ norms of $H_1$ persistence landscapes. In their words, the average low-frequency spectral density of the norm series "demonstrates a strong rising trend for 250 trading days prior to either dotcom crash on 03/10/2000, or to the Lehman bankruptcy on 09/15/2008". The template (sliding window → Rips → $H_1$ landscape norm → trend statistic) dominates the field.

Extensions followed quickly: correlation networks of stocks before 2007–2008 [@gidea2017]; cryptocurrencies before the January 2018 crash [@gidea2020]; a time-resolved variant [@katz2021]; combinations with critical-slowing-down indicators across US, Singapore and Malaysia [@ismail2022; cf. @scheffer2009]; the 2010 Flash Crash at intraday frequency [@kim2021flash]; Betti numbers, Euler characteristic and persistent entropy of correlation complexes in Singapore and Taiwan [@yen2021]; individual-stock persistence measures across several historical downturns [@valdivia2023]; change-point detection on 26 stocks over 12 years [@yao2025]; and crypto-market topology as a lead indicator for traditional markets [@song2025]. On the theory side, @akingbade2024 argue that whenever a log-periodic power-law singularity (LPPLS) bubble model fits the data, TDA should generate early warnings, which gives a mechanism for when a signal ought to appear.

### 3.2 The critique strand: is it just volatility?

The central question for any market TDA indicator is whether it adds information beyond scale and correlation. Four lines of work bear on it.

- **Theory of scaling.** @aromi2021 study how topological features of multivariate distributions depend on the covariance matrix. Combined with the identity in §2.2, a pure volatility expansion inflates landscape norms mechanically, while rising correlation collapses the cloud towards a line and can reduce $H_1$ features.
- **Regression evidence.** @rudkin2023uncertainty find that market persistence norms help explain financial uncertainty and that "volatility is insignificant in the determination of norms when uncertainty enters the regression", suggesting norms capture something beyond volatility.
- **Same moments, different shapes.** @dlotko2023datasaurus show that clouds with identical covariance and correlation can have very different persistence norms (the Datasaurus examples), and warn users to check the distribution of the point clouds behind the norms.
- **Null models.** @akingbade2026 compute $L^1$ landscape norms from delay embeddings of Bitcoin and S&P 500 returns and test them against shuffle and phase-randomised surrogates [@theiler1992]. The norm "co-moves strongly with stochastic volatility during periods of market stress", yet the surrogate tests reject both nulls, indicating temporal organisation beyond marginal distributions and linear correlation.

Evaluation practice is the weakest link. Most studies inspect a handful of known crashes in sample, choose window, embedding and norm after seeing the data, and set alarm thresholds on the full sample. @guritanu2025 is the clearest attempt at a strictly causal evaluation: on the same four US indices over 1999–2021, a causal decision rule on the landscape $L^2$ norm reached an F1 of about 0.50 with an average lead of about 34 days, anticipating two of four canonical crises and flagging 2008 contemporaneously. That is a respectable result, but it is far from the visual impression given by in-sample figures.

**Our reading.** The robust fact is that the topological complexity of return clouds rises in stressed regimes. Whether it *leads* crashes out of sample, and whether it adds to volatility, VIX and correlation, remains open. Our own Study 1 (in the companion paper) tests exactly this, with covariance-matched Gaussian nulls and out-of-sample comparisons.

### 3.3 Volatility forecasting and turbulence indices

@souto2023 introduces "topological tail dependence" and reports that persistence-based features improve realised-volatility forecasts in turbulent periods; @souto2024 extends this from indices to individual stocks, and @souto2024fintda releases the FinTDA Python package. @baitinger2021 build a persistent-homology turbulence index and compare it with established turbulence measures in a forecasting setting (cf. the Mahalanobis turbulence of @kritzman2010 and the absorption ratio of @kritzman2011). @ruizortiz2022 propose a related index tested on S&P 500, Russell 2000, S&P/BMV IPC and Nikkei 225 around the Black Monday, dot-com, 2007–08 and COVID-19 crashes. These papers compare against HAR-type benchmarks [@corsi2009] or classical turbulence measures, which is the right comparison; forecast-comparison tests such as @diebold1995 should be standard.

### 3.4 Portfolio construction

A coherent programme by Goel and co-authors embeds persistent homology in asset selection and optimisation: enhanced indexing from persistence norms [@goel2020]; sparse index tracking in which landscape-based asset risk sets the regularisation weights, validated against Elastic-Net and SLOPE on 23 years of S&P 500 data [@goel2026omega]; clustering-based stock selection with new time-aware distances between diagrams and landscapes [@goel2025qf]; and a "topological risk" portfolio that minimises the variation of each asset's landscape norm, compared with seven classical optimisation models [@goel2026ptr, preprint]. In the practitioner literature, @edelsbrunner2026jpm present a topological view of markets "as shapes with hidden structure" in *The Journal of Portfolio Management*, a sign that the ideas have reached asset-management audiences; related geometric work uses Ricci curvature as a fragility indicator [@sandhu2016]. A recent preprint couples "mixup barcodes" with a moving-average trading rule; its abstract reports Sharpe ratios at embedding settings chosen by maximising **in-sample** Sharpe over a 72-point grid [@sharma2026mixup], which illustrates both the promise and the overfitting risk of the area.

### 3.5 Cryptocurrency markets and other asset classes

@rudkin2023crypto relate persistence norms of cryptocurrency returns to volatility, connectedness and crashes; @arvanitis2024 compare persistent homology with econometric bubble timestamping (Phillips–Shi–Yu) on Bitcoin, Ethereum, Ripple and Litecoin and find suggestive evidence. @majumdar2020 use topological features of delay embeddings to cluster and classify stock-return series by sector.

## 4. Firms, credit and accounting

### 4.1 Ball Mapper of corporate data

The closest high-quality work to accounting uses Ball Mapper on firm ratios. @qiu2020 place US firms in the five-dimensional space of Altman's Z-score predictors [@altman1968] and find that "failing firms are not often neighbours"; lenders "may find opportunity amongst subsets of firms that are traditionally considered to be in danger of bankruptcy but actually sit in characteristic spaces where failure has not occurred". @dlotko2024ejf apply the same lens to seven common financial ratios and stock returns and find the relationships "seldom monotonic". Both are visual and exploratory rather than predictive, which is the gap our Study 3 addresses quantitatively.

### 4.2 Credit scoring and bank ratings

@cooper2022 add persistent-homology features of borrower neighbourhoods to credit models on Lending Club data and present them as preliminary findings. @charmpi2025 build a credit-scoring approach from Ball Mapper neighbourhoods ("Mapping Borrowers' Data"). @liu2025htgnn (preprint) use persistent homology of bank financial statements to construct a bank–bank network, combine it with a lending network in a heterogeneous graph neural network, and report improved credit-rating prediction on a global dataset.

### 4.3 Accounting fraud, audit and ledgers

**The benchmark nobody has touched topologically.** @bao2020 assembled 146,045 Compustat firm-years (fiscal years 1990–2014 in the released file) with SEC AAER-based misstatement labels and 28 raw accounting items, released them publicly [@jarfraudrepo], and showed that an ensemble learner (RUSBoost, @seiffert2010) on raw items outperforms the ratio-based logistic model of @dechow2011. The study prescribes an out-of-time protocol (train up to year $t-2$, test on $t$) and a treatment of *serial fraud*: training firm-years belonging to the same AAER case as a test-year fraud are recoded to zero. This treatment turned out to matter. @walker2021 showed that, in the data behind the published results, some serial-fraud cases carried modified case identifiers, so their training years were not recoded and the model could "recognise" firms it had already seen; with the original identifiers the number of correctly flagged frauds fell substantially. The authors published an erratum [@bao2022erratum], whose characterisation Walker disputes [@walker2022]. The lesson for any new method is simple: report the serial-fraud rule exactly, and check results under a stricter firm-level rule. We found no paper applying persistent homology or Mapper to this benchmark.

**Ledgers and journal entries.** @liang2023 formalises double-entry bookkeeping as graphs and reviews pattern-recognition and anomaly-detection methods on real corporate journal entries. Deep autoencoders flag anomalous journal entries in real ERP data [@schreyer2017]. Neither uses persistent homology, but both supply the natural substrate: cycles in a posting graph are exactly what $H_1$ and Hodge decompositions measure. @fujiwara2021 apply the Hodge decomposition to every transfer in a Japanese regional bank and find that the Hodge potential of an account tracks its position in the network's upstream–downstream ("walnut") structure.

**Non-TDA "topology".** @huang2014 extract "topological patterns" for fraudulent financial reporting with growing hierarchical self-organising maps; this is useful prior work on Taiwanese reporting fraud but is not persistent homology.

### 4.4 Surveillance and banking anomalies

@goel2026insider use Mapper, validated by persistent homology, to identify investors who trade opportunistically on insider information, with a deliberately conservative design to limit false positives. @barberi2025 (preprint) combine Mapper and persistent homology for unsupervised anomaly detection and customer segmentation in banking data.

## 5. Blockchain and financial crime

Public blockchains are the most naturally topological financial data: the whole transaction graph is observable. Akcora, Gel, Kantarcioglu and co-authors built the core of this strand: graph "chainlets" for Bitcoin price prediction [@akcora2018]; Betti-number features of the transaction graph that predict Bitcoin price dynamics better than degree-based features [@abay2019]; topology and functional data depth on Ethereum token networks [@li2020eth]; Mapper-based detection of ransomware payments, including families with no prior records [@akcora2020heist]; and stacked persistence diagrams for anomaly detection in multilayer Ethereum and Ripple networks [@oforiboateng2021]. Zigzag persistence images inside time-aware graph convolutional networks outperformed 13 state-of-the-art methods on four time-series datasets, including Ethereum token prices [@chen2021zgcnets]. The Elliptic dataset ("over 200K Bitcoin transactions (nodes), 234K directed payment flows (edges), and 166 node features", @weber2019) and Elliptic2 (122K labelled subgraphs in a background graph of 49M clusters and 196M edges, framed explicitly as learning the "shapes" of money laundering, @bellei2024) are the standard labelled resources. To our knowledge, subgraph-level persistent homology on Elliptic2 is still open.

**Assessment.** This is the strand where topology most clearly works as a feature-engineering layer, because the objects are graphs with genuine cycles and flows. Reported gains, however, are usually against simple baselines; comparisons with modern temporal graph neural networks on identical splits are scarce.

## 6. What has actually been deployed?

The honest answer is: **open-source tooling, research prototypes and practitioner frameworks, but very little documented production use.**

- *Software* is mature: Ripser and ripser.py [@bauer2021; @tralie2018], GUDHI [@maria2014], giotto-tda [@tauzin2021], persistence-landscape toolboxes [@bubenik2017toolbox], FinTDA for finance [@souto2024fintda] and Ball Mapper in R, Python and Stata [@ballmapperstata].
- *Practitioner channels* have opened: a two-part framework in *The Journal of Portfolio Management* [@edelsbrunner2026jpm] and credit-scoring work in *The Journal of Financial Data Science* [@charmpi2025].
- *Surveillance and AML* are the most plausible production settings (insider-trading surveillance, @goel2026insider; ransomware and laundering detection on blockchains, @akcora2020heist; @bellei2024), and Elliptic2 was released by a blockchain-analytics company with academic partners.

We found no peer-reviewed account of a production deployment with reported live performance. Claims of industrial use circulate in grey literature but could not be verified to the standard used here, so we do not repeat them.

## 7. Public datasets

| Domain | Dataset | Size and labels | Notes |
|---|---|---|---|
| Equity indices | Daily S&P 500, DJIA, NASDAQ, Russell 2000, VIX (e.g. Yahoo Finance) | 1990s–present | Gidea–Katz replication; vendor terms restrict redistribution of raw prices |
| Accounting fraud | Bao et al. JAR panel [@bao2020; @jarfraudrepo] | 146,045 firm-years, AAER labels, 28 raw items, 14 ratios | Use the serial-fraud protocol; out-of-time splits |
| Bankruptcy | UCI Taiwanese Bankruptcy [@ucitaiwan; @liang2016] | 6,819 firms, 95 ratios, 220 bankrupt, no missing values | CC BY 4.0; no time stamps per firm |
| Bitcoin AML | Elliptic [@weber2019], Elliptic2 [@bellei2024] | 200K+ nodes / 122K labelled subgraphs | Use temporal splits |
| Financial statements | SEC Financial Statement Data Sets (XBRL) | all US filers since 2009 | Taxonomy harmonisation needed |
| Enforcement | SEC Accounting and Auditing Enforcement Releases | label source | Enforcement dates lag misconduct; avoid look-ahead |

## 8. Validation standards for topological finance

From the critiques above and from our own experiments we recommend the following as minimum practice.

1. **Null models matched to the claim.** If the claim is "shape beyond covariance", compare against Gaussian clouds with the same covariance. If the claim is "temporal organisation", use shuffle and phase-randomised surrogates [@theiler1992; @akingbade2026]. Note that for a multivariate window used as a point cloud, *time-shuffling within the window leaves the cloud unchanged*, so shuffle surrogates are uninformative there.
2. **Second-moment controls.** Report realised variance, average correlation, the leading-eigenvalue share and VIX alongside any norm, and test incremental value.
3. **Strict causality.** Thresholds, standardisation and model fits must use only past data [@guritanu2025]. Leave a gap equal to the forecast horizon between training and test.
4. **Placebo distributions for trend statistics.** A Kendall-$\tau$ near 1 for a rolling variance over 250 days is common at random dates because rolling statistics are persistent; compare event-time statistics with their unconditional distribution.
5. **Simple baselines.** Include persistence statistics and entropy [@ali2023], plus non-topological geometry (local density, centrality, local PCA) so that "topology" is not credited with what geometry already explains.
6. **Parameter transparency.** Pre-specify window, embedding, homological dimension and vectorisation, or tune them in nested training folds, and report sensitivity.
7. **Leakage in labelled benchmarks.** Follow the published protocol for AAER data [@bao2020; @bao2022erratum]; use temporal splits for blockchain data.

## 9. A research agenda

Ranked by our judgement of novelty times feasibility:

1. **Topology of financial statements and misstatement.** Ball Mapper and local persistent homology on the AAER benchmark and on XBRL statements, with the questions: do misstating firm-years occupy distinctive regions; does topology add out-of-time lift over raw items and ratios? (Our Study 2 is a first answer.)
2. **Null-validated, causal crash warning at scale.** Many markets, covariance-matched nulls, volatility and VIX controls, out-of-sample AUC and economic value. A clean negative result would be as valuable as a positive one. (Our Study 1.)
3. **The quantitative shape of failure.** Turn the visual Ball Mapper findings of @qiu2020 into tests (spatial autocorrelation of outcomes on the Ball Mapper graph, neighbour statistics against permutation nulls) and measure predictive lift. (Our Study 3.)
4. **Ledger and payment-flow topology.** Hodge decompositions and $H_1$ of posting graphs for round-tripping and circular transactions, using synthetic ledgers or public payment registers.
5. **Subgraph persistence for AML** on Elliptic2, compared with the GNN baselines released with the data.
6. **Explainable topological credit features** that regulators can audit.
7. **Multiparameter and zigzag persistence** for time-varying correlation networks, replacing ad hoc sliding windows.

## 10. Conclusion

Topology has earned a place in the financial data-science toolkit as a lens for *structure*: clustering and fragmentation of markets, non-monotone regions in ratio space, and cycles in transaction graphs. Its record as a *predictor* is mixed and depends on whether the data have genuine relational structure. The most valuable contributions now are careful ones: matched nulls, causal evaluation and honest incremental tests, applied in the accounting domains where topology has barely been tried.

## References
