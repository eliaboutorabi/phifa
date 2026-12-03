# phifa: topology of finance and accounting

Research project and companion website: a critical review of topological data analysis (TDA)
in finance and accounting, four null-calibrated case studies, a methods note on testing
Mapper-type outcome maps, an in-browser persistence engine, and a LaTeX paper. Read this file before changing anything.

## Layout

| Path | What it is |
|---|---|
| `src/lib/tda/` | Dependency-free TypeScript TDA engine: Vietoris–Rips H0/H1 (`rips.ts`, cohomology with clearing and enclosing-radius cut-off, as in Ripser; `ripsDistances` also takes a weighted graph, `Infinity` = no edge, and reports essential H1 classes), landscapes and summaries (`summaries.ts`), linear algebra and samplers (`linalg.ts`), Ball Mapper and Moran's I (`ballmapper.ts`). Tests in `tda.spec.ts` compare with ripser.py fixtures. |
| `src/lib/components/` | Visual components: `PointCloud` (canvas, Rips complex), `PersistenceDiagram`, `Barcode` (essential bars dashed), `EgoGraph` (transaction neighbourhood, d3-force), `LandscapePlot`, `TimeChart` (d3 scales, draggable cursor), `ForceGraph` (Ball Mapper graph), `M` (KaTeX), `DocHeader`. |
| `src/routes/` | Pages: `/` landing, `/primer`, `/markets` (Study 1), `/fraud` (Study 2), `/bankruptcy` (Study 3), `/network` (Study 4), `/review` (generated, see below), `/paper`. |
| `src/routes/review/+page.svx` | **Generated** from `docs/review.md` by `python3 scripts/review_to_svx.py`. Edit the markdown, not the `.svx`. |
| `analysis/` | Python pipeline. `download_data.py` → `markets_compute.py 50 40` (and 30, 100) → `markets_analysis.py`; `markets_panel.py` (ten universes, Gaussian/exact/elliptical twins) → `markets_panel_analysis.py`; `fraud_features.py` → `fraud_analysis.py` → `fraud_cluster_ci.py`; `bankruptcy.py`; `linear_null.py` (Ball Mapper maps against a linear-score null, both studies) and `fraud_topballs_null.py`; `score_null_sim.py` (methods-note simulation; run as `python3 -c "import score_null_sim as s; s.main(200)"`, since joblib cannot pickle from `__main__`); `elliptic_features.py` → `elliptic_analysis.py` → `elliptic_web.py` (Study 4); `gaussian_phi.py`; `ballmapper_figures.py`; `make_tables.py` (LaTeX tables from `results/*.json`). |
| `results/` | Machine-readable results (committed). Pages import these JSON files at build time; the paper's tables are generated from them. Never type a number into the paper or a page by hand. |
| `static/data/` | Compact JSON for the browser demos (fetched at runtime with `asset()`). |
| `paper/` | `main.tex`, `sections/*.tex`, generated `tables/`, `figures/` (PDF, from the Python scripts), `refs/` (citation verification), `methods-note/` (the short methods paper; shares tables, figures and bibliography). |
| `paper/refs/` | `candidates.tsv` → `verify.py` → `verified.json`/`verified.bib`/`refs.csl.json`; hand-checked items in `manual.*` and `MANUAL_VERIFICATION.md`. Every reference must be verified here before it is cited. |
| `docs/review.md` | The literature review (pandoc citation syntax `[@key]`). |
| `data/` | Raw downloads and intermediate CSVs (git-ignored; re-created by the scripts). |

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
  100 ms per interaction (throttle with `requestAnimationFrame` or apply on slider release).
- Results are honest: report nulls, intervals and negative findings. Do not add a claim to the
  site or paper that is not backed by a file in `results/` or a verified reference.

## Design system

Dark, quiet, scholarly; adapted from the homology explainer at neovand.github.io/homology.
Tokens live in `src/routes/layout.css`.

- Backgrounds `--bg-0`…`--bg-4` (deep navy); panels use `.panel` (gradient, hairline gold border).
- Ink `--ink`, `--ink-bright`, `--ink-dim`, `--ink-faint`, `--ink-ghost`.
- Accent gold `--gold` / `--gold-bright` / `--gold-soft`; data colours `--teal` (H0, geometry),
  `--rose` (H1, events of interest), `--violet`, `--blue` (topology features), `--green`, `--amber`.
- Type: Cinzel (`--font-display`, h1 and brand), Cormorant Garamond (`--font-elegant`, h2/h3, stats),
  Source Serif 4 (`--font-body`), Inter (`--font-ui`, controls, tables, captions), JetBrains Mono.
- Layout widths: `.prose` (43rem), `.plate` (64rem), `.wide` (78rem). Use `.eyebrow`, `.lede`,
  `.stat`/`.stat-label`, `.figure-caption`, `table.data`, `.btn`/`.btn-primary`, `label.control`.
- Charts: thin lines, no chart junk, legends under the plot, captions that say what to look for.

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
