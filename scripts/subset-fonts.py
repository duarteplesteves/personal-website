"""Cut DM Sans down to what the site uses and write the @font-face rules into src/site.css.

Run by hand, then commit public/assets/fonts/ and src/site.css:

    python3 -m venv /tmp/fonts-venv && /tmp/fonts-venv/bin/pip install 'fonttools[woff]==4.60.2'
    /tmp/fonts-venv/bin/python scripts/subset-fonts.py

Rerun when `node --test test/fonts.test.js` fails: content uses a character outside the core
file, or site.css uses a weight outside WEIGHTS. Each font becomes two files:

- core (preloaded): ASCII, common punctuation, and every character in content/ and src/, so
  today no page needs the extended file and no text is shaped across two files (which would
  lose kerning).
- extended: the rest of Latin-1 and Latin Extended-A, behind unicode-range.

Characters outside both, such as CJK, keep falling back to system fonts.
"""

import glob
import io
import re
import subprocess
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parent.parent
SOURCES = ROOT / "scripts/font-sources"
OUTPUT = ROOT / "public/assets/fonts"
STYLESHEET = ROOT / "src/site.css"

# Weights in site.css: 400 body, 500 h3/current nav, 600 h1, 650 h2, so the roman drops the
# light half of its wght axis. Italic only appears in reflections (`.book-list blockquote`) at
# 400, so its weight is fixed. Only a whole side of the axis can go without touching the
# outlines that remain; capping at 650 would save 1.3 kB more but rounds outlines at 500-650.
# opsz keeps its full 9-40 range: font-optical-sizing follows the reader's default font size.
WEIGHTS = {"normal": (400, 1000), "italic": (400, 400)}
FONTS = {"normal": "dm-sans-variable.woff2", "italic": "dm-sans-italic-variable.woff2"}
# Chrome turns these on by default and they change rendering here. Dropped: locl (only
# Turkish, Romanian and similar), calt (only icon names like "arrow_right"), and opt-in ones.
FEATURES = ["ccmp", "kern", "liga", "mark", "mkmk"]

ASCII = set(range(0x20, 0x7F))
PUNCTUATION = {ord(c) for c in "‘’“”–—…"}
LATIN = set(range(0xA0, 0x180))  # Latin-1 Supplement and Latin Extended-A


def used_characters():
    files = glob.glob(str(ROOT / "content/**/*.yaml"), recursive=True)
    files += glob.glob(str(ROOT / "src/**/*.*"), recursive=True)
    return {ord(c) for path in files for c in Path(path).read_text(encoding="utf-8")}


def unicode_range(codepoints):
    runs = []
    for c in sorted(codepoints):
        if runs and c == runs[-1][1] + 1:
            runs[-1][1] = c
        else:
            runs.append([c, c])
    return ", ".join(f"U+{a:X}" if a == b else f"U+{a:X}-{b:X}" for a, b in runs)


def limit_weight(font, low, high):
    """Drop the wght variations that can't apply between low and high, leaving the rest as is.

    fontTools' instancer would also do this, but it re-encodes every delta it keeps, which
    moves points by up to half a unit and visibly changes antialiasing.
    """
    axis = next(axis for axis in font["fvar"].axes if axis.axisTag == "wght")
    assert low == axis.defaultValue and high in (low, axis.maxValue), "only whole sides can go"
    gvar = font["gvar"]
    for glyph in font.getGlyphOrder():
        # A tuple with a positive wght peak only acts above the default, a negative one below.
        gvar.variations[glyph] = [
            variation
            for variation in gvar.variations.get(glyph, [])
            if variation.axes.get("wght", (0, 0, 0))[1] == 0
            or (high > low and variation.axes["wght"][1] > 0)
        ]
    axis.minValue, axis.maxValue = low, high
    fvar = font["fvar"]
    fvar.instances = [i for i in fvar.instances if low <= i.coordinates["wght"] <= high]


def build(style, codepoints):
    # recalcBBoxes=False keeps the original font bounding box: the smaller one fontTools would
    # compute after dropping glyphs makes Chrome on macOS antialias text slightly differently.
    font = TTFont(SOURCES / FONTS[style], recalcBBoxes=False, recalcTimestamp=False)
    limit_weight(font, *WEIGHTS[style])
    options = subset.Options()
    options.flavor = "woff2"
    options.layout_features = FEATURES
    options.drop_tables += ["STAT"]  # only OS font menus read it
    options.notdef_outline = True
    # Without glyph names (post format 3) Chrome on macOS antialiases some text differently.
    options.glyph_names = True
    # There is no glyph hinting to drop; keeping hinting on keeps prep, 7 bytes of dropout
    # control that Windows rasterisers may read. gasp stays for the same reason.
    options.hinting = True
    subsetter = subset.Subsetter(options)
    subsetter.populate(unicodes=codepoints)
    subsetter.subset(font)
    buffer = io.BytesIO()
    font.save(buffer)
    return buffer.getvalue(), set(TTFont(io.BytesIO(buffer.getvalue())).getBestCmap())


def main():
    license_text = (OUTPUT / "OFL.txt").read_text(encoding="utf-8")
    # A Reserved Font Name would require renaming the subset fonts.
    assert "with Reserved Font Name" not in license_text, "DM Sans now has a Reserved Font Name"

    core_wanted = ASCII | PUNCTUATION | used_characters()
    rules = []
    dropped = set()
    for style in ("normal", "italic"):
        available = set(TTFont(SOURCES / FONTS[style]).getBestCmap())
        core_bytes, core = build(style, core_wanted & available)
        extended_bytes, extended = build(style, (LATIN - core) & available)
        assert core == core_wanted & available, "core is missing characters"
        assert extended == (LATIN - core) & available and not core & extended
        dropped |= {c for c in available - core - extended if c >= 0x20}  # not control characters
        prefix = "dm-sans" if style == "normal" else "dm-sans-italic"
        weight = WEIGHTS[style]
        for part, data, codepoints in (("core", core_bytes, core), ("extended", extended_bytes, extended)):
            name = f"{prefix}-{part}.woff2"
            (OUTPUT / name).write_bytes(data)
            print(f"{name}: {len(data)} bytes, {len(codepoints)} characters")
            rules.append(
                "@font-face {\n"
                '  font-family: "DM Sans";\n'
                f'  src: url("/assets/fonts/{name}") format("woff2");\n'
                f"  font-style: {style};\n"
                f"  font-weight: {' '.join(str(w) for w in sorted(set(weight)))};\n"
                "  font-display: swap;\n"
                f"  unicode-range: {unicode_range(codepoints)};\n"
                "}"
            )

    css = STYLESHEET.read_text(encoding="utf-8")
    # test/fonts.test.js reads this list: content using one of these characters needs a rerun.
    left_out = f"/* Left to system fonts though DM Sans has them: {unicode_range(dropped)}. */"
    block = "\n".join(["/* Generated by scripts/subset-fonts.py. */", *rules, left_out, "/* End of generated fonts. */"])
    css, count = re.subn(r"/\* Generated by scripts/subset-fonts\.py\. \*/.*?/\* End of generated fonts\. \*/", lambda _: block, css, flags=re.S)
    assert count == 1, "src/site.css lost its generated font markers"
    STYLESHEET.write_text(css, encoding="utf-8")
    subprocess.run(["nub", "exec", "oxfmt", "--write", str(STYLESHEET)], check=True, cwd=ROOT)


main()
