"""Builds the 1200x630 link-preview images WhatsApp shows for each template.

Usage: python seed/make_og.py /path/to/fonts
Fonts (Google Fonts, OFL): BricolageGrotesque.ttf, Caveat.ttf, PlayfairDisplay-Italic.ttf,
GreatVibes-Regular.ttf, BubblegumSans-Regular.ttf
"""
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

W, H = 1200, 630
OUT = Path(__file__).resolve().parent.parent / "static" / "og"
RED, BLUE, NAVY = (200, 16, 46), (31, 63, 160), (20, 33, 61)


def font(dir_, name, size, variation=None):
    f = ImageFont.truetype(str(Path(dir_) / name), size)
    if variation:
        try:
            f.set_variation_by_axes(variation)
        except Exception:
            pass
    return f


def airmail_border(img, width=22):
    stripes = Image.new("RGBA", (W + H, W + H), (0, 0, 0, 0))
    d = ImageDraw.Draw(stripes)
    step = 34
    for i, x in enumerate(range(-(W + H), W + H, step)):
        color = {0: RED + (255,), 2: BLUE + (255,)}.get(i % 4, (255, 255, 255, 0))
        d.polygon([(x, 0), (x + step, 0), (x + step + W + H, W + H), (x + W + H, W + H)], fill=color)
    stripes = stripes.crop((0, 0, W, H))
    mask = Image.new("L", (W, H), 255)
    ImageDraw.Draw(mask).rectangle([width, width, W - width, H - width], fill=0)
    img.paste(stripes, (0, 0), Image.composite(stripes, Image.new("RGBA", (W, H)), mask).split()[3])


def envelope(img, box, paper, flap, seal, seal_mark, mark_font):
    x0, y0, x1, y1 = box
    shadow = Image.new("RGBA", img.size, (0, 0, 0, 0))
    ImageDraw.Draw(shadow).rounded_rectangle([x0 + 10, y0 + 22, x1 + 10, y1 + 22], 10, fill=(0, 0, 0, 90))
    img.alpha_composite(shadow.filter(ImageFilter.GaussianBlur(18)))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle(box, 8, fill=paper)
    cx, cy = (x0 + x1) // 2, y0 + int((y1 - y0) * 0.55)
    d.polygon([(x0, y1), (cx, cy - 10), (x1, y1)], fill=tuple(max(c - 14, 0) for c in paper[:3]))
    d.polygon([(x0, y0), (x1, y0), (cx, cy)], fill=flap)
    r = 46
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=seal)
    d.ellipse([cx - r + 7, cy - r + 7, cx + r - 7, cy + r - 7], outline=tuple(min(c + 40, 255) for c in seal[:3]), width=3)
    tw = d.textlength(seal_mark, font=mark_font)
    d.text((cx - tw / 2, cy - mark_font.size * 0.62), seal_mark, font=mark_font, fill=(255, 244, 225))


