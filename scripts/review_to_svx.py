"""Render docs/review.md (pandoc citation syntax) as the site's /review page.

[@a; @b] becomes :cite[a, b]; a narrative @key becomes "Author :cite[key]"; the
References heading becomes the bibliography. The CSL-JSON bibliography is the
merge of the Crossref/arXiv-verified entries and the hand-verified ones.
"""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
refs = json.loads((ROOT / "paper/refs/refs.csl.json").read_text())
refs += json.loads((ROOT / "paper/refs/manual.csl.json").read_text())
# use the same years and published venues as the paper's bibliography (paper/refs/make_bib.py)
import sys
sys.path.insert(0, str(ROOT / "paper/refs"))
from make_bib import PUBLISHED  # noqa: E402

years = json.loads((ROOT / "paper/refs/years.json").read_text())
for r in refs:
    if r["id"] in years:
        r["issued"] = {"date-parts": [[years[r["id"]]]]}
    if r["id"] in PUBLISHED:
        kind, f = PUBLISHED[r["id"]]
        r["type"] = "article-journal" if kind == "article" else "paper-conference"
        r["container-title"] = f.get("journal") or f.get("booktitle")
        for a, b in (("volume", "volume"), ("number", "issue"), ("pages", "page")):
            if a in f:
                r[b] = f[a].replace("--", "–")
byid = {r["id"]: r for r in refs}
out_dir = ROOT / "src/routes/review"
out_dir.mkdir(parents=True, exist_ok=True)
(out_dir / "refs.json").write_text(json.dumps(refs, ensure_ascii=False, indent=1))

text = (ROOT / "docs/review.md").read_text()
text = re.sub(r"^---\n.*?\n---\n", "", text, flags=re.S)
text = re.sub(r"^# .*\n", "", text, count=1, flags=re.M)  # the page renders its own title
text = re.sub(r"^\*State of the art.*\n\*Backbone document.*\n", "", text, flags=re.M)


def narrative(key: str) -> str:
    r = byid[key]
    names = [a.get("family") or a.get("literal", "") for a in r.get("author", r.get("editor", []))]
    if not names:
        who = r.get("title", key)
    elif len(names) == 1:
        who = names[0]
    elif len(names) == 2:
        who = f"{names[0]} and {names[1]}"
    else:
        who = f"{names[0]} et al."
    return f"{who} :cite[{key}]"


def bracket(m: re.Match) -> str:
    keys = re.findall(r"@([A-Za-z0-9_:-]+)", m.group(1))
    missing = [k for k in keys if k not in byid]
    if missing:
        raise SystemExit(f"unknown keys {missing}")
    return f":cite[{', '.join(keys)}]"


text = re.sub(r"\[(@[^\]]+)\]", bracket, text)
text = re.sub(r"(?<![\w\[:])@([A-Za-z][A-Za-z0-9_-]*\d{4}[a-z]*)", lambda m: narrative(m.group(1)), text)
text = text.replace("## References", "::bibliography[References]")
# Svelte treats braces as expressions: escape those outside math
parts = re.split(r"(\$\$.*?\$\$|\$[^$\n]+\$)", text, flags=re.S)
def math(p: str) -> str:
    """mdsvex math: display math is a ```math fence, inline math a code span in dollars."""
    if p.startswith("$$"):
        return "\n```math\n" + p[2:-2].strip() + "\n```\n"
    return "$`" + p[1:-1] + "`$"


def smart(p: str) -> str:
    """Typographic quotes and apostrophes in prose (math is split out before this)."""
    p = re.sub(r'(^|[\s(\[—–])"', "\\1“", p)
    p = re.sub(r"(^|[\s(\[—–])'", "\\1‘", p)
    return p.replace('"', "”").replace("'", "’")


parts = [math(p) if p.startswith("$") else smart(p).replace("{", "&#123;").replace("}", "&#125;") for p in parts]
text = "".join(parts)

head = """---
bibliography: ./refs.json
---

<script lang="ts">
\timport DocHeader from '#lib/components/DocHeader.svelte';\n\timport { ReviewIcon } from '#lib/icons.js';
</script>

<svelte:head>
\t<title>Review · phifa</title>
\t<meta name="description" content="A critical review of topological data analysis in finance and accounting: market crash signals, volatility, portfolios, credit, fraud, blockchain, deployment and validation standards." />
</svelte:head>

<DocHeader icon={ReviewIcon} eyebrow="Literature review" title="Topological Data Analysis in Finance and Accounting" subtitle="A critical review: the state of the art, what has been deployed, and where the open problems are" />

<div class="prose doc">

"""
(out_dir / "+page.svx").write_text(head + text.strip() + "\n\n</div>\n")
print("wrote", out_dir / "+page.svx")
