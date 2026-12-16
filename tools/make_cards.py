"""Generate the 7 AR marker cards, a printable A4 PDF and the app icons.

The cards are designed for image tracking: busy, high-contrast, non-repeating
patterns give MindAR many feature points to lock on to.
Usage:  python3 tools/make_cards.py app
"""
import math
import random
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

APP = Path(sys.argv[1] if len(sys.argv) > 1 else "app")
CARDS = APP / "assets" / "cards"
ICONS = APP / "assets" / "icons"
CARDS.mkdir(parents=True, exist_ok=True)
ICONS.mkdir(parents=True, exist_ok=True)

TOPICS = [
    ("4.1", "Sexual and Asexual Reproduction", "#E86A5C"),
    ("4.2", "Human Reproductive System", "#4F8FE8"),
    ("4.3", "Menstrual Cycle", "#C45AB3"),
    ("4.4", "Fertilisation and Pregnancy", "#F0A33A"),
    ("4.5", "Development of Foetus and Baby", "#3DAA7D"),
    ("4.6", "Infertility and Contraception", "#7A6BE0"),
    ("4.7", "Plant Reproduction", "#E0B81F"),
]
INK = "#25326B"          # Knowledge Navy
ORANGE = "#F04D28"       # Life Orange
CREAM = "#F4EEE3"        # Learning Cream
BRAND_FONT = APP / "fonts"
SYMBOL = APP / "assets" / "brand" / "symbol.png"
W, H = 1000, 1300


def font(size, bold=True):
    f = BRAND_FONT / ("poppins-700.woff2" if bold else "poppins-500.woff2")
    if f.exists():
        return ImageFont.truetype(str(f), size)
    for p in [
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf" if bold else "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
        "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",
    ]:
        if Path(p).exists():
            return ImageFont.truetype(p, size)
    return ImageFont.load_default()


def hex2rgb(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def mix(c, k, other=(255, 255, 255)):
    return tuple(int(a + (b - a) * k) for a, b in zip(c, other))


def pattern(d, box, color, seed):
    """Dense, random, asymmetric shapes = lots of trackable corners."""
    rnd = random.Random(seed)
    x0, y0, x1, y1 = box
    base = hex2rgb(color)
    # brand palette only: navy, orange, white, cream and their tints
    palette = [hex2rgb(INK), hex2rgb(ORANGE), (255, 255, 255), mix(hex2rgb(INK), 0.55), mix(hex2rgb(ORANGE), 0.5), (0xEA, 0xE2, 0xD3)]
    for _ in range(260):
        c = rnd.choice(palette)
        kind = rnd.random()
        cx, cy = rnd.uniform(x0, x1), rnd.uniform(y0, y1)
        s = rnd.uniform(14, 70)
        if kind < 0.3:
            d.ellipse([cx - s, cy - s, cx + s, cy + s], fill=c)
        elif kind < 0.55:
            ang = rnd.uniform(0, math.pi)
            pts = [(cx + s * math.cos(ang + k * 2.1), cy + s * math.sin(ang + k * 2.1)) for k in range(3)]
            d.polygon(pts, fill=c)
        elif kind < 0.8:
            d.rectangle([cx - s, cy - s * 0.6, cx + s, cy + s * 0.6], fill=c)
        else:
            d.line([cx - s * 1.5, cy - s, cx + s * 1.5, cy + s], fill=c, width=rnd.randint(6, 14))
    # small high-contrast dots for extra detail
    for _ in range(200):
        cx, cy = rnd.uniform(x0, x1), rnd.uniform(y0, y1)
        r = rnd.uniform(3, 8)
        d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=rnd.choice([hex2rgb(INK), (255, 255, 255)]))


def wrap(text, f, maxw, d):
    words, lines, cur = text.split(), [], ""
    for w in words:
        t = (cur + " " + w).strip()
        if d.textlength(t, font=f) <= maxw:
            cur = t
        else:
            lines.append(cur)
            cur = w
    lines.append(cur)
    return lines


