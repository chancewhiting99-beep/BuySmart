# Regenerates FlipFund brand images from simple shapes and locally installed fonts.
# Usage: python3 scripts/generate-brand-images.py (requires Pillow)
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / "public"
BG = "#10243e"
PANEL = "#10243e"
ACCENT = "#c6f36b"
TEXT = "#edf3f8"
MUTED = "#91a2b4"
DARK = "#10243e"

def font(size, bold=True):
    names = [
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf" if bold else "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
        "DejaVuSans-Bold.ttf" if bold else "DejaVuSans.ttf",
    ]
    for name in names:
        try:
            return ImageFont.truetype(name, size)
        except OSError:
            pass
    return ImageFont.load_default(size=size)

def icon(size, rounded=True):
    scale = 4
    n = size * scale
    im = Image.new("RGBA", (n, n), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    if rounded:
        d.rounded_rectangle((0, 0, n - 1, n - 1), radius=round(n * 14 / 64), fill=ACCENT)
    else:
        d.rectangle((0, 0, n - 1, n - 1), fill=ACCENT)
    u = n / 64
    def stroke(points):
        pts = [(x * u, y * u) for x, y in points]
        d.line(pts, fill=DARK, width=round(7 * u), joint="curve")
        for x, y in pts:
            rad = 3.5 * u
            d.ellipse((x-rad, y-rad, x+rad, y+rad), fill=DARK)
    stroke([(19, 48), (19, 17), (45, 17)])
    stroke([(19, 32), (38, 32)])
    d.ellipse((39*u, 40*u, 49*u, 50*u), fill=DARK)
    return im.resize((size, size), Image.Resampling.LANCZOS)

def main():
    PUBLIC.mkdir(exist_ok=True)
    (PUBLIC / "favicon.svg").write_text('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#c6f36b"/><path d="M19 48V17h26M19 32h19" fill="none" stroke="#10243e" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><circle cx="44" cy="45" r="5" fill="#10243e"/></svg>\n')
    icon(32).save(PUBLIC / "favicon-32x32.png")
    icon(180, rounded=False).convert("RGB").save(PUBLIC / "apple-touch-icon.png")
    icon(64).save(PUBLIC / "favicon.ico", sizes=[(16, 16), (32, 32), (48, 48)])

    im = Image.new("RGB", (1200, 630), BG)
    d = ImageDraw.Draw(im)
    for y in range(630):
        t = y / 629
        a, b = (28, 56, 92), (16, 36, 62)
        d.line((0, y, 1200, y), fill=tuple(round(a[i] * (1 - t) + b[i] * t) for i in range(3)))
    d.rounded_rectangle((48, 48, 1151, 581), radius=28, outline="#263648", width=2)
    mark = icon(116)
    im.paste(mark, (104, 166), mark)
    d.text((248, 224), "FlipFund", font=font(100), fill=TEXT, anchor="lm")
    d.rounded_rectangle((106, 326, 226, 334), radius=4, fill=ACCENT)
    d.text((104, 374), "Ecommerce marketing workspace", font=font(46, False), fill=TEXT)
    d.text((104, 442), "Every flip funds the next.", font=font(32, False), fill=ACCENT)
    im.save(PUBLIC / "og-image.png", optimize=True)

if __name__ == "__main__":
    main()
