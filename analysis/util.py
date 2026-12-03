"""Small shared helpers for the analysis scripts."""
import json
import math
from pathlib import Path

import numpy as np


def _clean(o):
    if isinstance(o, dict):
        return {str(k): _clean(v) for k, v in o.items()}
    if isinstance(o, (list, tuple)):
        return [_clean(v) for v in o]
    if isinstance(o, (np.floating, float)):
        v = float(o)
        return v if math.isfinite(v) else None
    if isinstance(o, np.integer):
        return int(o)
    if isinstance(o, np.bool_):
        return bool(o)
    if isinstance(o, np.ndarray):
        return _clean(o.tolist())
    return o


def dump_json(path: Path, obj, compact: bool = False) -> None:
    """Write strict JSON (NaN and infinities become null)."""
    text = json.dumps(_clean(obj), allow_nan=False, separators=(",", ":") if compact else None,
                      indent=None if compact else 1, default=str)
    Path(path).write_text(text)
