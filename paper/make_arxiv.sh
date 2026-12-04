#!/bin/sh
# Build the arXiv source bundle of the paper: main.tex, preamble.tex, main.bbl and only the
# sections, tables and figures the paper reads.  Run from paper/ after `latexmk -pdf main.tex`
# (arXiv does not need the .bib when main.bbl is present).  Output: build/phifa-arxiv.tar.gz
set -eu
cd "$(dirname "$0")"
[ -f main.bbl ] || { echo "main.bbl missing: run latexmk -pdf main.tex first" >&2; exit 1; }
OUT=build/arxiv
rm -rf "$OUT" && mkdir -p "$OUT/sections" "$OUT/tables" "$OUT/figures"
# \pdfoutput=1 in the first lines tells arXiv to use pdflatex (all figures are PDF).
{ printf '%s\n' '\pdfoutput=1'; cat main.tex; } > "$OUT/main.tex"
cp preamble.tex main.bbl "$OUT/"
cp sections/*.tex "$OUT/sections/"
for f in $(grep -ho '\\input{tables/[A-Za-z0-9_]*}' main.tex sections/*.tex | sed 's/.*{\(.*\)}/\1/' | sort -u); do
  cp "$f.tex" "$OUT/tables/"
done
for f in $(grep -ho '\\includegraphics\(\[[^]]*\]\)\{0,1\}{figures/[^}]*}' main.tex sections/*.tex tables/*.tex | sed 's/.*{\(.*\)}/\1/' | sort -u); do
  cp "$f" "$OUT/figures/"
done
cd "$OUT"
COPYFILE_DISABLE=1 tar --format=ustar -czf ../phifa-arxiv.tar.gz main.tex preamble.tex main.bbl sections tables figures
tar -tzf ../phifa-arxiv.tar.gz | grep -v '/$' | wc -l | xargs echo "files in build/phifa-arxiv.tar.gz:"