def make_card(i, num, title, color):
    img = Image.new("RGB", (W, H), CREAM)
    d = ImageDraw.Draw(img)
    pad = 40
    # pattern area
    box = (pad, pad, W - pad, H - 330)
    layer = Image.new("RGB", (W, H), hex2rgb(CREAM))
    pattern(ImageDraw.Draw(layer), box, color, seed=1000 + i * 77)
    mask = Image.new("L", (W, H), 0)
    ImageDraw.Draw(mask).rounded_rectangle(box, radius=40, fill=255)
    img.paste(layer, (0, 0), mask)
    # number badge (asymmetric position helps tracking orientation)
    bx, by = 80 + (i % 3) * 30, 80
    d.rounded_rectangle([bx, by, bx + 230, by + 130], radius=30, fill=INK)
    f_num = font(92)
    tw = d.textlength(num, font=f_num)
    d.text((bx + 115 - tw / 2, by + 14), num, font=f_num, fill="white")
    # bottom title panel
    d.rounded_rectangle([pad, H - 300, W - pad, H - pad], radius=40, fill=INK)
    f_small = font(34, False)
    d.text((pad + 60, H - 270), f"ReproScience AR  ·  Card {i + 1} of 7", font=f_small, fill=mix(hex2rgb(ORANGE), 0.35))
    # brand symbol on a white tile, top right (clear space kept around it)
    if SYMBOL.exists():
        sym = Image.open(SYMBOL).convert("RGBA")
        k = 120 / sym.width
        sym = sym.resize((120, round(sym.height * k)), Image.LANCZOS)
        tx, ty = W - 80 - 170, 80
        d.rounded_rectangle([tx, ty, tx + 170, ty + 170], radius=28, fill="white")
        img.paste(sym, (tx + 25, ty + (170 - sym.height) // 2), sym)
    f_t = font(58)
    y = H - 215
    for line in wrap(title, f_t, W - 2 * pad - 100, d)[:2]:
        d.text((pad + 60, y), line, font=f_t, fill="white")
        y += 70
    d.rectangle([0, 0, W - 1, H - 1], outline="#D6CCBA", width=3)
    out = CARDS / f"card-{i + 1}.png"
    img.save(out)
    return img


def make_pdf(cards):
    # A4 at 300 dpi; cards printed 8.5 x 11 cm, 4 per page with cut lines
    PW, PH = 2480, 3508
    pages = []
    for p in range(0, len(cards), 4):
        page = Image.new("RGB", (PW, PH), "white")
        d = ImageDraw.Draw(page)
        d.text((150, 120), "ReproScience AR: AR cards (cut along the grey lines)", font=font(50), fill=INK)
        for k, c in enumerate(cards[p:p + 4]):
            x = 150 + (k % 2) * (W + 180)
            y = 300 + (k // 2) * (H + 200)
            page.paste(c, (x, y))
            d.rectangle([x - 2, y - 2, x + W + 1, y + H + 1], outline="#9AA1B2", width=2)
        pages.append(page)
    pages[0].save(CARDS / "ReproScience-AR-Cards.pdf", save_all=True, append_images=pages[1:], resolution=300)


def make_icons():
    for size in (192, 512):
        img = Image.new("RGB", (size, size), INK)
        d = ImageDraw.Draw(img)
        # diagonal gradient
        for yy in range(size):
            k = yy / size
            d.line([(0, yy), (size, yy)], fill=mix(hex2rgb("#4F8FE8"), k, hex2rgb("#C45AB3")))
        s = size / 192
        cx, cy, r = 96 * s, 98 * s, 52 * s
        top = [(cx, cy - r), (cx + r * 0.87, cy - r / 2), (cx, cy), (cx - r * 0.87, cy - r / 2)]
        left = [(cx - r * 0.87, cy - r / 2), (cx, cy), (cx, cy + r), (cx - r * 0.87, cy + r / 2)]
        right = [(cx + r * 0.87, cy - r / 2), (cx, cy), (cx, cy + r), (cx + r * 0.87, cy + r / 2)]
        d.polygon(top, fill=(255, 255, 255))
        d.polygon(left, fill=(228, 234, 248))
        d.polygon(right, fill=(196, 206, 232))
        img.save(ICONS / f"icon-{size}.png")


if __name__ == "__main__":
    cards = [make_card(i, *t) for i, t in enumerate(TOPICS)]
    make_pdf(cards)
    print("cards, pdf and icons written to", CARDS, ICONS)
