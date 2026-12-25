# -*- coding: utf-8 -*-
"""生成应用图标（需要 Pillow：pip install pillow）"""
import os
from PIL import Image, ImageDraw

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(BASE, "icons")
os.makedirs(OUT, exist_ok=True)

BLUE = (59, 110, 246, 255)
BLUE_DARK = (34, 74, 196, 255)
BLUE_LIGHT = (219, 229, 255, 255)
AMBER = (255, 176, 32, 255)
WHITE = (255, 255, 255, 255)
TRANSPARENT = (0, 0, 0, 0)


def rounded(draw, box, radius, fill):
    draw.rounded_rectangle(box, radius=radius, fill=fill)


def render(size=1024):
    img = Image.new("RGBA", (size, size), TRANSPARENT)
    d = ImageDraw.Draw(img)

    # 蓝色圆角底板
    rounded(d, (0, 0, size, size), int(size * 0.215), BLUE)

    # 白色日历卡片
    cx0, cy0, cx1, cy1 = int(size * 0.195), int(size * 0.245), int(size * 0.805), int(size * 0.785)
    card_r = int(size * 0.068)
    rounded(d, (cx0, cy0, cx1, cy1), card_r, WHITE)

    # 卡片顶部蓝色标题栏（上圆角、下直角）
    bar_h = int(size * 0.165)
    d.rounded_rectangle((cx0, cy0, cx1, cy0 + bar_h), radius=card_r, fill=BLUE_DARK, corners=(True, True, False, False))

    # 两个白色装订环（压在标题栏上）
    rw, rh, rr = int(size * 0.047), int(size * 0.115), int(size * 0.024)
    ring_y = cy0 - int(size * 0.03)
    rounded(d, (int(size * 0.322), ring_y, int(size * 0.322) + rw, ring_y + rh), rr, WHITE)
    rounded(d, (int(size * 0.631), ring_y, int(size * 0.631) + rw, ring_y + rh), rr, WHITE)

    # 日期格子：3 列 × 2 行
    cell = int(size * 0.098)
    gap_x = int(size * 0.049)
    gap_y = int(size * 0.045)
    total_w = cell * 3 + gap_x * 2
    sx = (size - total_w) // 2
    sy = cy0 + bar_h + int(size * 0.075)
    for row in range(2):
        for col in range(3):
            x = sx + col * (cell + gap_x)
            y = sy + row * (cell + gap_y)
            color = AMBER if (row == 1 and col == 1) else BLUE_LIGHT
            rounded(d, (x, y, x + cell, y + cell), int(size * 0.026), color)

    return img


def save(img, name, target):
    img.resize((target, target), Image.LANCZOS).save(os.path.join(OUT, name))
    print("saved", name)


base = render(1024)
save(base, "icon-512.png", 512)
save(base, "icon-192.png", 192)

# maskable：全蓝底 + 图标内容缩到中间 80%，保证圆形裁切后不丢内容
maskable = Image.new("RGBA", (1024, 1024), BLUE)
inner = render(1024).resize((820, 820), Image.LANCZOS)
maskable.paste(inner, ((1024 - 820) // 2, (1024 - 820) // 2), inner)
save(maskable, "icon-maskable-512.png", 512)
