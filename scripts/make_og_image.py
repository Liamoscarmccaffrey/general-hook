#!/usr/bin/env python3
"""Generate the 1200x630 Open Graph share image for General Hook.

On-brand: near-black panel, cyan/yellow/green spectrum stripe, brand name,
keyword-rich tagline, and the "free / no account / no backend" badges that
mirror the homepage copy.
"""
from PIL import Image, ImageDraw, ImageFont

W, H = 1200, 630

# Brand palette (from src/style.css :root)
BG      = (5, 5, 5)
LINE    = (237, 230, 216)
CYAN    = (36, 227, 239)
YELLOW  = (255, 210, 0)
GREEN   = (0, 255, 140)
RED     = (255, 94, 94)
MUTED   = (140, 133, 124)

img = Image.new("RGB", (W, H), BG)
d = ImageDraw.Draw(img)

# Subtle border frame echoing the Spectrum overlay
d.rectangle([18, 18, W - 19, H - 19], outline=(30, 30, 30), width=2)

# Spectrum stripe across the top
stripe_colors = [CYAN, YELLOW, GREEN, RED, CYAN, YELLOW]
stripe_y0, stripe_h = 18, 12
seg = (W - 40) / len(stripe_colors)
for i, c in enumerate(stripe_colors):
    x0 = 20 + i * seg
    d.rectangle([x0, stripe_y0, x0 + seg, stripe_y0 + stripe_h], fill=c)


def font(path, size):
    return ImageFont.truetype(path, size)

HELV  = "/System/Library/Fonts/HelveticaNeue.ttc"
MENLO = "/System/Library/Fonts/Menlo.ttc"

f_brand   = font(HELV, 74)
f_title   = font(HELV, 58)
f_sub     = font(HELV, 30)
f_mono    = font(MENLO, 24)
f_badge   = font(MENLO, 22)

# Brand name with a blocky cyan shadow (echoes the .welcome-logo text-shadow)
brand = "GENERAL HOOK"
bx, by = 70, 90
d.text((bx + 4, by + 4), brand, font=f_brand, fill=(0, 141, 151))
d.text((bx, by), brand, font=f_brand, fill=CYAN)

# Primary keyword headline (two lines so it reads big)
d.text((70, 210), "Free Mock API Server", font=f_title, fill=LINE)
d.text((70, 280), "& Webhook Inspector", font=f_title, fill=LINE)

# Supporting line
d.text((70, 372), "Runs entirely in your browser via WebAssembly.", font=f_sub, fill=MUTED)

# Badges: the free / no-account differentiators
badges = [
    ("FREE", YELLOW),
    ("NO ACCOUNT", GREEN),
    ("NO BACKEND", CYAN),
    ("NO INSTALL", LINE),
]
bx = 70
by = 470
pad_x, pad_y = 18, 12
for label, color in badges:
    tb = d.textbbox((0, 0), label, font=f_badge)
    tw = tb[2] - tb[0]
    th = tb[3] - tb[1]
    bw = tw + pad_x * 2
    bh = th + pad_y * 2
    d.rectangle([bx, by, bx + bw, by + bh], outline=color, width=2)
    d.text((bx + pad_x, by + pad_y - tb[1]), label, font=f_badge, fill=color)
    bx += bw + 18

# Footer URL in mono
d.text((70, 560), "generalhook.com", font=f_mono, fill=CYAN)

img.save("public/og-image.png", "PNG")
print("Wrote public/og-image.png", img.size)
