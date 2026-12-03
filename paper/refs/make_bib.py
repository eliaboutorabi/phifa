"""Build paper/refs/paper.bib, a clean BibTeX file for the paper, from registry metadata only.

* DOI entries: the Crossref works record. The year is that of the journal issue in print when
  Crossref has it (the volume year a reader will look up), else the print date, else the issue
  date. Titles and names in all capitals are re-cased; HTML entities and tags are removed.
* arXiv entries: the arXiv record; when the arXiv record carries a journal reference (set by
  the authors), it is added as a note.
* Hand-verified entries (manual.bib) are appended unchanged.

Also writes years.json (key -> year used here) so the website bibliography can use the same
years. Run from this directory: python3 make_bib.py
"""
from __future__ import annotations

import csv
import html
import json
import re
import time
import urllib.parse
import urllib.request
from pathlib import Path

import arxiv_fallback

HERE = Path(__file__).parent
UA = {"User-Agent": "phifa-citation-check/1.0 (research; python urllib)"}
# Print years for articles whose Crossref record has only an online (advance-access) date.
# Each is the year of the printed volume; see MANUAL_VERIFICATION.md.
OVERRIDE = {
    "corsi2009": (2009, "J. Financial Econometrics vol. 7 (2009); Crossref has only the 2008 advance-access date"),
}
# arXiv records whose authors filed a journal reference: cite the published version, with the
# fields structured from that journal_ref text (kept verbatim in the comment).
PUBLISHED = {
    # "Journal of Machine Learning Research, 16 (2015), 77-102"
    "bubenik2015": ("article", {"journal": "Journal of Machine Learning Research", "volume": "16", "pages": "77--102", "year": "2015"}),
    # "Journal of Machine Learning Research 18 (2017), Number 8, 1-35"
    "adams2017": ("article", {"journal": "Journal of Machine Learning Research", "volume": "18", "number": "8", "pages": "1--35", "year": "2017"}),
    # "Tenth International Conference on Learning Representations (ICLR), 2022"
    "horn2022togl": ("inproceedings", {"booktitle": "Tenth International Conference on Learning Representations (ICLR)", "year": "2022"}),
    # "...; JMLR 22 (https://www.jmlr.org/papers/v22/20-325.html)"; volume 22 of JMLR is 2021
    "tauzin2021": ("article", {"journal": "Journal of Machine Learning Research", "volume": "22", "year": "2021", "url": "https://www.jmlr.org/papers/v22/20-325.html"}),
    # No journal_ref on arXiv; OpenAlex lists the ICML 2021 record at PMLR v139 (chen21o). Pages
    # not cited because we could not open the PMLR page from our environment.
    # The next three arXiv records carry no journal_ref, but the authors' arXiv comments state the
    # venue ("Published as a conference paper at ICLR 2017"; "In ICML 2019"; "Published in NIPS
    # 2017"); volume and pages of the latter two from OpenAlex (PMLR v97 wu19e; NIPS 30).
    "kipf2017": ("inproceedings", {"booktitle": "5th International Conference on Learning Representations (ICLR)", "year": "2017"}),
    "wu2019sgc": ("inproceedings", {"booktitle": "Proceedings of the 36th International Conference on Machine Learning (ICML)", "series": "Proceedings of Machine Learning Research", "volume": "97", "pages": "6861--6871", "year": "2019", "url": "https://proceedings.mlr.press/v97/wu19e.html"}),
    "hamilton2017": ("inproceedings", {"booktitle": "Advances in Neural Information Processing Systems 30 (NIPS 2017)", "pages": "1024--1034", "year": "2017"}),
    "chen2021zgcnets": ("inproceedings", {"booktitle": "Proceedings of the 38th International Conference on Machine Learning (ICML)", "series": "Proceedings of Machine Learning Research", "volume": "139", "year": "2021", "url": "https://proceedings.mlr.press/v139/chen21o.html"}),
}
# Author lists where the registry record is incomplete or inconsistent: Crossref has no given names
# for edelsbrunner2002 and initials only for mantegna1999; arXiv records spell Dłotko without
# diacritics, while his journal records use them. Names checked against the published articles.
NAMES = {
    "edelsbrunner2002": "Edelsbrunner, Herbert and Letscher, David and Zomorodian, Afra",
    "mantegna1999": "Mantegna, Rosario N.",
    "dlotko2019macro": "Dłotko, Paweł and Rudkin, Simon and Qiu, Wanling",
    "dlotko2022bmfinance": "Dłotko, Paweł and Qiu, Wanling and Rudkin, Simon",
    "dlotko2023datasaurus": "Dłotko, Paweł and Rudkin, Simon",
    # Crossref records the second author as "Lemesbow"; the printed article reads Lemeshow.
    "hosmer1980": "Hosmer, David W. and Lemeshow, Stanley",
}
# Titles reproduced as published but with an evident typo in the source: mark with [sic].
SIC = {"arvanitis2024": ("explocivity", "explocivity [sic]")}
# Page ranges where Crossref records only the first page (last page from OpenAlex biblio, checked
# against the printed article; see MANUAL_VERIFICATION.md).
PAGES = {"moran1950": "17--23"}
# Unsigned notices: Crossref has no author, so give natbib a sort/label key, and record what the
# notice corrects (Crossref "update-to" relation of the notice's DOI).
EXTRA = {"bao2022erratum": {"author": "{Journal of Accounting Research}",
                            "note": "Erratum to Bao et al. (2020), doi:10.1111/1475-679X.12292"}}
