# 產生 PWA 圖示（範本版：主色底＋圓角紙卡＋工具代表字）。可依畫風改成程式自繪的圖案。
import os
from PIL import Image, ImageDraw, ImageFont

MAIN, PAPER, INK, GLYPH = '#1F3A5F', '#FFFFFF', '#1F3A5F', '市'
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'icons')
os.makedirs(out, exist_ok=True)
FONT = None
for f in (r'C:\Windows\Fonts\msjhbd.ttc', r'C:\Windows\Fonts\msjh.ttc'):
    if os.path.exists(f): FONT = f; break


def draw(size, pad):
    # 米色紙＋三層同心圓（TAM／SAM／SOM），內圈貼右下
    s = 4 * size
    im = Image.new('RGB', (s, s), '#14454C')
    d = ImageDraw.Draw(im)
    x0, x1 = pad * s, (1 - pad) * s
    w = x1 - x0
    d.rounded_rectangle([x0, x0, x1, x1], radius=w * .2, fill='#F3EEE2')
    cx = cy = s / 2
    R = w * .38
    lw = max(2, int(w * .035))
    d.ellipse([cx - R, cy - R, cx + R, cy + R], fill='#BFD8D4', outline='#14454C', width=lw)
    r2 = R * .62; ox = cx + (R - r2) * .7071; oy = cy + (R - r2) * .7071
    d.ellipse([ox - r2, oy - r2, ox + r2, oy + r2], fill='#3F8A86', outline='#14454C', width=lw)
    r3 = R * .26; mx = ox + (r2 - r3) * .7071; my = oy + (r2 - r3) * .7071
    d.ellipse([mx - r3, my - r3, mx + r3, my + r3], fill='#E0613F', outline='#FFFDF7', width=lw)
    return im.resize((size, size), Image.LANCZOS)


draw(192, .1).save(os.path.join(out, 'icon-192.png'))
draw(512, .1).save(os.path.join(out, 'icon-512.png'))
draw(512, .2).save(os.path.join(out, 'icon-maskable-512.png'))
print('ok')
