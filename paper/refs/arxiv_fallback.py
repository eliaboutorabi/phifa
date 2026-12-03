"""Fallback for the arXiv API (export.arxiv.org/api/query), which answers HTTP 429 when it is busy.

Builds the same Atom feed from the public abstract pages (arxiv.org/abs/<id>), from the citation
meta tags that arXiv publishes for every paper (title, authors, first-version date, abstract) and the
page's journal-reference, DOI and primary-category fields, so that verify.py and make_bib.py can
parse it unchanged. Used only when the API refuses; the records are the same arXiv records.
"""
from __future__ import annotations

import html
import re
import time
import urllib.request
from xml.sax.saxutils import escape, quoteattr

UA = {"User-Agent": "phifa-citation-check/1.0 (research; python urllib)"}


def _page(aid: str) -> str:
    for attempt in range(4):
        try:
            req = urllib.request.Request(f"https://arxiv.org/abs/{aid}", headers=UA)
            with urllib.request.urlopen(req, timeout=40) as r:
                return r.read().decode("utf-8")
        except Exception as e:  # noqa: BLE001
            err = e
            time.sleep(3 * (attempt + 1))
    raise err


def _meta(page: str, name: str) -> list[str]:
    return [html.unescape(m) for m in re.findall(rf'<meta name="{name}" content="([^"]*)"', page)]


def entry(aid: str) -> str:
    """One Atom <entry> for arXiv id `aid`, as the API would return it."""
    p = _page(aid)
    title = _meta(p, "citation_title")[0]
    # citation_author is "Family, Given"; the API gives "Given Family"
    authors = [" ".join(reversed([s.strip() for s in a.split(",", 1)])) if "," in a else a
               for a in _meta(p, "citation_author")]
    y, mth, d = _meta(p, "citation_date")[0].split("/")
    abstract = (_meta(p, "citation_abstract") or [""])[0]
    jr = re.search(r'<td class="tablecell jref">(.*?)</td>', p, re.S)
    doi = re.search(r'<td class="tablecell doi">.*?doi\.org/([^"\s<]+)', p, re.S)
    prim = re.search(r'primary-subject">[^<(]*\(([^)]+)\)<', p)
    parts = [f"<entry><id>http://arxiv.org/abs/{aid}v1</id>",
             f"<published>{y}-{mth}-{d}T00:00:00Z</published>",
             f"<title>{escape(title)}</title><summary>{escape(abstract)}</summary>"]
    parts += [f"<author><name>{escape(a)}</name></author>" for a in authors]
    if doi:
        parts.append(f"<arxiv:doi>{escape(html.unescape(doi.group(1)))}</arxiv:doi>")
    if jr:
        parts.append(f"<arxiv:journal_ref>{escape(html.unescape(jr.group(1).strip()))}</arxiv:journal_ref>")
    if prim:
        parts.append(f"<arxiv:primary_category term={quoteattr(prim.group(1))}/>")
    parts.append("</entry>")
    return "".join(parts)


def feed(ids: list[str], pause: float = 1.0) -> bytes:
    """An Atom feed with one entry per id (namespaces as in the API)."""
    out = ['<?xml version="1.0" encoding="UTF-8"?>',
           '<feed xmlns="http://www.w3.org/2005/Atom" xmlns:arxiv="http://arxiv.org/schemas/atom">']
    for aid in ids:
        out.append(entry(aid))
        time.sleep(pause)
    out.append("</feed>")
    return "\n".join(out).encode("utf-8")