SMALL = {"a", "an", "and", "as", "at", "by", "for", "in", "of", "on", "or", "the", "to", "with", "via", "vs"}


def get(url: str) -> bytes:
    for attempt in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=40) as r:
                return r.read()
        except Exception as e:  # noqa: BLE001
            err = e
            time.sleep(2 * (attempt + 1))
    raise err


def clean(s: str) -> str:
    s = html.unescape(re.sub(r"<[^>]+>", "", s or ""))
    return re.sub(r"\s+", " ", s).strip()


def recase_title(t: str) -> str:
    if t.upper() != t:
        return t
    words = t.lower().split()
    out = [w if (i and w in SMALL) else w[:1].upper() + w[1:] for i, w in enumerate(words)]
    return " ".join(out)


def recase_name(n: str) -> str:
    def word(w: str) -> str:
        if w.upper() != w or not any(c.isalpha() for c in w) or re.fullmatch(r"[A-Z]\.", w):
            return w
        return "-".join(p[:1].upper() + p[1:].lower() for p in w.split("-"))
    return " ".join(word(w) for w in n.split())


def tex(s: str) -> str:
    s = s.replace("\\", "").replace("&", r"\&").replace("%", r"\%").replace("$", r"\$").replace("#", r"\#")
    s = s.replace("_", r"\_").replace("–", "--").replace("—", "---").replace("’", "'").replace("‘", "`")
    s = s.replace("“", "``").replace("”", "''")
    return s


SOURCE: dict = {}


def year_of(m: dict) -> int | None:
    for path in (("journal-issue", "published-print"), ("published-print",), ("journal-issue", "published-online"),
                 ("issued",), ("published-online",)):
        d = m
        for p in path:
            d = d.get(p, {}) if isinstance(d, dict) else {}
        parts = d.get("date-parts") if isinstance(d, dict) else None
        if parts and parts[0] and parts[0][0]:
            SOURCE[m.get("DOI")] = ".".join(path)
            return int(parts[0][0])
    return None


def crossref_entry(key: str, doi: str) -> tuple[str, int]:
    m = json.loads(get("https://api.crossref.org/works/" + urllib.parse.quote(doi)))["message"]
    authors = m.get("author") or m.get("editor") or []
    names = []
    for a in authors:
        if "family" in a:
            names.append(f"{recase_name(clean(a['family']))}, {recase_name(clean(a.get('given', '')))}".strip(", "))
        else:
            names.append("{" + clean(a.get("name", "")) + "}")
    title = recase_title(clean(" ".join(m.get("title", [])))).rstrip("*").strip()
    sub = clean(" ".join(m.get("subtitle", [])))
    if sub and sub.lower() not in title.lower():
        title = f"{title}: {recase_title(sub)}"
    venue = clean(" ".join(m.get("container-title", [])))
    year = OVERRIDE.get(key, (year_of(m),))[0]
    typ = m.get("type")
    f = {"author": " and ".join(names), "title": "{" + tex(title) + "}", "year": str(year), "doi": doi}
    if typ == "journal-article":
        kind = "article"
        f["journal"] = tex(venue)
    elif typ in ("proceedings-article", "book-chapter"):
        kind = "inproceedings" if typ == "proceedings-article" else "incollection"
        f["booktitle"] = tex(venue)
        if m.get("publisher"):
            f["publisher"] = tex(clean(m["publisher"]))
    elif typ in ("book", "monograph", "edited-book"):
        kind = "book"
        f["publisher"] = tex(clean(m.get("publisher", "")))
    else:
        kind = "misc"
        f["howpublished"] = tex(venue or clean(m.get("publisher", "")))
    if m.get("volume"):
        f["volume"] = m["volume"]
    if m.get("issue"):
        f["number"] = m["issue"]
    if key in PAGES:
        f["pages"] = PAGES[key]
    elif m.get("page"):
        f["pages"] = m["page"].replace("-", "--")
    elif m.get("article-number"):
        f["pages"] = m["article-number"]
    f.update(EXTRA.get(key, {}))
    if key in NAMES:
        f["author"] = NAMES[key]
    if key in SIC:
        f["title"] = f["title"].replace(*SIC[key])
    body = ",\n".join(f"  {k} = {{{v}}}" for k, v in f.items() if v and v != "None")
    return f"@{kind}{{{key},\n{body}\n}}\n", year


