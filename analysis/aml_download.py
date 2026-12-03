"""Download the two synthetic anti-money-laundering benchmarks of Study 5.

1. TransXion (Chen et al., KDD 2026; https://github.com/chaos-max/TransXion): data/tx.csv, served
   by GitHub's large-file store. 3,029,170 transactions among 47,526 accounts, 4,641 laundering.
   The repository states licences for its code only.
2. IBM AMLworld HI-Small (Altman et al., NeurIPS 2023 Datasets and Benchmarks; CDLA-Sharing-1.0).
   The official release is on Kaggle (ealtman2019/ibm-transactions-for-anti-money-laundering-aml),
   which needs an account; we use a public GitHub mirror of the two files and check that it has
   the official size: 5,078,345 transactions, 5,177 of them laundering.

The SHA-256 digests below are those of the files used in the paper.
Usage: python3 analysis/aml_download.py
"""
from __future__ import annotations

import hashlib
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
FILES = {
    ROOT / "data" / "transxion" / "tx.csv": (
        "https://media.githubusercontent.com/media/chaos-max/TransXion/main/data/tx.csv",
        "d6c345f07a8d8e26123dba5fe4f6572ef198e04fb94f9b53facb3fef6d197a35"),
    ROOT / "data" / "amlworld" / "HI-Small_Trans.csv": (
        "https://media.githubusercontent.com/media/maxxie114/csc871-anti-money-laundering-ibm-gnn/main/dataset/HI-Small_Trans.csv",
        "b19d39f515523373f991b689c07e11e7b0b95c17a2c27a87d91584ae16c5b040"),
    ROOT / "data" / "amlworld" / "HI-Small_Patterns.txt": (
        "https://raw.githubusercontent.com/maxxie114/csc871-anti-money-laundering-ibm-gnn/main/dataset/HI-Small_Patterns.txt",
        "7636c1d712168139ba0ff90f1b45aac9888d0ad46387084560886f204c03d6e6"),
}


def sha256(p: Path) -> str:
    h = hashlib.sha256()
    with open(p, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def main() -> None:
    for path, (url, digest) in FILES.items():
        path.parent.mkdir(parents=True, exist_ok=True)
        if not path.exists() or sha256(path) != digest:
            print(f"downloading {url}")
            req = urllib.request.Request(url, headers={"User-Agent": "research download script"})
            with urllib.request.urlopen(req) as r, open(path, "wb") as f:
                while chunk := r.read(1 << 20):
                    f.write(chunk)
        got = sha256(path)
        print(f"{path.relative_to(ROOT)}  {'ok' if got == digest else 'DIGEST MISMATCH ' + got}")
    import pandas as pd
    a = pd.read_csv(ROOT / "data" / "amlworld" / "HI-Small_Trans.csv", usecols=["Is Laundering"])
    assert len(a) == 5_078_345 and int(a["Is Laundering"].sum()) == 5_177, "not the official HI-Small"
    t = pd.read_csv(ROOT / "data" / "transxion" / "tx.csv", usecols=["Is Laundering"])
    assert len(t) == 3_029_170 and int(t["Is Laundering"].sum()) == 4_641
    print("row and label counts match the published figures")


if __name__ == "__main__":
    main()
