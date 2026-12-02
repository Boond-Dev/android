"""Generate the Google Play graphics for Boond.

Run from the repository root:

    python docs/play-store/tools/make-assets.py

Sources: the transparent launcher foreground (the Boond drop) and the brand
colours used by the Android client. Everything written here is deterministic, so
re-running after a logo change regenerates identical layouts.
"""
import os
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
OUT = os.path.join(ROOT, "docs", "play-store", "graphics")
BRAND = os.path.join(OUT, "brand")

DROP_SRC = os.path.join(
    ROOT, "android/app/src/main/res/mipmap-xxxhdpi/ic_launcher_foreground.png"
)

NAVY = (15, 15, 71)
NAVY_TOP = (26, 26, 92)
NAVY_BOTTOM = (8, 8, 34)
BLUE = (58, 99, 158)
LIGHT = (188, 218, 241)
WHITE = (255, 255, 255)

FONT_BOLD = r"C:\Windows\Fonts\segoeuib.ttf"
FONT_SEMI = r"C:\Windows\Fonts\segoeuisl.ttf"


def font(path, size):
    try:
        return ImageFont.truetype(path, size)
    except OSError:
        return ImageFont.load_default()


def drop(size):
    """The Boond drop as a transparent RGBA image of `size` px height."""
    im = Image.open(DROP_SRC).convert("RGBA")
    box = im.getbbox()
    im = im.crop(box)
    w, h = im.size
    scale = size / h
    return im.resize((max(1, round(w * scale)), size), Image.LANCZOS)


def vertical_gradient(size, top, bottom):
    w, h = size
    base = Image.new("RGB", size, top)
    px = base.load()
    for y in range(h):
        t = y / max(1, h - 1)
        row = tuple(round(top[i] + (bottom[i] - top[i]) * t) for i in range(3))
        for x in range(w):
            px[x, y] = row
    return base


def rounded_mask(size, radius):
    mask = Image.new("L", size, 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, size[0] - 1, size[1] - 1), radius, fill=255)
    return mask


def save_icon(path, size, background):
    canvas = Image.new("RGBA", (size, size), background)
    d = drop(round(size * 0.64))
    canvas.alpha_composite(d, ((size - d.width) // 2, (size - d.height) // 2))
    canvas.save(path)


def save_lockup(path, width, height, text_color, accent_color, with_tagline=False):
    canvas = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    d = drop(round(height * 0.62))
    canvas.alpha_composite(d, (round(height * 0.06), (height - d.height) // 2))

    x = round(height * 0.06) + d.width + round(height * 0.18)
    f = font(FONT_BOLD, round(height * 0.40))
    ft = font(FONT_SEMI, round(height * 0.13))
    dr = ImageDraw.Draw(canvas)

    bbox = dr.textbbox((0, 0), "Boond", font=f)
    title_h = bbox[3] - bbox[1]

    tag = "Self-hosted bookmarks"
    tbox = dr.textbbox((0, 0), tag, font=ft)
    tag_h = tbox[3] - tbox[1]

    gap = round(height * 0.05) if with_tagline else 0
    block = title_h + gap + (tag_h if with_tagline else 0)
    top = (height - block) // 2

    dr.text((x, top - bbox[1]), "Boond", font=f, fill=text_color)

    if with_tagline:
        dr.text((x, top + title_h + gap - tbox[1]), tag, font=ft, fill=accent_color)

    canvas.save(path)


def feature_graphic(path):
    W, H = 1024, 500
    canvas = vertical_gradient((W, H), NAVY_TOP, NAVY_BOTTOM).convert("RGBA")

    d = drop(round(H * 0.46))
    canvas.alpha_composite(d, (round(W * 0.10), (H - d.height) // 2))

    dr = ImageDraw.Draw(canvas)
    x = round(W * 0.10) + d.width + round(W * 0.055)

    f = font(FONT_BOLD, 100)
    bbox = dr.textbbox((0, 0), "Boond", font=f)
    title_h = bbox[3] - bbox[1]

    ft = font(FONT_SEMI, 30)
    tbox = dr.textbbox((0, 0), "Your bookmarks, on your own server", font=ft)
    tag_h = tbox[3] - tbox[1]

    gap1, gap2 = 22, 28
    block = title_h + gap1 + tag_h + gap2 + 3
    top = (H - block) // 2

    dr.text((x, top - bbox[1]), "Boond", font=f, fill=WHITE)
    dr.text((x, top + title_h + gap1 - tbox[1]), "Your bookmarks, on your own server",
            font=ft, fill=LIGHT)

    rule_y = top + title_h + gap1 + tag_h + gap2
    dr.line((x, rule_y, x + 320, rule_y), fill=(58, 99, 158, 255), width=3)

    canvas.convert("RGB").save(path)


def main():
    os.makedirs(OUT, exist_ok=True)
    os.makedirs(BRAND, exist_ok=True)

    # Play store icon: 512x512, 32-bit PNG with alpha channel (fully opaque)
    save_icon(os.path.join(OUT, "icon-512.png"), 512, WHITE + (255,))
    save_icon(os.path.join(BRAND, "icon-1024-white.png"), 1024, WHITE + (255,))
    save_icon(os.path.join(BRAND, "icon-1024-navy.png"), 1024, NAVY + (255,))

    # Feature graphic: 1024x500, no transparency
    feature_graphic(os.path.join(OUT, "feature-graphic-1024x500.png"))

    # Press / site lockups
    save_lockup(os.path.join(BRAND, "logo-lockup-light.png"), 1200, 320, NAVY + (255,), BLUE + (255,))
    save_lockup(os.path.join(BRAND, "logo-lockup-dark.png"), 1200, 320, WHITE + (255,), LIGHT + (255,), True)

    # Drop only, transparent, for slide decks and screenshots
    d = drop(1024)
    d.save(os.path.join(BRAND, "drop-1024.png"))

    print("wrote:")
    for p in (
        os.path.join(OUT, "icon-512.png"),
        os.path.join(OUT, "feature-graphic-1024x500.png"),
        os.path.join(BRAND, "icon-1024-white.png"),
        os.path.join(BRAND, "icon-1024-navy.png"),
        os.path.join(BRAND, "logo-lockup-light.png"),
        os.path.join(BRAND, "logo-lockup-dark.png"),
        os.path.join(BRAND, "drop-1024.png"),
    ):
        print(" ", os.path.relpath(p, ROOT), Image.open(p).size)


if __name__ == "__main__":
    main()
