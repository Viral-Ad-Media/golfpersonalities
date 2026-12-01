"""
Draws the branded infographic cards used in articles (hero cards for posts
without a photo, plus "at a glance" and checklist cards). Reads
content/article-images.json and writes JPEGs under public/.

    python3 scripts/make-article-images.py
"""
import json, os, math, random
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SPEC = os.path.join(ROOT, "content", "article-images.json")
W, H = 1200, 675
FONT_DIR = "/usr/share/fonts/opentype/inter"
def font(name, size):
    for n in (name, "Inter-Bold.otf"):
        p = os.path.join(FONT_DIR, n)
        if os.path.exists(p):
            return ImageFont.truetype(p, size)
    return ImageFont.load_default()

THEMES = {
    "green": ((20, 59, 15), (47, 138, 34), (252, 239, 72)),
    "fairway": ((37, 109, 27), (58, 166, 43), (255, 255, 255)),
    "night": ((24, 32, 28), (47, 138, 34), (252, 239, 72)),
    "sand": ((245, 238, 220), (196, 154, 18), (20, 59, 15)),
}

def wrap(draw, text, f, width):
    words, lines, cur = text.split(), [], ""
    for w in words:
        t = (cur + " " + w).strip()
        if draw.textlength(t, font=f) <= width:
            cur = t
        else:
            if cur: lines.append(cur)
            cur = w
    if cur: lines.append(cur)
    return lines

def background(theme, seed):
    bg, mid, accent = THEMES[theme]
    img = Image.new("RGB", (W, H), bg)
    d = ImageDraw.Draw(img, "RGBA")
    rnd = random.Random(seed)
    light = theme == "sand"
    ring = (0, 0, 0, 14) if light else (255, 255, 255, 12)
    cx, cy = W - 140 + rnd.randint(-40, 40), H - 60 + rnd.randint(-30, 30)
    for r in (520, 400, 280):
        d.ellipse([cx - r, cy - r, cx + r, cy + r], outline=ring, width=38)
    # fairway stripe
    d.polygon([(0, H), (0, H - 70), (W, H - 150), (W, H)], fill=(mid[0], mid[1], mid[2], 70))
    # flag
    fx, fy = W - 150, 120
    d.line([(fx, fy), (fx, fy + 170)], fill=(255, 255, 255, 200) if not light else (20, 59, 15, 200), width=6)
    d.polygon([(fx, fy), (fx + 70, fy + 24), (fx, fy + 48)], fill=accent if not light else (196, 154, 18))
    d.ellipse([fx - 40, fy + 162, fx + 40, fy + 182], fill=(0, 0, 0, 60))
    return img, d

def label(d, text, theme):
    bg, mid, accent = THEMES[theme]
    f = font("Inter-Bold.otf", 22)
    color = accent if theme != "sand" else (20, 59, 15)
    d.text((70, 58), text.upper(), font=f, fill=color)
    tl = d.textlength(text.upper(), font=f)
    d.line([(70, 92), (70 + tl, 92)], fill=color, width=3)

def card(spec):
    theme = spec.get("theme", "green")
    bg, mid, accent = THEMES[theme]
    ink = (255, 255, 255) if theme != "sand" else (20, 30, 20)
    sub = (235, 240, 232) if theme != "sand" else (60, 70, 60)
    img, d = background(theme, spec["file"])
    label(d, spec.get("label", "Golf Personalities"), theme)
    items = spec.get("items", [])
    maxw = W - 140 - (230 if not items else 120)
    size = 64 if not items else 46
    tf = font("InterDisplay-Bold.otf", size)
    lines = wrap(d, spec["title"], tf, maxw)
    while len(lines) > (4 if not items else 2) and size > 30:
        size -= 4
        tf = font("InterDisplay-Bold.otf", size)
        lines = wrap(d, spec["title"], tf, maxw)
    y = 130 if items else 190
    for ln in lines:
        d.text((70, y), ln, font=tf, fill=ink)
        y += int(size * 1.15)
    if spec.get("subtitle"):
        sf = font("Inter-Medium.otf", 28 if not items else 24)
        for ln in wrap(d, spec["subtitle"], sf, maxw)[:3]:
            d.text((70, y + 10), ln, font=sf, fill=sub)
            y += 38
        y += 10
    if items:
        y += 22
        n = len(items)
        two_cols = n > 5
        colw = (W - 160) // (2 if two_cols else 1)
        isz = 26 if two_cols or n > 4 else 28
        itf = font("Inter-Medium.otf", isz)
        bf = font("Inter-Bold.otf", isz - 4)
        rows = math.ceil(n / 2) if two_cols else n
        avail = H - 40 - y
        step = min(int(isz * 2.3), avail // max(1, rows))
        for i, it in enumerate(items):
            col, row = (i // rows, i % rows) if two_cols else (0, i)
            x = 70 + col * colw
            yy = y + row * step
            r = 19
            d.ellipse([x, yy, x + 2 * r, yy + 2 * r], fill=accent if theme != "sand" else (47, 138, 34))
            mark = str(i + 1) if spec.get("numbered", True) else "✓"
            mf = bf if mark != "✓" else font("Inter-Bold.otf", isz - 6)
            mw = d.textlength(mark, font=mf)
            d.text((x + r - mw / 2, yy + r - (isz - 4) * 0.62), mark, font=mf, fill=bg if theme != "sand" else (255, 255, 255))
            tl = wrap(d, it, itf, colw - 70)
            d.text((x + 2 * r + 16, yy + 4), tl[0] + (" …" if len(tl) > 1 and step < isz * 2.2 else ""), font=itf, fill=ink)
            if len(tl) > 1 and step >= isz * 2.2:
                d.text((x + 2 * r + 16, yy + 4 + isz * 1.15), tl[1], font=itf, fill=sub)
    foot = font("Inter-Bold.otf", 20)
    d.text((70, H - 48), "golfpersonalities.com", font=foot, fill=(sub[0], sub[1], sub[2]))
    out = os.path.join(ROOT, "public", spec["file"].lstrip("/"))
    os.makedirs(os.path.dirname(out), exist_ok=True)
    img.save(out, "JPEG", quality=84, optimize=True, progressive=True)
    return out

if __name__ == "__main__":
    specs = json.load(open(SPEC))
    for s in specs:
        card(s)
    print(f"Wrote {len(specs)} images")
