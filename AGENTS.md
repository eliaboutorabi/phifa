# phifa: topology of finance and accounting

Research project and companion website: a critical review of topological data analysis (TDA)
in finance and accounting, five null-calibrated case studies, a methods note on testing
Mapper-type outcome maps, an in-browser persistence engine, and a LaTeX paper. Read this file before changing anything.

## Layout

| Path | What it is |
|---|---|
| `src/lib/tda/` | Dependency-free TypeScript TDA engine: Vietoris–Rips H0/H1 (`rips.ts`, cohomology with clearing and enclosing-radius cut-off, as in Ripser; `ripsDistances` also takes a weighted graph, `Infinity` = no edge, and reports essential H1 classes), landscapes and summaries (`summaries.ts`), linear algebra and samplers (`linalg.ts`), Ball Mapper and Moran's I (`ballmapper.ts`). Tests in `tda.spec.ts` compare with ripser.py fixtures. |
| `src/lib/components/` | Visual components: `PointCloud` (canvas, Rips complex), `PersistenceDiagram`, `Barcode` (essential bars dashed), `EgoGraph` (transaction neighbourhood, d3-force), `RingGraph` (Study 5 playground: a payment window with a planted ring, edges coloured by detector), `DetectChart` (share of a ring each detector flags, by ring length), `LandscapePlot`, `TimeChart` (d3 scales, draggable cursor), `ForceGraph` (Ball Mapper graph), `M` (KaTeX; display maths split at top-level `\qquad` stacks on phones), `DocHeader`, `Icon` (HugeIcons rendered as plain SVG, so icons are in the prerendered HTML), `Slider` (the only range input on the site: own rail, fill and stops over a native input), `Segmented` (gliding segmented control for presets and small choices; use it instead of `<select>` or rows of buttons) and `VideoEmbed` (YouTube behind a click-to-load poster from `static/video/`: nothing is requested from YouTube until play, then youtube-nocookie.com; `play(t)` seeks, `bind:time` follows playback). `doc/` holds `Callout`, `Figure`, `Thm`; `tutorial/` holds `LinePlot`, `Histogram`, `BallMap2D`. |
| `src/lib/*.worker.ts` | Off-main-thread work. `graph.worker.ts` + `graphClient.ts` (Ball Mapper graph and force layout, `graphLayout.ts`; one-slot queue per chart) and `twins.worker.ts` + `twinsClient.ts` (rank tests of tutorial chapter 6, steps in `tutorial/twins.ts`). Both clients fall back to the main thread without workers. `ticks.ts` gives nice axis ticks with true minus signs. |
| `src/lib/icons.ts` | The HugeIcons (free Stroke Rounded set, `@hugeicons/core-free-icons`) used on the site, under the names the pages use. Import icons from here, one icon per idea. |
| `src/lib/video.ts` | The narrated video on YouTube (id, chapters as in its description), shown on the landing page under `#video` with chapter links; the paper page and footer link there. |
| `src/lib/theme.svelte.ts` | Day/night theme state. `theme.palette` holds resolved colours for canvas drawing and d3 colour ramps; SVG should use `var(--token)` directly. |
| `src/lib/aml/` | Study 5 in the browser. `flow.ts`: the paper's laundering features (Hodge decomposition of the merged pair flow by conjugate gradients, hub removal, Tarjan SCC, simple cycles of length 2–5, return distance); `flow.spec.ts` checks them against fixtures written by `analysis/aml_web.py` from `aml_features.window_features`. `world.ts`: the playground's seeded toy economy, ring planting as in `aml_verify.py` (optional pass-through accounts, open rings), detector rates and sweeps; tested in `world.spec.ts`. |
| `src/lib/tutorial/` | `chapters.ts` (chapter list, goals, where the paper uses each) and `sim.ts` (twins, Betti counts, bottleneck distance, ROC/PR, Kendall's τ, kNN shares) with tests in `sim.spec.ts`. |
| `src/routes/` | Pages: `/` landing, `/tutorial` (index and ten chapters, one folder each, sharing `tutorial/+layout.svelte`), `/primer` (shown as "Playground"), `/markets` (Study 1), `/fraud` (Study 2), `/bankruptcy` (Study 3), `/network` (Study 4), `/laundering` (Study 5, numbers from `results/aml*.json` via `+page.server.ts`), `/review` (generated, see below), `/paper`. |
| `src/routes/review/+page.svx` | **Generated** from `docs/review.md` by `python3 scripts/review_to_svx.py`. Edit the markdown, not the `.svx`. |
| `analysis/` | Python pipeline (audit of Studies 1–4 in `docs/audit.md`). `download_data.py` → `markets_compute.py 50 40` (and 30, 100) → `markets_analysis.py`; `markets_panel.py` (ten universes, Gaussian/exact/elliptical twins; run before `markets_analysis.py`, whose figures read its files) → `markets_panel_analysis.py` → `markets_twin_calibration.py` (parametric-bootstrap calibration of the elliptical-twin test; `--compare` after the panel analysis); `fraud_features.py` → `fraud_analysis.py` → `fraud_cluster_ci.py` (`--firm`: refits the firm-level recode for its firm-clustered intervals), `fraud_protocol_check.py` (learner sizes, recode counts); `bankruptcy.py` (and `--inductive`: features from training folds only); `taiwan_power.py` (power of the score null at the Taiwanese configuration, with size-adjusted power; run as `python3 -c "import taiwan_power as t; t.main(200, 200)"`); `linear_null.py` (Ball Mapper maps against a linear-score null, both studies; `--connected taiwan|aaer`: Moran's I without isolated balls) and `fraud_topballs_null.py` (`--firm`: nulls that move whole firms); `score_null_sim.py` (methods-note simulation; run as `python3 -c "import score_null_sim as s; s.main(200)"`, since joblib cannot pickle from `__main__`); `elliptic_features.py` → `elliptic_analysis.py` (`--matched`: H0 summaries against the same summaries of all edge lengths) → `elliptic_web.py` (Study 4); `aml_download.py` → `aml_features.py <dataset>` (also `--variant rewire`, `--variant split`, `--mode centered`) → `aml_verify.py` (unit tests, brute-force recount, planted rings; `aml_web.py` writes the fixtures for the browser port) → `aml_models.py <dataset>` (`AML_SEEDS=3`; `--only ens` is the headline bagged-ensemble comparison; `--only lenfree` splits the length-free block into Hodge, same-component and length-dependent features on the clean and pass-through test periods) → `aml_report.py` (Study 5, TransXion and AMLworld; features cached in `data/cache/aml/`); `gaussian_phi.py`; `ballmapper_figures.py`; `make_tables.py` (LaTeX tables from `results/*.json`). |
| `results/` | Machine-readable results (committed). Pages import these JSON files at build time; the paper's tables are generated from them. Never type a number into the paper or a page by hand. |
| `static/data/` | Compact JSON for the browser demos (fetched at runtime with `asset()`). |
| `paper/` | `main.tex`, `sections/*.tex`, generated `tables/`, `figures/` (PDF, from the Python scripts), `refs/` (citation verification), `methods-note/` (the short methods paper; shares tables, figures and bibliography). Both are set in REVTeX 4.2 (`reprint`, two columns, Times via newtx) and share `preamble.tex` (citations, headings, float parameters, `\tabsetup` for tables, theorem styles). |
| `paper/refs/` | `candidates.tsv` → `verify.py` → `verified.json`/`verified.bib`/`refs.csl.json` → `make_bib.py` → `paper.bib` (both fall back to the arXiv abstract pages, `arxiv_fallback.py`, when the arXiv API answers 429); hand-checked items in `manual.*` and `MANUAL_VERIFICATION.md`. Every reference must be verified here before it is cited. |
| `docs/review.md` | The literature review (pandoc citation syntax `[@key]`). |
| `data/` | Raw downloads and intermediate CSVs (git-ignored; re-created by the scripts). |
| `README.md`, `CITATION.cff`, `.github/readme/` | The front page on GitHub (images in `.github/readme/`) and the citation GitHub offers. Keep its findings in step with the paper's abstract, and every command in it runnable. |
| `LICENSE`, `LICENSE-CC-BY-4.0`, `NOTICE` | Code under Apache-2.0; paper, methods note, review, `docs/`, figures and the site's written content under CC BY 4.0; data keep their sources' terms. |

## Commands

```sh
npm run dev                                   # site at localhost:5173
npx vitest run --project server               # engine tests
npm run check                                 # svelte-check
BASE_PATH=/phifa npm run build                # static build as deployed to GitHub Pages
cd analysis && pip install -r requirements.txt
python3 make_tables.py                        # refresh paper tables from results/
cd paper && latexmk -pdf main.tex             # build the paper
cp paper/main.pdf static/paper/phifa-paper.pdf  # the PDF served by /paper
cd paper/methods-note && latexmk -pdf main.tex  # methods note -> static/paper/phifa-methods-note.pdf
```

## Conventions

- Svelte 5 runes only (`$state`, `$derived`, `$props`, `$effect`). Import library code through the
  `#lib` alias with explicit extensions (`#lib/tda/index.js`, `#lib/components/X.svelte`).
- Links use `resolve('/route')` from `$app/paths`; static files use `asset('data/x.json')`.
  The site is prerendered with `trailingSlash: 'always'` and deployed under `BASE_PATH`.
- Heavy computation stays in Python; anything shown live in the browser must run in well under
  100 ms per interaction. The slider itself must move in the same frame: put anything slower than
  a frame in a worker (see `src/lib/*.worker.ts`) and let results stream in.
- Charts are drawn at their measured width (`bind:clientWidth`), not scaled from a fixed viewBox, so
  8–10 px labels stay 8–10 px on a phone; where a diagram keeps a fixed viewBox, divide mark sizes
  and font sizes by the display scale. Check new figures at 390 px wide.
- Paper figures are drawn at their printed size with `analysis/style.py`: `style.COL_W` (one column,
  3.40 in) or `style.TEXT_W` (full width, 7.06 in), included at `\columnwidth` / `\textwidth` with
  no scaling, so 8 pt in a figure is 8 pt on the page. Panels are titled with `style.label(ax, "a", ...)`.
  Every plotting script takes `--figure` to redraw from `results/` (or a cached input) without
  recomputing: `markets_analysis.py`, `markets_panel_analysis.py`, `gaussian_phi.py`, `fraud_analysis.py`,
  `ballmapper_figures.py`, `bankruptcy.py`, `linear_null.py`, `elliptic_analysis.py`, `aml_report.py`,
  `score_null_sim.py`. Tables are written by `make_tables.py` to fit a column (`table`) or the text
  width (`table*`) at `\footnotesize` without `\resizebox`; check the build log for overfull boxes.
- Results are honest: report nulls, intervals and negative findings. Do not add a claim to the
  site or paper that is not backed by a file in `results/` or a verified reference.

## Design system

Quiet and scholarly, with a night theme (deep navy, adapted from the homology explainer at
neovand.github.io/homology) and a day theme (warm paper). Tokens live in `src/routes/layout.css`,
once per theme under `:root[data-theme='night']` and `:root[data-theme='day']`; the inline script in
`app.html` sets `data-theme` before first paint (stored choice, else the system preference).

- Every colour must come from a token, so both themes work: `var(--token)` in CSS and SVG, and
  `theme.palette[token]` for canvas and d3 interpolation (add the token to `TOKENS` in
  `theme.svelte.ts` if a canvas needs a new one). Check new figures in both themes.
- Icons: HugeIcons through `#lib/icons.js` and `<Icon icon={X} size={15} />`.
- Overlays on video stills, which are dark in both themes, use the `--media-*` tokens.
- Backgrounds `--bg-0`…`--bg-4` (navy at night, paper by day); panels use `.panel` (gradient, hairline gold border).
- Ink `--ink`, `--ink-bright`, `--ink-dim`, `--ink-faint`, `--ink-ghost`.
- Accent gold `--gold` / `--gold-bright` / `--gold-soft`; data colours `--teal` (H0, geometry),
  `--rose` (H1, events of interest), `--violet`, `--blue` (topology features), `--green`, `--amber`.
- Type: Cinzel (`--font-display`, brand and `.display`), Cormorant Garamond (`--font-elegant`, h1–h3, stats; lining figures),
  Source Serif 4 (`--font-body`), Inter (`--font-ui`, controls, tables, captions), JetBrains Mono.
- Layout widths: `.prose` (43rem), `.plate` (64rem), `.wide` (78rem). Use `.eyebrow`, `.lede`,
  `.stat`/`.stat-label`, `.figure-caption`, `table.data`, `.btn`/`.btn-primary`, `label.control`.
- Charts: thin lines, no chart junk, legends under the plot, captions that say what to look for.
- Academic furniture: `.callout` (with `.teal`, `.rose`, `.violet`), `.thm`/`.thm-label`, `details.check`,
  `.chip`, `.icon-btn`, `.fig-label`; in the tutorial, `.demo`, `.controls`, `.readouts`, `.pane-title`.
  Do not upper-case labels that contain Greek letters (β becomes Β); use `.nocaps` inside one.
- Typography: true minus signs (−) in numbers, curly quotes and apostrophes in prose, en dashes in
  ranges. Run prettier only on the files you changed (formatting all of `src` rewrites generated files).

---

## Project Configuration

- **Language**: TypeScript
- **Package Manager**: npm
- **Add-ons**: prettier, eslint, vitest, playwright, tailwindcss, sveltekit-adapter, mdsvex, ai-tools

---

You are able to use the Svelte MCP server, where you have access to comprehensive Svelte 5 and SvelteKit documentation. Here's how to use the available tools effectively:

## Available Svelte MCP Tools:

### 1. list-sections

Use this FIRST to discover all available documentation sections. Returns a structured list with titles, use_cases, and paths.
When asked about Svelte or SvelteKit topics, ALWAYS use this tool at the start of the chat to find relevant sections.

### 2. get-documentation

Retrieves full documentation content for specific sections. Accepts single or multiple sections.
After calling the list-sections tool, you MUST analyze the returned documentation sections (especially the use_cases field) and then use the get-documentation tool to fetch ALL documentation sections that are relevant for the user's task.

### 3. svelte-autofixer

Analyzes Svelte code and returns issues and suggestions.
You MUST use this tool whenever writing Svelte code before sending it to the user. Keep calling it until no issues or suggestions are returned.

### 4. playground-link

Generates a Svelte Playground link with the provided code.
After completing the code, ask the user if they want a playground link. Only call this tool after user confirmation and NEVER if code was written to files in their project.
