"""Download the four public datasets used in the paper into data/raw/.

1. Daily closes of the S&P 500 (^GSPC), Dow Jones Industrial Average (^DJI),
   NASDAQ Composite (^IXIC), Russell 2000 (^RUT) and the CBOE VIX (^VIX)
   from the Yahoo Finance chart endpoint.
2. Bao, Ke, Li, Yu & Zhang (2020, JAR) AAER fraud panel from
   https://github.com/JarFraud/FraudDetection.
3. UCI Taiwanese Bankruptcy Prediction (doi:10.24432/C5004D, CC BY 4.0).
4. The Elliptic Bitcoin transaction graph (Weber et al. 2019), from the mirror used by PyTorch
   Geometric (the original release is on Kaggle, which needs an account).

Usage:  python analysis/download_data.py
"""

from __future__ import annotations

import csv
import datetime as dt
import io
import json
import urllib.parse
import urllib.request
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "data" / "raw"
UA = {"User-Agent": "Mozilla/5.0 (research download script)"}


def fetch(url: str) -> bytes:
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=120) as r:
        return r.read()


def yahoo(symbol: str, out: Path) -> None:
    url = ("https://query1.finance.yahoo.com/v8/finance/chart/" + urllib.parse.quote(symbol) +
           "?period1=0&period2=1796000000&interval=1d&events=history")
    r = json.loads(fetch(url))["chart"]["result"][0]
    ts, q = r["timestamp"], r["indicators"]["quote"][0]
    off = r["meta"].get("gmtoffset", 0)
    with open(out, "w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["date", "open", "high", "low", "close", "volume"])
        for i, t in enumerate(ts):
            day = dt.datetime.fromtimestamp(t + off, dt.UTC).date()
            w.writerow([day, q["open"][i], q["high"][i], q["low"][i], q["close"][i], q["volume"][i]])
    print(f"{symbol}: {len(ts)} rows -> {out.relative_to(ROOT)}")


def main() -> None:
    (RAW / "indices").mkdir(parents=True, exist_ok=True)
    for name, sym in {"GSPC": "^GSPC", "DJI": "^DJI", "IXIC": "^IXIC", "RUT": "^RUT", "VIX": "^VIX"}.items():
        yahoo(sym, RAW / "indices" / f"{name}.csv")

    (RAW / "jar").mkdir(parents=True, exist_ok=True)
    p = RAW / "jar" / "data_FraudDetection_JAR2020.csv"
    p.write_bytes(fetch("https://raw.githubusercontent.com/JarFraud/FraudDetection/master/"
                        "data_FraudDetection_JAR2020.csv"))
    print(f"JAR fraud panel -> {p.relative_to(ROOT)}")

    (RAW / "taiwan").mkdir(parents=True, exist_ok=True)
    z = zipfile.ZipFile(io.BytesIO(fetch(
        "https://archive.ics.uci.edu/static/public/572/taiwanese+bankruptcy+prediction.zip")))
    (RAW / "taiwan" / "data.csv").write_bytes(z.read("data.csv"))
    print("UCI Taiwan bankruptcy -> data/raw/taiwan/data.csv")

    (RAW / "elliptic").mkdir(parents=True, exist_ok=True)
    for name in ("elliptic_txs_features", "elliptic_txs_edgelist", "elliptic_txs_classes"):
        z = zipfile.ZipFile(io.BytesIO(fetch(f"https://data.pyg.org/datasets/elliptic/{name}.csv.zip")))
        (RAW / "elliptic" / f"{name}.csv").write_bytes(z.read(f"{name}.csv"))
        print(f"Elliptic -> data/raw/elliptic/{name}.csv")


if __name__ == "__main__":
    main()
