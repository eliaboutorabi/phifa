"""Verify every candidate reference against Crossref (DOI) and the arXiv API.

For each row of candidates.tsv:
  * DOI   -> https://api.crossref.org/works/{doi}  (title, authors, venue, year,
             volume, pages) and the Crossref BibTeX transform;
  * arXiv -> https://export.arxiv.org/api/query?id_list=...  (title, authors, year).
Writes verified.json (all metadata) and verified.bib (BibTeX built only from
registry metadata, never typed by hand), plus a human-readable report.
"""

from __future__ import annotations

import csv
import json
import re
import time
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path

import arxiv_fallback

HERE = Path(__file__).parent
UA = {"User-Agent": "phifa-citation-check/1.0 (research; python urllib)"}


def get(url: str, accept: str | None = None) -> bytes:
    h = dict(UA)
    if accept:
        h["Accept"] = accept
    for attempt in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=h), timeout=40) as r:
                return r.read()
        except Exception as e:  # noqa: BLE001
            err = e
            time.sleep(2 * (attempt + 1))
    raise err


def crossref(doi: str) -> dict:
    d = json.loads(get("https://api.crossref.org/works/" + urllib.parse.quote(doi)))["message"]
    year = None
    for k in ("published-print", "published-online", "issued", "created"):
        if k in d and d[k].get("date-parts") and d[k]["date-parts"][0][0]:
            year = d[k]["date-parts"][0][0]
            break
    return {
        "title": " ".join(d.get("title", [""])),
        "authors": [f"{a.get('given', '')} {a.get('family', '')}".strip() or a.get("name", "")
                    for a in d.get("author", [])] or [e.get("name", "") for e in d.get("editor", [])],
        "venue": " ".join(d.get("container-title", [""])) or d.get("publisher", ""),
        "year": year,
        "volume": d.get("volume"),
        "issue": d.get("issue"),
        "pages": d.get("page") or d.get("article-number"),
        "type": d.get("type"),
        "abstract": re.sub(r"<[^>]+>", " ", d.get("abstract", "") or "").strip(),
    }


def crossref_bib(doi: str) -> str:
    return get("https://api.crossref.org/works/" + urllib.parse.quote(doi) +
               "/transform/application/x-bibtex").decode("utf-8")


def arxiv(ids: list[str]) -> dict[str, dict]:
    out = {}
    ns = {"a": "http://www.w3.org/2005/Atom", "x": "http://arxiv.org/schemas/atom"}
    for i in range(0, len(ids), 20):
        chunk = ids[i:i + 20]
        url = "https://export.arxiv.org/api/query?max_results=50&id_list=" + ",".join(chunk)
        try:
            root = ET.fromstring(get(url))
        except Exception as e:  # noqa: BLE001  (HTTP 429 when the API is busy)
            print("arXiv API failed, reading the abstract pages instead:", e)
            root = ET.fromstring(arxiv_fallback.feed(chunk))
        for e in root.findall("a:entry", ns):
            aid = e.find("a:id", ns).text.rsplit("/", 1)[-1]
            aid = re.sub(r"v\d+$", "", aid)
            out[aid] = {
                "title": re.sub(r"\s+", " ", e.find("a:title", ns).text).strip(),
                "authors": [a.find("a:name", ns).text for a in e.findall("a:author", ns)],
                "year": int(e.find("a:published", ns).text[:4]),
                "journal_ref": (e.find("x:journal_ref", ns).text if e.find("x:journal_ref", ns) is not None else None),
                "doi": (e.find("x:doi", ns).text if e.find("x:doi", ns) is not None else None),
                "primary": e.find("x:primary_category", ns).attrib.get("term"),
                "abstract": re.sub(r"\s+", " ", e.find("a:summary", ns).text).strip(),
            }
        time.sleep(3)
    return out


def crossref_csl(doi: str) -> dict:
    return json.loads(get("https://api.crossref.org/works/" + urllib.parse.quote(doi) +
                          "/transform/application/vnd.citationstyles.csl+json"))


def csl_from_arxiv(key: str, aid: str, m: dict) -> dict:
    def split(name):
        parts = name.split()
        return {"family": parts[-1], "given": " ".join(parts[:-1])}
    return {"id": key, "type": "article", "title": m["title"], "author": [split(a) for a in m["authors"]],
            "issued": {"date-parts": [[m["year"]]]}, "container-title": "arXiv preprint",
            "number": f"arXiv:{aid}", "URL": f"https://arxiv.org/abs/{aid}"}


def bib_from_arxiv(key: str, aid: str, m: dict) -> str:
    authors = " and ".join(m["authors"])
    return (f"@misc{{{key},\n  title = {{{m['title']}}},\n  author = {{{authors}}},\n"
            f"  year = {{{m['year']}}},\n  eprint = {{{aid}}},\n  archivePrefix = {{arXiv}},\n"
            f"  primaryClass = {{{m['primary']}}},\n  url = {{https://arxiv.org/abs/{aid}}}\n}}\n")


def main() -> None:
    rows = list(csv.DictReader(open(HERE / "candidates.tsv"), delimiter="\t"))
    ax_ids = [r["arxiv"] for r in rows if r["arxiv"]]
    ax = arxiv(ax_ids)
    results, bibs, report, csl = {}, [], [], []
    for r in rows:
        key, doi, aid = r["key"], r["doi"].strip(), r["arxiv"].strip()
        rec = {"note": r["note"]}
        ok = False
        if doi:
            try:
                rec["crossref"] = crossref(doi)
                b = crossref_bib(doi)
                b = re.sub(r"^@(\w+)\{[^,]*,", lambda m: f"@{m.group(1)}{{{key},", b.strip(), count=1)
                bibs.append(b + "\n")
                c = crossref_csl(doi)
                keep = {k: c[k] for k in ("type", "title", "author", "issued", "container-title", "volume",
                                          "issue", "page", "DOI", "publisher", "URL") if k in c}
                keep["id"] = key
                if aid:
                    keep["note"] = f"arXiv:{aid}"
                csl.append(keep)
                ok = True
            except Exception as e:  # noqa: BLE001
                rec["crossref_error"] = str(e)
            time.sleep(0.4)
        if aid:
            if aid in ax:
                rec["arxiv"] = ax[aid]
                if not ok:
                    bibs.append(bib_from_arxiv(key, aid, ax[aid]))
                    csl.append(csl_from_arxiv(key, aid, ax[aid]))
                    ok = True
            else:
                rec["arxiv_error"] = "not found"
        rec["verified"] = ok
        results[key] = rec
        src = rec.get("crossref") or rec.get("arxiv") or {}
        report.append(f"{'OK ' if ok else 'XX '} {key:24s} | {r['note'][:45]:45s} | "
                      f"{src.get('year')} | {src.get('title', '')[:90]} | "
                      f"{', '.join(src.get('authors', [])[:4])} | {src.get('venue', src.get('journal_ref', ''))}")
    (HERE / "verified.json").write_text(json.dumps(results, indent=1, ensure_ascii=False))
    (HERE / "verified.bib").write_text("".join(bibs))
    (HERE / "verify_report.txt").write_text("\n".join(report))
    (HERE / "refs.csl.json").write_text(json.dumps(csl, indent=1, ensure_ascii=False))
    print("\n".join(report))


if __name__ == "__main__":
    main()
