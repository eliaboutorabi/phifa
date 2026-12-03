# Where to send the paper

Nothing has been submitted. This note records the recommendation; submission waits for the author's go-ahead.

## arXiv

- **Primary category: `q-fin.ST` (Statistical Finance).** The paper's core is statistical testing of a
  financial signal (null models, out-of-sample evaluation). Related work in our bibliography is filed
  there or nearby: Akingbade et al. (2026) in q-fin.ST; Gidea and Katz (2018) in q-fin.MF; Rudkin et al.
  (2023) on persistence norms and volatility in q-fin.GN (categories read from the arXiv API).
- **Cross-lists: `math.AT` and `stat.AP`.** Propositions 1 and 2 are statements about persistence
  landscapes and Vietoris–Rips diagrams (math.AT readers), and the three studies are applied statistics.
  `q-fin.GN` is a reasonable third cross-list for the review part.
- arXiv asks first-time submitters in a category to be endorsed by an existing author there; if the
  submitting account has no q-fin history, an endorsement may be needed before the paper can be posted.
- Licence: CC BY 4.0 matches the open code and data.

## Journals

The paper is a critical review plus three null-calibrated studies, about 30 pages with an appendix. In
order of fit:

1. **Quantitative Finance** (Taylor & Francis). Methodological work on financial signals; Goel et al.
   (2025) on portfolio selection with TDA-based clustering appeared there. Best fit for the market study and the two
   propositions.
2. **International Review of Financial Analysis** (Elsevier). Publishes reviews and empirical finance;
   Rudkin et al. (2023) on the topology of cryptocurrency markets appeared there. Best fit for the whole package,
   review included.
3. Alternatives: **Physica A** (where Gidea and Katz 2018 appeared, natural for a replication with a
   matched null), **Expert Systems with Applications** (Qiu et al. 2020; Rudkin et al. 2023 on persistence norms),
   and **The Journal of Financial Data Science** (Charmpi et al. 2025) for a shorter practitioner version.
4. A short mathematical spin-off (Propositions 1 and 2 with the Gaussian factor) would suit the
   **Journal of Applied and Computational Topology** (Bauer 2021, Ripser, appeared there).

Recommendation: post to arXiv (q-fin.ST; math.AT, stat.AP) and submit to **Quantitative Finance**, with
the International Review of Financial Analysis as the second choice.

## Before submitting

- Add an affiliation (or "Independent researcher"), an ORCID and a corresponding e-mail.
- Check the journal's rules on generative-AI disclosure; the acknowledgements already state how AI tools
  were used, and Elsevier journals ask for a separate declaration section.
- Data availability: index prices are re-downloaded by the scripts (not redistributed); the AAER panel and
  the UCI data are public. The statement in the paper says so.
- Re-run `python3 analysis/make_tables.py` and rebuild the PDF from a clean checkout, so the submitted
  numbers match the repository.
- Write a cover letter that leads with the two new results: the Gaussian-twin test of the crash signal and
  the linear-score null for Ball Mapper maps.
