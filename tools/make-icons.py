"""Draws the app icons: the coin hero on a sky-blue tile. Run: python3 tools/make-icons.py"""
from PIL import Image, ImageDraw

INK, GOLD, RIM, BG, CHEEK = "#3B3A4A", "#FFC800", "#E0A800", "#1CB0F6", "#FF8FA3"

def hero(size, scale):
    """Draw at 4x and shrink, for smooth edges. scale = hero size as a share of the icon."""
    S = size * 4
    img = Image.new("RGB", (S, S), BG)
    d = ImageDraw.Draw(img)
    u = S * scale / 10000  # one unit of the 100-unit hero drawing
    ox = (S - 100 * u) / 2
    oy = (S - 100 * u) / 2 + 3 * u
    P = lambda x, y: (ox + x * u, oy + y * u)
    def circle(cx, cy, r, fill, w=3):
        d.ellipse([P(cx - r, cy - r), P(cx + r, cy + r)], fill=fill, outline=INK, width=max(1, int(w * u)))
    for x in (38, 62):
        d.ellipse([P(x - 8, 83), P(x + 8, 93)], fill=RIM, outline=INK, width=int(3 * u))
    circle(50, 56, 30, GOLD)
    d.ellipse([P(27, 33), P(73, 79)], outline=RIM, width=int(3 * u))
    for x in (40, 60):
        circle(x, 52, 7, "#ffffff", 2.5)
        d.ellipse([P(x - 3.9, 53.05 - 3.9), P(x + 3.9, 53.05 + 3.9)], fill=INK)
        d.ellipse([P(x + 1.5 - 1.4, 51 - 1.4), P(x + 1.5 + 1.4, 51 + 1.4)], fill="#ffffff")
    for x in (31, 69):
        d.ellipse([P(x - 5, 60), P(x + 5, 66)], fill=CHEEK)
    d.arc([P(44, 58), P(56, 70)], 20, 160, fill=INK, width=int(3 * u))
    return img.resize((size, size), Image.LANCZOS)

hero(192, 78).save("icons/icon-192.png")
hero(512, 78).save("icons/icon-512.png")
hero(512, 58).save("icons/maskable-512.png")
hero(180, 78).save("icons/apple-touch-icon.png")
print("icons written")
