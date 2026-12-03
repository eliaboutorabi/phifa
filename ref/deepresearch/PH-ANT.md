# Persistent Homology and Topological Data Analysis in Finance and Accounting: Literature, Datasets, Research Gaps and Interactive-App Opportunities

TDA in finance is now a real but small literature. It is mature for one use case: persistence-landscape norms of sliding windows of asset returns as crash and regime indicators. It is promising for blockchain graphs, Mapper/Ball Mapper exploration of firm characteristics, and portfolio construction. On the accounting side (financial statement fraud, earnings management, audit, XBRL) it is close to empty, and that is the best opening for new research.

## TL;DR

- **What is established:** Gidea & Katz (2018, *Physica A* 491:820–834) showed that L^p norms of persistence landscapes rise before the 2000 dot-com crash and the 2008 Lehman collapse. Dozens of follow-ups extend this to crypto, Asian markets, portfolios and bubbles. Blockchain TDA (ChainNet, BitcoinHeist, Ethereum token graphs) and Ball Mapper studies of financial ratios (Qiu, Rudkin & Dłotko) are the other two solid strands.
- **Where the gaps are:** applications to accounting proper are almost absent. That covers persistent homology on XBRL/financial-statement data, Mapper on AAER fraud firms, journal-entry topology and earnings-management detection. The finance-side crash literature also has weak statistical validation: few out-of-sample tests, few null models, and an unresolved overlap with plain volatility.
- **What to build:** the best data/tool combinations are freely available. They include SEC Financial Statement Data Sets, the Bao et al. (2020) AAER fraud dataset, UCI bankruptcy/credit datasets, Elliptic/BitcoinHeist for crypto, and giotto-tda/GUDHI/Ripser/KeplerMapper for computation. Together they support high-value interactive tools: a live "persistence landscape crash monitor", a Mapper "atlas of firms" built from XBRL, and a blockchain-topology explorer.

## Key Findings

1. **One methodological template dominates.** Most papers follow the same pipeline. Take a multivariate return series (or a delay embedding of a univariate one). Slide a window and build a Vietoris–Rips filtration on each window's point cloud. Compute H0/H1 persistence, convert it to persistence landscapes (Bubenik, JMLR 16, 2015), and track the landscape's L^1/L^2 norm over time. The crash-warning, crypto, index-tracking and "topological risk" portfolio papers all use variants of this.
2. **The signal is real but heavily entangled with volatility.** Rudkin, Qiu & Dłotko (arXiv 2110.00098) report that "volatility is insignificant in the determination of norms when uncertainty enters the regression", echoing earlier findings (Aromi et al. 2021, Leaverton et al. 2020, Katz & Biem 2021) that "neither correlation or volatility alone can explain persistence norms." Akingbade's null-validated study (arXiv 2602.00383, now in *CNSNS*, DOI 10.1016/j.cnsns.2026.110630) finds, for Bitcoin and the S&P 500, that the L1 landscape norm "co-moves strongly with stochastic volatility during periods of market stress, but the strength and form of this relationship vary over time and differ between the two markets." Valdivia's *Topological variability in financial markets* (*QFE* 7(3):391–402, doi 10.3934/QFE.2023019) finds that "the persistent homology differs among crashes and market changes", with the 2018 US–China trade-war selloff behaving differently. Treat claims of "early warning" as suggestive, not proven.
3. **Blockchain is where TDA has been most convincing as an ML feature source.** Betti-number sequences from transaction graphs improved short-horizon Bitcoin price prediction (ChainNet: "almost 40%" gain over baselines for <7-day horizons).\[1\] They also helped flag Ethereum token price anomalies and supported ransomware-address detection (BitcoinHeist), though with low precision.\[2\]\[3\]
4. **Mapper and Ball Mapper are the main "insight" tools for firm-level data.** Work from Swansea, Liverpool and Manchester shows that failing firms occupy only a small part of the Altman Z-score "distress zone".\[4\]\[5\] It also shows that relationships between financial ratios and returns are rarely monotonic.\[6\] This is the closest the literature gets to accounting data. It is visual and exploratory, not predictive.
5. **Accounting is the white space.** The only accounting-adjacent "topological" works found are of three kinds. Some use the word in a non-TDA sense: a GHSOM "topological pattern" approach to fraudulent financial reporting in Taiwan, phase-space maps in forensic accounting, and graph-theoretic "Accounting Graph Topology" for journal entries.\[7\]\[8\]\[9\] Others are generic transaction-anomaly papers. No paper was found that applies persistent homology to XBRL facts, AAER-labelled firm-years or general-ledger networks.

## Details

### 1. Crash and crisis early warning with persistent homology

**Seminal papers**

| Paper | Venue / link | What it does |
|---|---|---|
| Gidea, M. & Katz, Y. (2018). *Topological data analysis of financial time series: Landscapes of crashes* | *Physica A* 491:820–834, DOI 10.1016/j.physa.2017.09.028; arXiv https://arxiv.org/abs/1703.04385; SSRN DOI 10.2139/ssrn.2931836\[10\]\[11\] | Daily returns of S&P 500, DJIA, NASDAQ and Russell 2000 form a 4-D point cloud. L^p norms of landscapes are computed in sliding windows.\[12\]\[13\] "The average spectral density at low frequencies of the time series of Lp-norms of the persistence landscapes demonstrates a strong rising trend for 250 trading days prior to either dotcom crash on 03/10/2000, or to the Lehman bankruptcy on 09/15/2008."\[14\] |
| Gidea, M. (2017). *Topological data analysis of critical transitions in financial networks* | NetSci-X 2017, Springer Proceedings in Complexity, pp. 47–59\[15\] | Builds correlation networks of DJIA constituents and tracks distances between persistence diagrams over time. A survey reports early signs months before the 2008 peak stress.\[12\]\[16\] |
| Gidea, Goldsmith, Katz, Roldán & Shmalo (2020). *Topological recognition of critical transitions in time series of cryptocurrencies* | *Physica A* (ScienceDirect S0378437119321363); preprint via NSF PAR https://par.nsf.gov/biblio/10176880 \[17\] | Applies delay embedding, landscapes and C^1 norms, then k-means, to Bitcoin, Ethereum, Litecoin and Ripple before the January 2018 crash.\[18\] Early warnings appear for BTC, ETH and XRP. Litecoin gives a false positive.\[19\] |
| Katz, Y. & Biem, A. (2021). *Time-resolved topological data analysis of market instabilities* | *Physica A* 571:125816, DOI 10.1016/j.physa.2021.125816 (SSRN 10.2139/ssrn.3581869) | Time-resolved extension of the landscape-norm approach.\[20\] |
| Akingbade, Gidea, Manzi & Nateghi (2024). *Why topological data analysis detects financial bubbles?* | *Communications in Nonlinear Science and Numerical Simulation* 128:107665, DOI 10.1016/j.cnsns.2023.107665; arXiv https://arxiv.org/abs/2304.06877 \[21\]\[22\] | Provides a theory: "whenever the LPPLS model is fitting with the data, TDA generates early warning signals". Links landscape-norm growth to log-periodic power-law singularity bubble dynamics.\[23\] Illustrated on Bitcoin positive and negative bubbles.\[11\] |

