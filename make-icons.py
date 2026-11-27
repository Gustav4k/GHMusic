# Gera os ícones do GHMusic (PC e Android): fundo preto, "GH" branco, "Music" laranja.
from PIL import Image, ImageDraw, ImageFont
import glob

BG, FG, HOT = '#0b0b0b', '#ffffff', '#ff5a1f'

def mark(size, bg=True, scale=1.0, radius=220):
    S = 1024
    im = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    if bg:
        d.rounded_rectangle((0, 0, S - 1, S - 1), radius=radius, fill=BG)
    gh = ImageFont.truetype('georgiab.ttf', int(430 * scale))
    mu = ImageFont.truetype('georgiaz.ttf', int(250 * scale))
    c = S / 2
    d.text((c, c - 112 * scale), 'GH', font=gh, fill=FG, anchor='mm')
    d.text((c, c + 178 * scale), 'Music', font=mu, fill=HOT, anchor='mm')
    d.line((c - 282 * scale, c + 348 * scale, c + 282 * scale, c + 348 * scale), fill=FG, width=max(1, int(18 * scale)))
    return im.resize((size, size), Image.LANCZOS)

mark(1024).save('icon.png')
mark(256).save('icon.ico', sizes=[(256, 256), (128, 128), (64, 64), (48, 48), (32, 32), (16, 16)])

res = 'android/app/src/main/res'
for dens, s in {'mdpi': 48, 'hdpi': 72, 'xhdpi': 96, 'xxhdpi': 144, 'xxxhdpi': 192}.items():
    mark(s).save(f'{res}/mipmap-{dens}/ic_launcher.png')
    mark(s, radius=512).save(f'{res}/mipmap-{dens}/ic_launcher_round.png')
    # ícone adaptativo: só o desenho, encolhido para a zona segura; o fundo vem de ic_launcher_background
    mark(int(s * 108 / 48), bg=False, scale=0.6).save(f'{res}/mipmap-{dens}/ic_launcher_foreground.png')
for f in glob.glob(f'{res}/drawable*/splash.png'):
    w, h = Image.open(f).size
    im = Image.new('RGB', (w, h), BG)
    m = mark(int(min(w, h) * 0.45), bg=False)
    im.paste(m, ((w - m.width) // 2, (h - m.height) // 2), m)
    im.save(f)
print('ícones gerados')