THEMES = {
    "golden-hour": dict(bg=(255, 248, 240), ink=(114, 47, 55), paper=(249, 239, 229), flap=(232, 213, 196),
                        seal=(201, 169, 110), mark="♥", title_font=("PlayfairDisplay-Italic.ttf", 84),
                        title="You've got a letter", sub="Sealed in gold. Tap the seal to open."),
    "velvet-rose": dict(bg=(42, 10, 20), ink=(232, 212, 139), paper=(245, 234, 214), flap=(232, 216, 184),
                        seal=(160, 32, 64), mark="♥", title_font=("GreatVibes-Regular.ttf", 104),
                        title="A letter for you", sub="Tap to break the wax seal."),
    "secret-garden": dict(bg=(249, 213, 226), ink=(122, 59, 74), paper=(255, 253, 248), flap=(245, 225, 232),
                          seal=(232, 121, 142), mark="✿", title_font=("GreatVibes-Regular.ttf", 104),
                          title="A secret for you", sub="Enter the code to open it."),
    "wildflower-notes": dict(bg=(255, 225, 200), ink=(138, 62, 34), paper=(255, 253, 248), flap=(250, 220, 190),
                             seal=(240, 116, 90), mark="✿", title_font=("GreatVibes-Regular.ttf", 104),
                             title="Picked for you", sub="Every flower hides a note."),
    "scratch-keep": dict(bg=(246, 235, 221), ink=(143, 48, 80), paper=(255, 253, 248), flap=(248, 211, 220),
                         seal=(233, 169, 185), mark="✿", title_font=("GreatVibes-Regular.ttf", 104),
                         title="Scratch to reveal", sub="Sparkle foil. Six surprises."),
    "front-door": dict(bg=(233, 241, 234), ink=(60, 95, 75), paper=(255, 253, 248), flap=(200, 220, 206), seal=(60, 95, 75), mark="⌂",
                         title_font=("GreatVibes-Regular.ttf", 104), title="Knock knock", sub="Someone left you a note."),
    "treasure-chest": dict(bg=(27, 42, 73), ink=(243, 213, 138), paper=(255, 253, 248), flap=(52, 72, 112), seal=(217, 164, 65), mark="♛",
                         title_font=("GreatVibes-Regular.ttf", 104), title="A treasure for you", sub="Break the seal."),
    "party-barrel": dict(bg=(255, 227, 184), ink=(176, 56, 26), paper=(255, 253, 248), flap=(255, 200, 140), seal=(220, 60, 60), mark="★",
                         title_font=("GreatVibes-Regular.ttf", 104), title="Pop the barrel", sub="Tap three times."),
    "gift-box": dict(bg=(255, 228, 234), ink=(166, 58, 90), paper=(255, 253, 248), flap=(246, 190, 205), seal=(150, 30, 60), mark="❀",
                         title_font=("GreatVibes-Regular.ttf", 104), title="Something for you", sub="Untie the bow."),
    "music-box": dict(bg=(58, 27, 63), ink=(255, 233, 200), paper=(255, 253, 248), flap=(110, 60, 110), seal=(120, 90, 180), mark="♪",
                         title_font=("GreatVibes-Regular.ttf", 104), title="Wind it up", sub="Words that play like music."),
    "wedding-arch": dict(bg=(251, 227, 230), ink=(106, 59, 78), paper=(255, 253, 248), flap=(246, 190, 205), seal=(229, 138, 163), mark="♥",
                         title_font=("GreatVibes-Regular.ttf", 104), title="Join us", sub="The gates are opening."),
    "ring-box": dict(bg=(35, 58, 110), ink=(246, 231, 200), paper=(255, 253, 248), flap=(60, 90, 156), seal=(201, 154, 59), mark="♥",
                         title_font=("GreatVibes-Regular.ttf", 104), title="She said yes", sub="Open the box."),
    "snow-globe": dict(bg=(36, 64, 122), ink=(255, 243, 218), paper=(255, 253, 248), flap=(70, 100, 160), seal=(155, 35, 53), mark="★",
                         title_font=("GreatVibes-Regular.ttf", 104), title="Merry Christmas", sub="Give it a shake."),
    "shake-globe": dict(bg=(18, 30, 66), ink=(255, 243, 218), paper=(255, 253, 248), flap=(60, 90, 150), seal=(155, 35, 53), mark="★",
                         title_font=("GreatVibes-Regular.ttf", 104), title="Merry Christmas", sub="Shake the snow globe."),
    "christmas-tree": dict(bg=(29, 53, 102), ink=(255, 233, 184), paper=(255, 253, 248), flap=(60, 90, 150), seal=(47, 125, 78), mark="★",
                         title_font=("GreatVibes-Regular.ttf", 104), title="Merry Christmas", sub="A note on every ornament."),
    "birthday-cake": dict(bg=(107, 47, 94), ink=(255, 241, 217), paper=(255, 253, 248), flap=(150, 80, 130), seal=(231, 127, 160), mark="★",
                         title_font=("GreatVibes-Regular.ttf", 104), title="Make a wish", sub="Blow out the candles."),
    "balloon-bunch": dict(bg=(191, 227, 255), ink=(74, 58, 107), paper=(255, 253, 248), flap=(150, 200, 250), seal=(77, 150, 255), mark="★",
                         title_font=("GreatVibes-Regular.ttf", 104), title="Pop a balloon", sub="Every one hides a note."),
    "default": dict(bg=(233, 238, 246), ink=NAVY, paper=(255, 255, 255), flap=(226, 232, 244),
                    seal=RED, mark="♥", title_font=("BricolageGrotesque.ttf", 84),
                    title="You've got a card", sub="Tap to open it. Sound on."),
}


def build(key, t, fonts):
    img = Image.new("RGBA", (W, H), t["bg"] + (255,))
    envelope(img, (110, 170, 500, 430), t["paper"] + (255,), t["flap"] + (255,), t["seal"] + (255,), t["mark"],
             ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 50))
    d = ImageDraw.Draw(img)
    title_font = font(fonts, *t["title_font"])
    words, lines, line = t["title"].split(), [], ""
    for w in words:
        trial = f"{line} {w}".strip()
        if d.textlength(trial, font=title_font) > 560 and line:
            lines.append(line)
            line = w
        else:
            line = trial
    lines.append(line)
    y = 315 - (len(lines) * title_font.size * 1.05) / 2 - 20
    for ln in lines:
        d.text((560, y), ln, font=title_font, fill=t["ink"])
        y += title_font.size * 1.05
    d.text((562, y + 12), t["sub"], font=font(fonts, "Caveat.ttf", 44, [600]), fill=t["ink"])
    wordmark = font(fonts, "BricolageGrotesque.ttf", 30, [14, 800, 90])
    label = "pookimail"
    tw = d.textlength(label, font=wordmark)
    d.rounded_rectangle([W - 66 - tw - 28, H - 96, W - 66, H - 50], 23, fill=(255, 255, 255, 235))
    d.text((W - 66 - tw - 14, H - 92), label, font=wordmark, fill=NAVY)
    OUT.mkdir(parents=True, exist_ok=True)
    img.convert("RGB").save(OUT / f"{key}.png", optimize=True)
    print("wrote", OUT / f"{key}.png")


if __name__ == "__main__":
    fonts_dir = sys.argv[1] if len(sys.argv) > 1 else "fonts"
    for k, theme in THEMES.items():
        build(k, theme, fonts_dir)