**Follow-ups and extensions**

- **Bitcoin crashes.** Ismail et al., *Detecting Early Warning Signals of Major Financial Crashes in Bitcoin Using Persistent Homology* (IEEE Access, 2020). They find lag-1 autocorrelation and variance of L^1 norms flag the 2017 and 2019 crashes. Variance also flags 2018. Residual-based critical-slowing-down indicators give no warnings.\[24\]
- **Multi-market crises.** Ismail et al. (2022), *Early warning signals of financial crises using persistent homology*, *Physica A* 586:126459. Covers the US, Singapore and Malaysia, combining PH norms with critical-slowing-down indicators.\[25\]
- **Crypto as a lead indicator for traditional markets.** *Can topological transitions in cryptocurrency systems serve as early warning signals for extreme fluctuations in traditional markets?* (*Physica A* 657:130194, 2025). Uses high-frequency prices of ten major cryptocurrencies. The authors note that the misses are "primarily caused by sudden external events", so the method suits endogenous volatility.\[26\]\[27\]
- **Turbulence index.** *A persistent-homology-based turbulence index & some applications of TDA on financial markets* (arXiv https://arxiv.org/abs/2203.05603). A related work, *forecasting adverse financial markets regimes with persistent homology*, is in *Financial Markets and Portfolio Management* 35(3):277–308 (2021).\[19\]\[28\]
- **Extreme events.** *Identifying Extreme Events in the Stock Market: A Topological Data Analysis* (arXiv https://arxiv.org/abs/2405.16052). Uses Wasserstein distance and L^p norms, which rise abruptly during crashes. Robustness is checked with EMD/Hilbert–Huang.\[29\]
- **Change points.** *Change Point Detection in Financial Market Using Topological Data Analysis* (MDPI *Systems* 13(10):875, https://www.mdpi.com/2079-8954/13/10/875). \[30\]
- **Multivariate time-series ML.** *Topological Machine Learning for Multivariate Time Series* (arXiv https://arxiv.org/abs/1911.12082). Generalises the Gidea–Katz embedding to multivariate classification.\[31\]

**Uncertainty, volatility and validation (the critique strand)**

- **Persistence norms vs. volatility.** Rudkin, Qiu & Dłotko, *Uncertainty, volatility and the persistence norms of financial time series* (Expert Systems with Applications, 2023; arXiv https://arxiv.org/abs/2110.00098). Its highlights state that "volatility and uncertainty cannot span the persistence norms of financial markets" and that norms "recover pre-crisis values quicker than volatility". It also finds that unobserved uncertainty Granger-causes norms.\[32\] The arXiv version reports that "volatility is insignificant in the determination of norms when uncertainty enters the regression", and cautions about strong correlation between volatility and financial uncertainty when modelling norms.
- **Null-model validation.** Akingbade, *Null-Validated Topological Signatures of Financial Market Dynamics* (arXiv https://arxiv.org/abs/2602.00383; now in *CNSNS*, DOI 10.1016/j.cnsns.2026.110630), studying Bitcoin and the S&P 500. The L1 landscape norm "co-moves strongly with stochastic volatility during periods of market stress, but the strength and form of this relationship vary over time and differ between the two markets." Surrogate tests show departures from null models based on the marginal distribution and the linear spectrum. This is the most rigorous validation template to copy.
- **Heterogeneous crashes.** Valdivia (2023), *Topological variability in financial markets*, *Quantitative Finance and Economics* 7(3):391–402 (doi 10.3934/QFE.2023019), finds that "the persistent homology differs among crashes and market changes". It reports that norm growth continues after Lehman and that the 2018 trade-war crash looks different. Other persistence-diagram invariants were more indicative than the landscape norm.

**Interpretation.** The core empirical fact is robust: topological complexity of return clouds increases in stressed regimes. The evidence that it *leads* crashes in a way exploitable out of sample is thin. Most studies are in-sample, examine a handful of hand-picked crashes, and pick window length, embedding dimension and norm after seeing the data. The LPPLS theory paper helps by explaining *when* a signal should appear. The volatility-spanning and null-model papers are the right direction for anyone publishing in this area now.

### 2. Cryptocurrency and blockchain graphs (Akcora, Gel, Kantarcioglu and collaborators)

| Paper | Venue / link | Contribution |
|---|---|---|
| Akcora, Dey, Gel & Kantarcioglu (2018). *Forecasting Bitcoin Price with Graph Chainlets* | PAKDD 2018, pp. 765–776\[33\] | Introduces "chainlets" (Bitcoin subgraph motifs). Chainlets Granger-cause price and risk.\[34\] |
| Abay, Akcora, Gel, Kantarcioglu, Islambekov, Tian & Thuraisingham (2019). *ChainNet: Learning on Blockchain Graphs with Topological Features* | IEEE ICDM 2019, pp. 946–951; arXiv https://arxiv.org/abs/1908.06971 \[33\] | Betti sequences and "Betti derivatives" from filtrations of the Bitcoin graph. "In less than 7 day ahead predictions, Betti models bring a prediction gain of almost 40% over baseline approaches."\[1\] |
| Li, Islambekov, Akcora, Smirnova, Gel & Kantarcioglu (2020). *Dissecting Ethereum Blockchain Analytics: What We Learn from Topology and Geometry of the Ethereum Graph?* | SIAM SDM 2020; arXiv https://arxiv.org/abs/1912.10105 | Persistent homology plus functional data depth on ERC-20 token networks. Introduces "Betti limits" and "Betti pivots". These were the first reported token price-anomaly prediction results.\[35\]\[36\] |
| Akcora, Li, Gel & Kantarcioglu (2020). *BitcoinHeist: Topological Data Analysis for Ransomware Prediction on the Bitcoin Blockchain* | IJCAI 2020, pp. 4439–4445, https://www.ijcai.org/proceedings/2020/0612.pdf \[37\] | Mapper (TDAMapper) on address features. Recall is high but precision low: about 17 false positives per true positive for known families, and 27.53 for new families.\[2\]\[38\] |
| *Topological Anomaly Detection in Dynamic Multilayer Blockchain Networks* | arXiv https://arxiv.org/abs/2106.01806 | Topological detection of anomalous events across Ethereum token layers and Ripple. Reports lower false-positive rates than baselines.\[39\] |
| *Chainlet Orbits: Topological Address Embedding for the Bitcoin Blockchain* | arXiv https://arxiv.org/abs/2306.07974 | Topological address embeddings for e-crime detection.\[37\] |
| *Anomaly prediction in XRP price with topological features* | arXiv https://arxiv.org/abs/2603.18021 | Extends the topological-feature approach to XRP payment networks.\[33\] |

**Interpretation.** This is the strand where topology is used most clearly *as a feature-engineering layer for ML*, with measurable gains. The weak point is that the gains are reported against fairly simple baselines. No published comparison was found against modern temporal GNNs on the same data, which is a clear open problem.

### 3. Mapper and Ball Mapper for firms, ratios and the macroeconomy

- **Ratios and returns.** Dłotko, Qiu & Rudkin, *Financial ratios and stock returns reappraised through a topological data analysis lens* (*European Journal of Finance*; arXiv https://arxiv.org/abs/1911.10297). Ball Mapper on seven common financial ratios shows that relationships "are seldom monotonic".\[6\]
- **Corporate failure.** Qiu, Rudkin & Dłotko (2020), *Refining understanding of corporate failure through a topological data analysis mapping of Altman's Z-score model* (*Expert Systems with Applications* 156:113475; arXiv https://arxiv.org/abs/2004.10318). Firms are placed in the five-dimensional Z-score space, which reveals that "failing firms are not often neighbours". It also suggests that lenders may find opportunity among firms in the traditional danger zone where failure has not occurred.\[4\]\[40\]\[41\] **This is the single most important accounting-adjacent TDA paper.**
- **Methods tutorial.** Dłotko, Qiu & Rudkin, *Topological Data Analysis Ball Mapper for Finance* (arXiv https://arxiv.org/abs/2206.03622). Covers credit risk and stock-direction forecasting examples. It notes that "there is no algorithm to determine the optimal ball radius".\[5\]\[42\]
- **Macroeconomy.** *Topologically Mapping the Macroeconomy* (arXiv https://arxiv.org/abs/1911.10476). Ball Mapper is applied to the links between private credit growth and the economic cycle.\[43\]
- **Stata tooling.** *ballmapper: Applying TDA Ball Mapper in Stata* (arXiv https://arxiv.org/abs/2601.00508). This lowers the barrier for empirical accounting and finance researchers.\[44\]
- **Insider surveillance.** *Topological Clustering of Agents in Information Contagions: Application to Financial Markets* (arXiv https://arxiv.org/abs/2410.21104). Mapper plus expert knowledge identifies investors likely trading on insider information, using insider networks and investor-level transactions.\[45\]
- **Banking anomalies.** *Topological Data Analysis for Unsupervised Anomaly Detection and Customer Segmentation on Banking Data* (arXiv https://arxiv.org/abs/2508.14136). Mapper on transactional data without labels.\[46\]
- **Patents and performance.** Mapper on patent data maps firms in "technological space". Firms appearing as "flares" were linked to higher financial performance. This is summarised in the Mapper review below.\[47\]
- **Practitioner example.** QuantConnect's *Portfolio Construction Using Topological Data Analysis* (https://www.quantconnect.com/research/18987/portfolio-construction-using-topological-data-analysis/) uses KeplerMapper with PCA/UMAP lenses and DBSCAN on correlation to cluster SPY constituents.\[48\]
- **Review.** *A Comprehensive Review of the Mapper Algorithm… (2007–2025)* (arXiv https://arxiv.org/abs/2504.09042) includes a finance section.\[47\]

### 4. TDA for portfolio construction and index tracking

- **Enhanced indexing.** Goel, Pasricha & Mehra (2020), *Topological data analysis in investment decisions*, *Expert Systems with Applications* 147:113222. This is the first PH-based enhanced-indexing strategy.\[28\]\[49\]
- **Sparse index tracking.** Goel, Pasricha & Kanniainen, *Risk reduced sparse index tracking portfolio: A topological data analysis approach* (*Omega* 138, 2026; arXiv https://arxiv.org/abs/2310.09578). \[50\] L^1 norms of landscapes set the weighted elastic-net penalties "without the requirement for expensive estimation procedures".\[18\]\[51\]\[52\]
- **Clustering-based selection.** Goel, Filipović & Pasricha, *Sparse Portfolio Selection via Topological Data Analysis-Based Clustering* (arXiv https://arxiv.org/abs/2401.16920). \[53\] Introduces new time-aware distances on persistence diagrams and landscapes.\[54\]
- **Topological risk.** *Class of topological portfolios: Are they better than classical portfolios?* (arXiv https://arxiv.org/abs/2601.03974). Proposes "topological risk" as an alternative to variance.\[18\]\[49\]
- **Other portfolio work.** *Portfolio Selection via Topological Data Analysis* (arXiv https://arxiv.org/abs/2308.07944). A cross-market index-tracking paper via topological alignment is under review at OpenReview (https://openreview.net/pdf?id=c8IS4Xouqy). \[55\] A review of index-tracking models (arXiv https://arxiv.org/abs/2601.03927) now lists TDA as a distinct model family.\[50\]\[56\]

### 5. Credit risk, default and ratings

- **Consumer credit.** *Topological Analysis of Credit Data: Preliminary Findings* (Oxford ORA https://ora.ox.ac.uk/objects/uuid:9f4bed48-1763-486f-acbe-393670fab6bb; UCL Discovery https://discovery.ucl.ac.uk/id/eprint/10163320/). PH of customer neighbourhoods is added to a logistic regression on two Lending Club datasets. The authors find "a modest signal; the results have high variance".\[57\]\[58\] This honest negative-leaning result is a useful benchmark.
- **Bank credit ratings.** *Prediction of Bank Credit Ratings using Heterogeneous Topological Graph Neural Networks* (HTGNN, arXiv https://arxiv.org/abs/2506.06293). PH learns a bank network that feeds a GNN, presented as the first such application.\[59\] The authors note that PH "has seen limited exploration in finance literature, primarily for quantifying" indicators rather than learning structure.\[59\]\[60\]
- **Maritime lending.** *A Novel Hybrid Model for Loan Default Prediction in Maritime Finance Based on TDA and Machine Learning* (IEEE Access, 2025).\[61\]
- **Explainability.** *LandscapeSHAP: Which Persistent Homology Class Gets the Credit?* (arXiv https://arxiv.org/abs/2609.31469). Gives exact Shapley values for persistence-diagram points under linear models on landscapes.\[62\] This matters for model-risk and explainability requirements in credit.

### 6. Fraud, AML and accounting

**Directly relevant (but sparse)**

- **Fraudulent financial reporting.** Huang et al., *Topological pattern discovery and feature extraction for fraudulent financial reporting* (*Expert Systems with Applications*, 2014). Uses dual growing hierarchical self-organizing maps on Taiwanese listed firms. "Topological" here means SOM topology, not persistent homology.\[9\]
- **Journal entries.** *A Picture Is Worth a Thousand Journal Entries: Accounting Graph Topology for Auditing and Fraud Detection* (2022). A graph-theoretic visualization of journal entries and within- and between-entry relationships for auditors.\[7\]\[63\] It is the natural substrate for real PH, but does not use it.
- **Forensic accounting.** *Journal of Forensic and Investigative Accounting* (2023, issue 1) gives a "topological" phase-space analysis of fraud vs. non-fraud firm ratios, extending Kaminski & Wetzel (2004) chaos tests.\[8\]
- **Card fraud.** *Topological Fraud Detection in Latent Transaction Spaces* (arXiv https://arxiv.org/abs/2609.08445). An iterative topological filtering pipeline for card-transaction fraud, running at a latency of "a few milliseconds per transaction".\[64\]
- **Graph distances.** *Graph distances for determining entities relationships: a topological approach to fraud detection* (arXiv https://arxiv.org/abs/1905.08040). Point-set topology on graphs, not PH.\[65\]

**The benchmark accounting dataset TDA has not touched.** Bao, Ke, Li, Yu & Zhang (2020), *Detecting Accounting Fraud in Publicly Traded U.S. Firms Using a Machine Learning Approach*, *Journal of Accounting Research* 58(1):199–235 (https://onlinelibrary.wiley.com/doi/10.1111/1475-679X.12292). \[66\] Its data and code are public (https://github.com/JarFraud/FraudDetection): 146,045 Compustat firm-years for 1991–2014, 28 raw financial items, and AAER-based "misstate" labels.\[67\]\[68\] A 2022 erratum notes that code "resulted in approximately 10% of these spanning serial fraud cases in the training period not being recoded as zero, which in turn helped model performance".\[69\] Stephen Walker's *Critique of an Article on Machine Learning in the Detection of Accounting Fraud* appeared in *Econ Journal Watch* 18(1):61–70 (March 2021), with a reply by Bao et al. (18(1):71–78) and a rejoinder (18(2):230–234). An independent replication (GitHub Teymur102/accounting-fraud-detection) reports RUSBoost AUC of 0.715 vs. 0.723 published for 2003–2008 once the serial-fraud leak is fixed, versus 0.778 without the fix; the 2022 erratum (doi 10.1111/1475-679X.12454) reports a corrected AUC of 0.7228 for one test period. **Any TDA-for-fraud paper must use this corrected protocol** or reviewers will reject it.

### 7. Topological deep learning relevant to finance

- **Network layers.** TOGL, *Topological Graph Neural Networks* (ICLR 2022; arXiv https://arxiv.org/abs/2102.07835) is a differentiable PH layer for GNNs.\[70\] PersLay is a neural layer for persistence diagrams.\[71\] *Persistence Enhanced Graph Neural Network* (AISTATS 2020, https://proceedings.mlr.press/v108/zhao20d/zhao20d.pdf) adds PH-based message reweighting.\[72\]
- **Time-series attention.** *Topological Attention for Time Series Forecasting* (Zeng et al., NeurIPS 2021, https://proceedings.neurips.cc/paper/2021/file/d062f3e278a1fbba2303ff5a22e8c75e-Paper.pdf) computes 0-dimensional PH of local windows and feeds it to self-attention.\[73\] It is directly portable to return forecasting.
- **Finance applications.** These are still rare. HTGNN (bank ratings) and ChainNet-style Betti features are the main ones. Hybrid PH + SVM/LSTM stock-direction papers exist but are mostly low-tier and weakly benchmarked.\[74\]

### 8. Surveys and reviews

- **Time series.** *A Short Survey of TDA in Time Series and Systems Analysis* (arXiv https://arxiv.org/abs/1809.10745). \[12\] Includes a "TDA in financial econometrics" section.\[12\]
- **Cross-domain.** *Topological Data Analysis: Foundations, Algorithms, and Emerging Applications* (MDPI *Mathematics* 14(12):2205, DOI 10.3390/math14122205). Covers 2024–2025 and has a finance, economics and social systems section, a reproducibility checklist and open questions.\[75\]\[76\]
- **Finance-specific.** *Topological Data Analysis: Technical Principles, Financial Applications, and Future Developments* (ACM, https://dl.acm.org/doi/full/10.1145/3770177.3770214). A short overview of PH and Mapper for volatility, portfolio optimization and risk prediction.\[77\]
- **Economics.** *Topology Unveiled: A New Horizon for Economic and Financial Modeling* (2025).\[78\]
- **Business analytics.** *The shape of data: Topology meets analytics… Topological Stability Index (TSI) in business* (AIMS *Foundations of Data Science*, 2026, DOI 10.3934/fods.2026021). A practitioner pipeline with a validation step of "sensitivity analysis across metrics, window sizes and filtration parameters".\[79\]
- **Mapper.** The Mapper review (arXiv 2504.09042) and the Turkish-market geometric/topological study (*Axioms* 15(1):34, DOI 10.3390/axioms15010034), which includes a literature review and research-gap section.\[80\]
- **Emerging markets.** *Beyond Signal and Noise* (arXiv https://arxiv.org/abs/2311.17912) and the Turkish-markets paper show the spread to scale invariance and emerging markets.\[81\]

### 9. Datasets

| Domain | Dataset | Link | Key facts | Used by / suited for |
|---|---|---|---|---|
| Equity indices / prices | Yahoo Finance, Alpha Vantage, Stooq, FRED | Via `yfinance`, Alpha Vantage API | Free daily OHLCV | Gidea–Katz replication used S&P 500, DJIA, NASDAQ, Russell 2000. Alpha Vantage is used in arXiv 2311.17912.\[12\]\[81\] |
| Financial statements (XBRL) | SEC Financial Statement Data Sets | https://www.sec.gov/data-research/sec-markets-data/financial-statement-data-sets | "Numeric information from the face financials of all financial statements… extracted… using XBRL". Covers January 2009 to September 2026, flattened, "updated quarterly". Documentation: https://www.sec.gov/files/financial-statement-data-sets.pdf \[82\] | Unused by TDA so far. Ideal for Mapper "atlas of firms" and PH on firm-ratio clouds. |
| Accounting fraud labels | SEC AAER list | https://www.sec.gov/enforcement-litigation/accounting-auditing-enforcement-releases | Financial-reporting enforcement actions. The SEC notes the list "is not meant to be a complete and exhaustive compilation". Latest entry at time of writing is AAER-4606 (Nov. 16, 2026).\[83\] | Label source for fraud studies |
| Accounting fraud (ready-made) | Bao et al. (2020) JAR dataset | https://github.com/JarFraud/FraudDetection | 146,045 firm-years for 1991–2014, 28 raw items, 14 Dechow-style ratios, AAER labels with serial-fraud flag\[67\]\[68\] | Benchmark for any TDA fraud paper |
| Bankruptcy | UCI Polish Companies Bankruptcy | https://archive.ics.uci.edu/dataset/365/polish+companies+bankruptcy+data (DOI 10.24432/C5F600) | 64 ratios. Bankrupt firms observed 2000–2012, survivors 2007–2013. Five horizon files totalling 43,405 rows, e.g. year 1: 7,027 rows / 271 bankrupt\[84\]\[85\]\[86\]\[87\] | Natural test bed for Ball Mapper/PH vs. Z-score |
| Bankruptcy | UCI Taiwanese Bankruptcy Prediction | https://archive.ics.uci.edu/dataset/572/taiwanese+bankruptcy+prediction (DOI 10.24432/C5004D) | Taiwan Economic Journal data for 1999–2009. 6,819 firms, 95 features, ≈3.2% bankrupt, no missing values\[88\]\[89\] | Same |
| Credit default | UCI Default of Credit Card Clients (Yeh & Lien 2009) | https://archive.ics.uci.edu/dataset/350/default+of+credit+card+clients (DOI 10.24432/C55S3H) | 30,000 Taiwanese clients, 23 features, April–September 2005\[90\]\[91\] | PH-neighbourhood credit features |
| Credit default | Lending Club loan data (Kaggle mirrors) | Kaggle | Default rate ≈15% in the TDA study | Used by the Oxford/UCL credit TDA study\[57\] |
| Card fraud | ULB/Worldline Credit Card Fraud | https://www.kaggle.com/datasets/mlg-ulb/creditcardfraud | 492 frauds out of 284,807 transactions (0.172%), September 2013. PCA features V1–V28. Cite Dal Pozzolo et al. (2015)\[92\]\[93\]\[94\] | Topological anomaly detection |
| Bitcoin AML | Elliptic Data Set (Weber et al. 2019) | arXiv https://arxiv.org/abs/1908.02591; commonly mirrored on Kaggle | "Over 200K Bitcoin transactions (nodes), 234K directed payment flows (edges), and 166 node features"\[95\] | PH/Betti features for illicit-transaction detection |
| Bitcoin AML | Elliptic2 (Bellei et al. 2024) | arXiv https://arxiv.org/abs/2404.19109; http://elliptic.co/elliptic2; https://github.com/MITIBMxGraph/Elliptic2 | "122K labeled subgraphs of Bitcoin clusters within a background graph consisting of 49M node clusters and 196M edge transactions" | Subgraph-level PH ("shape of money laundering") is an open opportunity\[96\]\[97\]\[98\] |
| Bitcoin ransomware | BitcoinHeist (UCI) | https://archive.ics.uci.edu/dataset/526/bitcoinheistransomwareaddressdataset (DOI 10.24432/C5BG8V) | 2,916,697 address-days, 10 features, full Bitcoin graph Jan 2009–Dec 2018, edges below 0.3 BTC filtered out\[99\] | Used by Akcora et al. (IJCAI 2020)\[100\] |
| Ethereum tokens | Raw Ethereum chain / ERC-20 transfers | Public blockchain (e.g., XBlock-ETH extracts) | Multi-layer token networks | Used by Li et al. (SDM 2020) and arXiv 2106.01806\[39\] |
| XRP | XRPL Data API payment objects | https://xrpl.org/docs/references/data-api#payment-objects | Payment-level transactions | Used by arXiv 2603.18021\[33\] |

### 10. Software for analysis and interactive apps

- **giotto-tda** (Python, scikit-learn API, C++ backend, plotly plotting). Citation: Tauzin et al., JMLR 22(39):1–6, 2021, http://www.jmlr.org/papers/v22/20-325.html; https://github.com/giotto-ai/giotto-tda. \[101\]\[102\] It is the best single choice for pipelines covering sliding windows, Takens embedding, persistence diagrams, landscapes, images and Mapper.\[103\]\[104\] Note the AGPLv3 licence for commercial apps.\[102\]
- **GUDHI** (C++/Python): the broadest set of complexes, persistence representations and TensorFlow layers.
- **Ripser / ripser.py** (scikit-tda): the fastest Vietoris–Rips persistence. It is a good backend for near-real-time dashboards.
- **scikit-tda / persim**: persistence images, landscapes, and bottleneck/Wasserstein distances.
- **KeplerMapper** (scikit-tda): Mapper with interactive HTML output, as used by QuantConnect.\[48\]
- **BallMapper** (R, Python and Stata ports): the tool behind the Qiu/Rudkin/Dłotko finance papers.\[44\]\[105\]
- **R:** the `TDA` package (used in Gidea & Katz), `TDAstats`.\[106\]
- **Deep learning:** TOGL (PyTorch), PersLay (GUDHI/TensorFlow), topological attention code from NeurIPS 2021.
- **Front ends:** Plotly Dash or Streamlit (Python), Observable/D3 for browser-side Mapper graphs, and deck.gl/Cytoscape.js for large blockchain graphs.

## Recommendations

### A. Research opportunities (ranked by novelty × feasibility)

1. **PH and Mapper on XBRL financial statements for fraud and misstatement (highest priority).** Use the SEC Financial Statement Data Sets with Bao et al.'s AAER labels and their corrected serial-fraud protocol. Two questions follow.
   - Do AAER firm-years sit in topologically distinctive regions (flares, loops) of the ratio or raw-item space?
   - Do PH features (local persistence of a firm's k-NN neighbourhood, landscape norms of a firm's multi-year trajectory) add lift over RUSBoost?
   
   No paper was found doing this. The benchmark is public, so results are directly comparable.
2. **Earnings management as topology of accrual trajectories.** Embed each firm's quarterly accruals, cash flows and revenue as a time series. Use sliding-window PH to detect "loops" consistent with round-tripping or reversal patterns. Compare against Jones/modified-Jones discretionary accruals.
3. **Journal-entry and general-ledger networks.** Accounting Graph Topology gives the graph. Add filtrations by amount, time or account to compute PH of ledger flows. Cycles in H1 are a natural formalization of circular transactions. This needs auditor-partner data or synthetic ledgers, a notable data gap.
4. **Statistically rigorous crash warning.** Re-run Gidea–Katz-style indicators with the following safeguards:
   - pre-registered parameters;
   - many crashes across 40+ markets;
   - surrogate/null models, following arXiv 2602.00383;
   - volatility, VIX and uncertainty controls;
   - proper out-of-sample evaluation (AUC on crash/no-crash windows, economic value of a hedging rule).
   
   A clean negative or positive result here would be highly citable.
5. **Subgraph PH on Elliptic2.** Elliptic2's framing ("the shape of money laundering") invites PH on labelled subgraphs.\[96\] Compare TOGL/PH-augmented GNNs against the paper's baselines.\[107\]
6. **Topological features for interpretable credit models.** Combine LandscapeSHAP with credit PH features on UCI or Lending Club data. Regulators require explainability, and this provides it at the level of individual topological features.
7. **Macro/financial-network contagion.** Use PH of bank-exposure, trade or cross-border-claims networks (e.g., BIS data) as systemic-risk indicators, extending Ball Mapper macro work and global-contagion topology.
8. **Multiparameter persistence and zigzag persistence.** These suit time-varying correlation networks but are almost unused in finance. Zigzag persistence in particular could replace ad hoc sliding windows.

### B. Interactive application ideas

1. **"Landscape of Crashes" live monitor.** Choose indices or crypto, a window length and an embedding. Show animated persistence diagrams and barcodes per window, the L^1/L^2 norm series overlaid on price, VIX and realised volatility, and a toggle for null-surrogate bands. Built with giotto-tda/Ripser and Dash. This doubles as a teaching tool and an honest robustness explorer.
2. **"Atlas of Firms" Mapper/Ball Mapper explorer.** Nodes are clusters of firm-years in XBRL ratio space, coloured by AAER flag, Z-score, bankruptcy, sector or subsequent return. Clicking a node opens the firm list with EDGAR links. A year slider shows firms migrating across the graph. This directly visualizes Qiu et al.'s finding that failing firms are not neighbours.
3. **Blockchain topology explorer.** Show daily Betti curves of the Bitcoin/Ethereum transaction graph alongside price, with BitcoinHeist/Elliptic labels overlaid on a Mapper of address features.
4. **Topological portfolio lab.** Users choose a universe. The app computes per-asset landscape-norm "topological risk", builds TDA-sparse index-tracking portfolios (Goel et al.), and backtests against Markowitz.
5. **Audit "ledger cycles" sandbox.** Upload a synthetic general ledger. The app finds H1 cycles under an amount filtration and highlights candidate round-trip transactions. This is a strong demo for audit-analytics audiences.

## Caveats

- **Sourcing scope.** Coverage relies on web-indexed sources. Some recent entries are arXiv preprints dated 2026 (e.g., 2601.03974, 2602.00383, 2603.18021, 2609.08445, 2609.31469) that have not been peer reviewed. Treat their claims as preliminary.
- **Terminology traps.** In accounting, "topological" often means SOM topology, graph-theoretic structure or chaos phase-space maps, not persistent homology. Check the method before counting a paper as TDA.
- **Statistical fragility.** Crash-warning results depend on window length, embedding and the choice of norm. They are mostly in-sample and partly overlap with volatility. ChainNet's "almost 40%" gain and BitcoinHeist's results are against limited baselines. BitcoinHeist's precision is low.
- **Benchmark integrity.** The Bao et al. fraud data had a documented serial-fraud leakage, now corrected.\[69\] Use the corrected protocol and out-of-time splits.
- **Computational cost.** Vietoris–Rips PH scales poorly. Large firm clouds and blockchain graphs need landmarking, subsampling or sparse filtrations. This matters for real-time apps.
- **Licensing.** giotto-tda is AGPLv3.\[108\] Kaggle dataset licences vary, and secondary sources give conflicting licence information for the ULB card-fraud data.\[109\]\[110\]
- **Unverified details.** Some dataset details (e.g., Elliptic's exact node/edge counts and label shares, and the Taiwanese bankruptcy class split) come from secondary descriptions. The figures given above are the ones confirmed on the primary pages.

## Sources

1. [ChainNet: Learning on Blockchain Graphs with Topological Features](https://arxiv.org/pdf/1908.06971)
2. [Short Bitcoin Heist: Topological Data Analysis For Ransomware Investigations - Forensic Focus](https://www.forensicfocus.com/webinars/short-bitcoin-heist-topological-data-analysis-for-ransomware-investigations/)
3. [(PDF) Dissecting Ethereum Blockchain Analytics: What We Learn from Topology and Geometry of the Ethereum Graph?](https://www.academia.edu/62487086/Dissecting_Ethereum_Blockchain_Analytics_What_We_Learn_from_Topology_and_Geometry_of_the_Ethereum_Graph)
4. [\[2004.10318\] Refining Understanding of Corporate Failure through a Topological Data Analysis Mapping of Altman's Z-Score Model](https://arxiv.org/abs/2004.10318)
5. [(PDF) Topological Data Analysis Ball Mapper for Finance](https://www.researchgate.net/publication/361182629_Topological_Data_Analysis_Ball_Mapper_for_Finance)
6. [Financial ratios and stock returns reappraised through a topological data analysis lens](https://arxiv.org/pdf/1911.10297)
7. [Audit Data Analytics Research - An Application of Design Science Methodology](https://www.researchgate.net/publication/333859048_Audit_Data_Analytics_Research_-_An_Application_of_Design_Science_Methodology)
8. [Journal of Forensic and Investigative Accounting](http://web.nacva.com/JFIA/Issues/JFIA-2023-No1-1.pdf)
9. [Unveiling Financial Fraud: A Comprehensive Review of Machine Learning and Data Mining Techniques](https://iieta.org/journals/isi/paper/10.18280/isi.290620)
10. [Topological data analysis of financial time series: Landscapes of crashes](https://par.nsf.gov/biblio/10176880)
11. [Why Topological Data Analysis Detects Financial Bubbles?](https://arxiv.org/pdf/2304.06877)
12. [A Short Survey of Topological Data Analysis in Time Series and Systems Analysis](https://arxiv.org/pdf/1809.10745)
13. [(PDF) Topological Data Analysis of Financial Time Series: Landscapes of Crashes](https://www.researchgate.net/publication/386680057_Topological_Data_Analysis_of_Financial_Time_Series_Landscapes_of_Crashes)
14. [Topological Data Analysis of Financial Time Series: Landscapes of Crashes by Marian Gidea, Yuri A. Katz :: SSRN](https://dx.doi.org/10.2139/ssrn.2931836)
15. <https://api.crossref.org/works?query.bibliographic=Time-resolved+topological+data+analysis+of+market+instabilities+Katz+Biem&rows=2>
16. [Persistent homology of featured time series data and its applications](https://arxiv.org/pdf/2405.04796)
17. [topological recognition of critical transitions in time series ...](https://par.nsf.gov/servlets/purl/10176880)
18. [Class of topological portfolios: Are they better than classical portfolios?](https://arxiv.org/pdf/2601.03974)
19. [A persistent-homology-based turbulence index & some applications of TDA on financial markets](https://arxiv.org/pdf/2203.05603)
20. <https://api.crossref.org/works?query.bibliographic=Time-resolved+topological+data+analysis+of+market+instabilities&filter=issn:0378-4371&rows=1&select=DOI,title,volume,article-number,page,published,container-title,author>
21. [Why topological data analysis detects financial bubbles?](https://par.nsf.gov/biblio/10519246-why-topological-data-analysis-detects-financial-bubbles)
22. [dblp: Marian Gidea](https://dblp.uni-trier.de/pid/33/5664.html)
23. [Null-Validated Topological Signatures of Financial Market Dynamics](https://arxiv.org/html/2602.00383)
24. [\[PDF\] Detecting Early Warning Signals of Major Financial Crashes in Bitcoin Using Persistent Homology](https://www.semanticscholar.org/paper/Detecting-Early-Warning-Signals-of-Major-Financial-Ismail-Hussain/59c2e6e1e29d77611dbcc8dbfb2b3df3f3be718c)
25. [Topological recognition of critical transitions in time series of cryptocurrencies - ScienceDirect](https://www.sciencedirect.com/science/article/abs/pii/S0378437119321363)
26. [Can topological transitions in cryptocurrency systems serve as early warning signals for extreme fluctuations in traditional markets? - ADS](https://ui.adsabs.harvard.edu/abs/2025PhyA..65730194S/abstract)
27. [Can topological transitions in cryptocurrency systems serve as early warning signals for extreme fluctuations in traditional markets? - ScienceDirect](https://www.sciencedirect.com/science/article/abs/pii/S0378437124007039)
28. [Sparse Index Tracking via Topological Learning](https://arxiv.org/pdf/2310.09578)
29. [Identifying Extreme Events in the Stock Market: A Topological Data Analysis](https://arxiv.org/pdf/2405.16052)
30. [Change Point Detection in Financial Market Using Topological Data Analysis](https://www.mdpi.com/2079-8954/13/10/875)
31. [Topological Machine Learning for Multivariate Time Series](https://arxiv.org/pdf/1911.12082)
32. [Uncertainty, volatility and the persistence norms of financial time series - ScienceDirect](https://www.sciencedirect.com/science/article/pii/S0957417423003950)
33. [Anomaly prediction in XRP price with topological features](https://arxiv.org/pdf/2603.18021)
34. [\[PDF\] Forecasting Bitcoin Price with Graph Chainlets](https://www.semanticscholar.org/paper/Forecasting-Bitcoin-Price-with-Graph-Chainlets-Akcora-Dey/2ac15a158f31c3bec95a01cf437946188651b238)
35. [Dissecting Ethereum Blockchain Analytics: What We Learn from Topology and](https://arxiv.org/pdf/1912.10105)
36. [Dissecting Ethereum Blockchain Analytics: What We Learn from](https://www.aidf.nus.edu.sg/wp-content/uploads/2022/05/Dissecting-Ethereum-Blockchain-Analytics-What-We-Learn-from-Topology-and-Geometry-of-Ethereum-Graph.pdf)
37. [Chainlet Orbits: Topological Address Embedding for the Bitcoin Blockchain](https://arxiv.org/pdf/2306.07974)
38. [Extracting and Verifying Illicit Bitcoin Addresses from Underground Forum Discussions](https://arxiv.org/pdf/2608.13930)
39. [Topological Anomaly Detection in Dynamic Multilayer Blockchain Networks](https://arxiv.org/pdf/2106.01806)
40. [Refining Understanding of Corporate Failure through a Topological Data Analysis Mapping of Altman's Z-Score Model](https://arxiv.org/pdf/2004.10318)
41. [dblp: Pawel Dlotko](https://dblp.org/pid/88/9297.html)
42. [Topological Data Analysis Ball Mapper for Finance](https://arxiv.org/pdf/2206.03622)
43. [Topologically Mapping the Macroeconomy Pawe l D lotko∗1, Simon Rudkin †2, and](https://arxiv.org/pdf/1911.10476)
44. [ballmapper: Applying Topological Data Analysis Ball Mapper in Stata](https://arxiv.org/pdf/2601.00508)
45. [Topological Clustering of Agents in Information Contagions: Application to Financial Markets](https://arxiv.org/html/2410.21104)
46. [Topological Data Analysis for Unsupervised Anomaly Detection and Customer Segmentation on Banking Data](https://arxiv.org/pdf/2508.14136)
47. [A Comprehensive Review of the Mapper Algorithm, a Topological Data Analysis Technique, and Its Applications Across Various Fields (2007-2025)](https://arxiv.org/pdf/2504.09042)
48. [Portfolio Construction Using Topological Data Analysis - QuantConnect.com](https://www.quantconnect.com/research/18987/portfolio-construction-using-topological-data-analysis/)
49. [Class of topological portfolios: Are they better than classical portfolios?](https://arxiv.org/html/2601.03974)
50. [A comprehensive review and analysis of different modeling approaches for financial index tracking problem](https://arxiv.org/pdf/2601.03927)
51. [Risk reduced sparse index tracking portfolio: A topological data analysis approach](https://ideas.repec.org/a/eee/jomega/v138y2026ics0305048325001586.html)
52. [\[2310.09578\] Sparse Index Tracking via Topological Learning](https://arxiv.org/abs/2310.09578)
53. [Sparse Portfolio Selection via Topological Data Analysis-Based Clustering](https://arxiv.org/pdf/2401.16920)
54. [Sparse Portfolio Selection via Topological Data Analysis-Based Clustering by Anubha Goel, Damir Filipović, Puneet Pasricha :: SSRN](https://papers.ssrn.com/sol3/Delivery.cfm/4711887.pdf?abstractid=4711887&mirid=1)
55. [000 001 002 003 004 005 006 007 008 009 010 011 012 013 014 015 016 017 018 019](https://openreview.net/pdf?id=c8IS4Xouqy)
56. [A comprehensive review and analysis of different modeling approaches for financial index tracking problem](https://arxiv.org/html/2601.03927v1)
57. [(PDF) Topological Analysis of Credit Data: Preliminary Findings](https://www.academia.edu/119849796/Topological_Analysis_of_Credit_Data_Preliminary_Findings)
58. [Topological analysis of credit data: preliminary findings - ORA - Oxford University Research Archive](https://ora.ox.ac.uk/objects/uuid:9f4bed48-1763-486f-acbe-393670fab6bb)
59. [Prediction of Bank Credit Ratings using Heterogeneous Topological Graph Neural Networks](https://arxiv.org/pdf/2506.06293)
60. [(PDF) Prediction of Bank Credit Ratings using Heterogeneous Topological Graph Neural Networks](https://www.researchgate.net/publication/392531431_Prediction_of_Bank_Credit_Ratings_using_Heterogeneous_Topological_Graph_Neural_Networks)
61. [(PDF) A Novel Hybrid Model for Loan Default Prediction in Maritime Finance Based on Topological Data Analysis and Machine Learning](https://www.researchgate.net/publication/391389404_A_Novel_Hybrid_Model_for_Loan_Default_Prediction_in_Maritime_Finance_based_on_Topological_Data_Analysis_and_Machine_Learning)
62. [\[2609.31469\] LandscapeSHAP: Which Persistent Homology Class Gets the Credit?](https://arxiv.org/abs/2609.31469)
63. [A Picture Is Worth a Thousand Journal Entries: Accounting Graph Topology for Auditing and Fraud Detection](https://www.researchgate.net/publication/355567143_A_Picture_Is_Worth_a_Thousand_Journal_Entries_Accounting_Graph_Topology_for_Auditing_and_Fraud_Detection)
64. [Topological Fraud Detection in Latent Transaction Spaces](https://arxiv.org/pdf/2609.08445)
65. [Graph distances for determining entities relationships: a topological approach to fraud detection](https://arxiv.org/pdf/1905.08040)
66. [Detecting Accounting Fraud in Publicly Traded U.S. Firms Using a Machine Learning Approach - BAO - 2020 - Journal of Accounting Research - Wiley Online Library](https://onlinelibrary.wiley.com/doi/10.1111/1475-679X.12292)
67. [Critique of an Article on Machine Learning in the Detection of Accounting Fraud · Econ Journal Watch](https://econjwatch.org/File+download/1185/WalkerMar2021.pdf)
68. [FraudDetection](https://jarfraud.github.io/FraudDetection/)
69. [Erratum - 2022 - Journal of Accounting Research - Wiley Online Library](https://onlinelibrary.wiley.com/doi/full/10.1111/1475-679X.12454)
70. [Published as a conference paper at ICLR 2022 TOPOLOGICAL GRAPH NEURAL NETWORKS](https://arxiv.org/pdf/2102.07835v4)
71. [Dynamic Neural Dowker Network: Approximating Persistent Homology in Dynamic Directed Graphs](https://arxiv.org/pdf/2408.09123)
72. [Persistence Enhanced Graph Neural Network Qi Zhao∗ Ze Ye† Chao Chen† Yusu Wang∗](https://proceedings.mlr.press/v108/zhao20d/zhao20d.pdf)
73. [Topological Attention for Time Series Forecasting Sebastian Zeng](https://proceedings.neurips.cc/paper/2021/file/d062f3e278a1fbba2303ff5a22e8c75e-Paper.pdf)
74. [(PDF) Improving Stock Prediction Accuracy Using CNN and LSTM](https://www.researchgate.net/publication/348641046_Improving_Stock_Prediction_Accuracy_Using_CNN_and_LSTM)
75. [Topological Data Analysis: Foundations, Algorithms, and Emerging Applications](https://doi.org/10.3390/math14122205)
76. [Topological Data Analysis: Foundations, Algorithms, and Emerging Applications](https://www.mdpi.com/2227-7390/14/12/2205)
77. [Topological Data Analysis: Technical Principles, Financial Applications, and Future Developments](https://dl.acm.org/doi/full/10.1145/3770177.3770214)
78. [(PDF) Topology Unveiled: A New Horizon for Economic and Financial Modeling](https://www.researchgate.net/publication/388216048_Topology_Unveiled_A_New_Horizon_for_Economic_and_Financial_Modeling)
79. [The shape of data: Topology meets analytics: a practical introduction to topological analytics and the stability index (TSI) in business](https://www.aimsciences.org/article/doi/10.3934/fods.2026021?viewType=HTML)
80. [Geometric and Topological Analysis of Financial Market Structure: Evidence from Turkish Markets and the 2022–2023 Structural Break](https://doi.org/10.3390/axioms15010034)
81. [Beyond Signal and Noise: Unraveling Scale Invariance in Neuroscience and Financial Networks with Topological Data Analysis](https://arxiv.org/pdf/2311.17912)
82. [SEC.gov | Financial Statement Data Sets](https://sec.gov/data-research/sec-markets-data/financial-statement-data-sets)
83. [SEC.gov | Accounting and Auditing Enforcement](https://sec.gov/enforcement-litigation/accounting-auditing-enforcement-releases)
84. [Datasets for Advanced Bankruptcy Prediction: A survey and Taxonomy](https://arxiv.org/html/2411.01928v1)
85. [Polish bankruptcy (FinBen adaptation)](https://ml4trading.io/agent-lab/evaluation/polish-bankruptcy/)
86. [UCI Machine Learning Repository: Polish companies bankruptcy data Data Set](http://archive.ics.uci.edu/ml/datasets/polish+companies+bankruptcy+data)
87. [Polish Companies Bankruptcy](https://archive.ics.uci.edu/dataset/365/polish+companies+bankruptcy+data)
88. [Datasets for Advanced Bankruptcy Prediction: A survey and Taxonomy](https://arxiv.org/pdf/2411.01928)
89. [Taiwanese Bankruptcy Prediction](https://archive.ics.uci.edu/dataset/572/taiwanese+bankruptcy+prediction)
90. [GitHub - MatteoM95/Default-of-Credit-Card-Clients-Dataset-Analisys: Analysis and classification using machine learning algorithms on the UCI Default of Credit Card Clients Dataset. · GitHub](https://github.com/MatteoM95/Default-of-Credit-Card-Clients-Dataset-Analisys)
91. [Default of Credit Card Clients](https://archive.ics.uci.edu/dataset/350/default+of+credit+card+clients)
92. [Credit Card Fraud Detection](https://www.kaggle.com/datasets/mlg-ulb/creditcardfraud)
93. [GitHub - Machine-Learning-Engineer-1776/Fraud-Detection-in-Credit-Card-Transactions: Fraud Detection in Credit Card Transactions · GitHub](https://github.com/Machine-Learning-Engineer-1776/Fraud-Detection-in-Credit-Card-Transactions)
94. [Published December 4, 2022](https://zenodo.org/records/7395559)
95. [Anti-Money Laundering in Bitcoin: Experimenting with Graph Convolutional Networks for Financial Forensics](https://arxiv.org/abs/1908.02591)
96. [The Shape of Money Laundering: Subgraph Representation Learning on the Blockchain with the Elliptic2 Dataset](https://arxiv.org/pdf/2404.19109)
97. [The Shape of Money Laundering: Subgraph Representation Learning on the Blockchain with the Elliptic2 Dataset - ADS](https://ui.adsabs.harvard.edu/abs/2024arXiv240419109B/abstract)
98. [The Shape of Money Laundering: Subgraph Representation Learning on the Blockchain with the Elliptic2 Dataset · Pith](https://pith.science/paper/2404.19109)
99. [UCI Machine Learning Repository](https://archive.ics.uci.edu/dataset/526/bitcoinheistransomwareaddressdataset)
100. [BitcoinHeist Ransomware Dataset](https://www.kaggle.com/datasets/sapere0/bitcoinheist-ransomware-dataset/metadata)
101. [giotto-tda: : A Topological Data Analysis Toolkit for Machine Learning and Data Exploration](http://www.jmlr.org/papers/v22/20-325.html)
102. [GitHub - giotto-ai/giotto-tda: A high-performance topological machine learning toolbox in Python · GitHub](https://github.com/giotto-ai/giotto-tda)
103. [Overview — giotto-tda 0.5.1 documentation](https://giotto-ai.github.io/gtda-docs/0.5.1/library.html)
104. [giotto-tda: A Topological Data Analysis Toolkit](https://ar5iv.arxiv.org/html/2004.02551)
105. [Reﬁning Understanding of Corporate Failure through a Topological](https://cronfa.swan.ac.uk/Record/cronfa54202/Download/54202__17309__6343e4e681d24b2f84aad63ea547c2f6.pdf)
106. [Topological Data Analysis of Financial Time Series: Landscapes of Crashes](https://arxiv.org/pdf/1703.04385)
107. [Who Sent It or How It Moved? Sender Shortcuts in Cryptocurrency AML Benchmarks](https://arxiv.org/pdf/2611.29744)
108. [giotto tda](https://github.com/ulupo/giotto-tda)
109. [Credit Card Fraud Detection](https://test.researchdata.tuwien.ac.at/records/wkx9c-ngw17)
110. [Credit Card Fraud Detection Dataset (ULB MLG) — ML Atlas Dataset Spec](https://tinycto.tv/ml-atlas/datasets/credit-card-fraud-detection)
