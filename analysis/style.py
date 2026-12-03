"""Matplotlib style shared by all paper figures."""

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402

NAVY = "#0c1222"
INK = "#1d2433"
GOLD = "#b8893a"
TEAL = "#1f9e96"
VIOLET = "#6b5bd6"
ROSE = "#d0587e"
BLUE = "#3a72c9"
GREY = "#8a8f99"
LIGHT = "#d9dde3"

PALETTE = [BLUE, GOLD, TEAL, ROSE, VIOLET, GREY]


def setup() -> None:
    plt.rcParams.update({
        "font.family": "serif",
        "font.serif": ["DejaVu Serif"],
        "mathtext.fontset": "dejavuserif",
        "font.size": 9,
        "axes.titlesize": 9.5,
        "axes.labelsize": 9,
        "axes.edgecolor": INK,
        "axes.linewidth": 0.6,
        "axes.spines.top": False,
        "axes.spines.right": False,
        "axes.prop_cycle": matplotlib.cycler(color=PALETTE),
        "xtick.labelsize": 8,
        "ytick.labelsize": 8,
        "xtick.major.width": 0.6,
        "ytick.major.width": 0.6,
        "legend.fontsize": 7.5,
        "legend.frameon": False,
        "figure.dpi": 150,
        "savefig.dpi": 300,
        "savefig.bbox": "tight",
        "savefig.pad_inches": 0.03,
        "lines.linewidth": 1.0,
        "grid.color": LIGHT,
        "grid.linewidth": 0.5,
    })