def arxiv_entries(items: dict[str, str]) -> dict[str, tuple[str, int]]:
    url = "https://export.arxiv.org/api/query?id_list=" + ",".join(items.values()) + "&max_results=200"
    try:
        x = get(url).decode()
    except Exception as e:  # noqa: BLE001  (HTTP 429 when the API is busy)
        print("arXiv API failed, reading the abstract pages instead:", e)
        x = arxiv_fallback.feed(list(items.values())).decode()
    out = {}
    for e in x.split("<entry>")[1:]:
        aid = re.search(r"<id>http://arxiv.org/abs/([^<]+)</id>", e).group(1)
        key = next(k for k, v in items.items() if aid.split("v")[0] == v)
        title = clean(re.search(r"<title>(.*?)</title>", e, re.S).group(1))
        authors = [clean(a) for a in re.findall(r"<name>(.*?)</name>", e)]
        year = int(re.search(r"<published>(\d{4})", e).group(1))
        jr = re.search(r"<arxiv:journal_ref[^>]*>(.*?)</arxiv:journal_ref>", e, re.S)
        prim = re.search(r'<arxiv:primary_category[^>]*term="([^"]+)"', e)
        f = {"author": " and ".join(authors), "title": "{" + tex(title) + "}", "year": str(year),
             "eprint": aid.split("v")[0], "archiveprefix": "arXiv",
             "primaryclass": prim.group(1) if prim else "", "howpublished": f"arXiv:{aid.split('v')[0]}"}
        kind = "misc"
        if key in PUBLISHED:
            kind, extra = PUBLISHED[key]
            f = {"author": f["author"], "title": f["title"], **extra, "eprint": f["eprint"], "archiveprefix": "arXiv"}
            year = int(extra["year"])
        elif jr:
            f["note"] = "Published in " + tex(clean(jr.group(1)))
        if key in NAMES:
            f["author"] = NAMES[key]
        body = ",\n".join(f"  {k} = {{{v}}}" for k, v in f.items() if v)
        out[key] = (f"@{kind}{{{key},\n{body}\n}}\n", year)
    return out


def main() -> None:
    rows = list(csv.DictReader(open(HERE / "candidates.tsv"), delimiter="\t"))
    entries, years = {}, {}
    arx = {}
    for r in rows:
        k, doi, aid = r["key"], (r.get("doi") or "").strip(), (r.get("arxiv") or "").strip()
        if doi:
            try:
                entries[k], years[k] = crossref_entry(k, doi)
            except Exception as e:  # noqa: BLE001
                print("crossref failed", k, doi, e)
            time.sleep(0.3)
        elif aid:
            arx[k] = aid
    for k, (b, y) in arxiv_entries(arx).items():
        entries[k], years[k] = b, y
    manual = (HERE / "manual.bib").read_text()
    for k in re.findall(r"@\w+\{([^,]+),", manual):
        y = re.search(r"@\w+\{" + re.escape(k) + r",.*?year = \{(\d{4})\}", manual, re.S)
        if y:
            years[k] = int(y.group(1))
    text = "% Generated by make_bib.py from Crossref and arXiv records, plus manual.bib. Do not edit.\n\n"
    text += "\n".join(entries[k] for k in sorted(entries)) + "\n" + manual
    (HERE / "paper.bib").write_text(text)
    (HERE / "years.json").write_text(json.dumps(years, indent=1, sort_keys=True))
    for k, r in ((r["key"], r) for r in rows):
        d = (r.get("doi") or "").strip()
        if d and SOURCE.get(d, "").startswith(("issued", "published-online", "journal-issue.published-online")):
            print("year from", SOURCE[d], k, years.get(k))
    print(len(entries), "registry entries,", len(re.findall(r"@\w+\{", manual)), "manual")


if __name__ == "__main__":
    main()
