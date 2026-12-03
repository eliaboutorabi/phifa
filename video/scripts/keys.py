"""Load API keys for the video scripts without printing them.

Keys are read, in order, from the environment, from the file named by PHIFA_KEYS, and from
~/.phifa/keys.env. The file holds lines of the form NAME=value. Never commit a key file:
keys.env is listed in .gitignore.
"""

from __future__ import annotations

import os
from pathlib import Path


def _read(path: Path) -> dict[str, str]:
    out: dict[str, str] = {}
    if not path.is_file():
        return out
    for line in path.read_text().splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        out[k.strip()] = v.strip().strip("'\"")
    return out


def key(name: str) -> str:
    if os.environ.get(name):
        return os.environ[name]
    for p in (os.environ.get("PHIFA_KEYS"), str(Path.home() / ".phifa" / "keys.env")):
        if p:
            v = _read(Path(p)).get(name)
            if v:
                return v
    raise SystemExit(f"{name} not found: set it in the environment or in ~/.phifa/keys.env")
