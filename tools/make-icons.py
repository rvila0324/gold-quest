"""Draws the app icons from the hero sprite. Run: python3 tools/make-icons.py"""
from PIL import Image
HERO = ["....kkkk....", "...kyyyyk...", "..kyyyyyyk..", "..kssssssk..", "..kskssksk..", "...kssssk...",
        "..kkttttkk..", ".kskttttksk.", ".ks.kyyk.ks.", "....kttk....", "...kbk.kbk..", "...kk...kk.."]
SWORD = [(11, 3, "w"), (11, 4, "w"), (11, 5, "w"), (11, 6, "w"), (11, 7, "w"), (10, 8, "y"), (11, 8, "b"), (11, 9, "b")]
P = {"k": "#14122c", "w": "#ffffff", "y": "#ffcb47", "s": "#ffd7b0", "t": "#4fd6c0", "b": "#8a5a2b"}
BG, EDGE = "#1d1b3a", "#ffcb47"

def icon(size, pad, border):
    img = Image.new("RGB", (size, size), BG)
    px = (size - 2 * pad) // 12
    off = (size - px * 12) // 2
    if border:
        b = max(2, size // 40)
        for i in range(b):
            for x in range(size):
                for y in (i, size - 1 - i):
                    img.putpixel((x, y), Image.new("RGB", (1, 1), EDGE).getpixel((0, 0)))
            for y in range(size):
                for x in (i, size - 1 - i):
                    img.putpixel((x, y), Image.new("RGB", (1, 1), EDGE).getpixel((0, 0)))
    pixels = {(i, j): ch for j, row in enumerate(HERO) for i, ch in enumerate(row) if ch in P}
    pixels.update({(i, j): ch for i, j, ch in SWORD})
    for (i, j), ch in pixels.items():
        img.paste(P[ch], (off + i * px, off + j * px, off + (i + 1) * px, off + (j + 1) * px))
    return img

icon(192, 18, True).save("icons/icon-192.png")
icon(512, 48, True).save("icons/icon-512.png")
icon(512, 110, False).save("icons/maskable-512.png")
icon(180, 16, False).save("icons/apple-touch-icon.png")
print("icons written")
