"""Matplotlib style shared by all paper figures.

The paper is set in REVTeX 4.2 (reprint mode, two columns, 10 pt Times-like text). Figures are
drawn at their printed size, one column (COL_W) or the full text width (TEXT_W), and included
without scaling, so that 8 pt in a figure is 8 pt on the page. STIX matches the text face.
"""

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402

COL_W = 246 / 72.27     # REVTeX reprint \columnwidth, inches (3.40)
TEXT_W = 510 / 72.27    # REVTeX reprint \textwidth, inches (7.06)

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
        "font.serif": ["STIXGeneral", "DejaVu Serif"],
        "mathtext.fontset": "stix",
        "font.size": 8,
        "axes.titlesize": 8,
        "axes.titlelocation": "left",
        "axes.titlepad": 4,
        "axes.labelsize": 8,
        "axes.labelpad": 2.5,
        "axes.edgecolor": INK,
        "axes.labelcolor": INK,
        "axes.linewidth": 0.5,
        "axes.spines.top": False,
        "axes.spines.right": False,
        "axes.prop_cycle": matplotlib.cycler(color=PALETTE),
        "xtick.labelsize": 7,
        "ytick.labelsize": 7,
        "xtick.color": INK,
        "ytick.color": INK,
        "xtick.major.width": 0.5,
        "ytick.major.width": 0.5,
        "xtick.minor.width": 0.4,
        "ytick.minor.width": 0.4,
        "xtick.major.size": 2.5,
        "ytick.major.size": 2.5,
        "xtick.minor.size": 1.5,
        "ytick.minor.size": 1.5,
        "xtick.major.pad": 2,
        "ytick.major.pad": 2,
        "legend.fontsize": 7,
        "legend.frameon": False,
        "legend.handlelength": 1.6,
        "legend.handletextpad": 0.5,
        "legend.borderaxespad": 0.3,
        "legend.columnspacing": 1.2,
        "legend.labelspacing": 0.3,
        "figure.dpi": 150,
        "figure.constrained_layout.use": True,
        "figure.constrained_layout.h_pad": 0.02,
        "figure.constrained_layout.w_pad": 0.02,
        "figure.constrained_layout.hspace": 0.04,
        "figure.constrained_layout.wspace": 0.04,
        "savefig.dpi": 400,
        "savefig.bbox": "standard",
        "savefig.pad_inches": 0.0,
        "pdf.fonttype": 42,
        "lines.linewidth": 0.9,
        "lines.markersize": 3.5,
        "grid.color": LIGHT,
        "grid.linewidth": 0.4,
    })


def label(ax, letter: str, title: str = "") -> None:
    """Panel title in the paper's style: '(a) title', left-aligned above the axes."""
    ax.set_title(f"({letter}) {title}".rstrip(), loc="left", fontsize=8)
