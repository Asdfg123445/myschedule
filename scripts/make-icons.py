from PIL import Image, ImageDraw
import os

def gradient(size, c1, c2):
    if isinstance(size, int):
        size = (size, size)
    w, h = size
    img = Image.new('RGB', (w, h))
    px = img.load()
    for y in range(h):
        for x in range(w):
            t = (x + y) / (w + h - 2)
            px[x, y] = (
                int(c1[0] + (c2[0] - c1[0]) * t),
                int(c1[1] + (c2[1] - c1[1]) * t),
                int(c1[2] + (c2[2] - c1[2]) * t))
    return img

def calendar_glyph(size, color=(255, 255, 255)):
    s = size * 4
    img = Image.new('RGBA', (s, s), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    left, right = int(s * 0.20), int(s * 0.80)
    top, bottom = int(s * 0.24), int(s * 0.82)
    w = max(2, int(s * 0.055))
    r = int(s * 0.06)
    d.rounded_rectangle([left, top, right, bottom], radius=r, outline=color + (255,), width=w)
    d.rounded_rectangle([left, top, right, int(s * 0.42)], radius=r, fill=color + (255,))
    d.rectangle([left, int(s * 0.42) - w, right, int(s * 0.42)], fill=color + (255,))
    rr = max(2, int(s * 0.038))
    for cx in (int(s * 0.38), int(s * 0.62)):
        d.rounded_rectangle([cx - rr, int(s * 0.11), cx + rr, int(s * 0.30)], radius=rr, fill=color + (255,))
    dot = max(2, int(s * 0.042))
    for gx in range(3):
        cx = int(s * (0.32 + gx * 0.18))
        cy = int(s * 0.62)
        d.ellipse([cx - dot, cy - dot, cx + dot, cy + dot], fill=color + (255,))
    return img.resize((size, size), Image.LANCZOS)

mipmap_sizes = {'mdpi': 108, 'hdpi': 162, 'xhdpi': 216, 'xxhdpi': 324, 'xxxhdpi': 432}
for name, size in mipmap_sizes.items():
    folder = 'android/app/src/main/res/mipmap-%s' % name
    os.makedirs(folder, exist_ok=True)
    fg = calendar_glyph(size)
    inner = int(size * 0.62)
    fg_small = fg.resize((inner, inner), Image.LANCZOS)
    canvas = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    canvas.paste(fg_small, ((size - inner) // 2, (size - inner) // 2), fg_small)
    canvas.save(folder + '/ic_launcher_foreground.png')

    bg = gradient(size, (79, 109, 245), (122, 92, 255)).convert('RGBA')
    g = calendar_glyph(int(size * 0.70))
    bg.paste(g, ((size - g.size[0]) // 2, (size - g.size[1]) // 2), g)
    mask = Image.new('L', (size, size), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, size - 1, size - 1], radius=int(size * 0.22), fill=255)
    out = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    out.paste(bg, (0, 0), mask)
    out.save(folder + '/ic_launcher.png')
    out.save(folder + '/ic_launcher_round.png')

with open('android/app/src/main/res/values/ic_launcher_background.xml', 'w', encoding='utf-8') as f:
    f.write('<resources>\n    <color name="ic_launcher_background">#4F6DF5</color>\n</resources>')
print('icons generated')
