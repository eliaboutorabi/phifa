# arXiv submission: metadata and source bundle

Proposed metadata for the arXiv listing (not yet submitted; see `SUBMISSION.md` for the reasoning
behind the categories and the journal plan).

- **Title:** What Does Topology Add? A Critical Review of Topological Data Analysis in Finance and
  Accounting, with Five Null-Calibrated Case Studies
- **Authors:** Elham Aboutorabi
- **Primary category:** q-fin.ST (Statistical Finance)
- **Cross-lists:** stat.AP (Applications), math.AT (Algebraic Topology). No cs cross-list: since
  October 2025 arXiv's CS section takes review articles only after peer review.
- **Licence:** CC BY 4.0
- **Comments:** 39 pages, 12 figures, 22 tables. Code, data scripts and interactive companion site:
  https://github.com/eliaboutorabi/phifa and https://eliaboutorabi.github.io/phifa/

## Abstract (arXiv version)

arXiv caps the abstract at 1,920 characters of plain ASCII, and the paper's abstract is about 3,300
characters, so the listing uses this condensed version (1908 characters), written from the paper's own sentences:

> Topological data analysis (TDA) promises to reveal the shape of financial data: loops in clouds of returns before a crash, pockets of ratio space where fraud and failure gather, and cycles in payment networks. We review its uses in markets, corporate finance, credit, accounting and blockchains, and test the field's central claims against null models that match them. The norm of a persistence landscape is a power sum of bar lengths whose mean, for elliptical data, is set by the covariance spectrum and the radial law. In ten markets we compare the landscape-norm crash signal of Gidea and Katz with elliptical twins, clouds that share each window's covariance and radial law and nothing else: the calibrated norm stays within the range of its twins in six markets and falls short of them in four, never significantly above. The pre-crash trends replicate, but trends as strong are common at ordinary dates and the covariance alone produces them; out of sample the norm adds nothing to VIX. On the AAER misstatement benchmark and Taiwanese bankruptcies, Ball Mapper shows misstatement and failure concentrated far beyond label permutations, but shuffling labels within bins of a linear score reproduces all of it. On the Elliptic Bitcoin graph, a transaction's neighbourhood topology predicts illicit activity alone but adds nothing to its own features. On two synthetic laundering benchmarks, TransXion and AMLworld, cycle and Hodge features add a tenth to a fifth of average precision on laundering that moves in a directed cycle, but a pass-through account inserted into every laundering transfer removes that gain. Topology thus adds to the predictors a practitioner would already use only where money goes round; elsewhere it gives faithful pictures of second moments, tails and linear scores. We release an in-browser persistence engine, an interactive companion site and seven validation standards.

## Source bundle

```sh
cd paper && latexmk -pdf main.tex && sh make_arxiv.sh    # writes build/phifa-arxiv.tar.gz
```

The bundle holds `main.tex` (with `\pdfoutput=1` added on line 1 so that arXiv runs pdflatex),
`preamble.tex`, `main.bbl`, the section files, and only the tables and figures the paper reads (49
files, about 2 MB). The `.bib` is left out because arXiv uses `main.bbl` when it is present.
