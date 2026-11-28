# Gera os ícones do GHMusic (PC e Android) com a fonte Syne ExtraBold (a "Artística" do app, licença OFL).
# uso: python make-icons.py Cm   (ícone atual, escolhido na 1.7.0; estilos em STYLES abaixo)
#      python make-icons.py --preview <saida.png>   (folha com todas as opções, para escolher)
import glob, sys, io
from PIL import Image, ImageDraw, ImageFont
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

def syne(weight=800):
    f = TTFont('fonts/syne-latin-wght-normal.woff2'); f.flavor = None
    buf = io.BytesIO(); instantiateVariableFont(f, {'wght': weight}).save(buf); buf.seek(0)
    return buf.getvalue()
FONT = syne()

# fundo (cor ou degradê vertical), texto, degradê do texto (de -> para), tamanho
STYLES = {
    'A': dict(name='Noite azul', bg=('#000000', '#000000'), text='GH', grad=('#ffffff', '#00b7ff'), dot=False),
    'B': dict(name='Boa noite.', bg=('#000000', '#000000'), text='gh', grad=('#ffffff', '#00b7ff'), dot=True),
    'C': dict(name='Prata', bg=('#000000', '#000000'), text='GH', grad=('#ffffff', '#6b6b6b'), dot=False),
    'Cm': dict(name='Prata + m', bg=('#000000', '#000000'), text='GHm', grad=('#ffffff', '#6b6b6b'), dot=False, maxw=840),
    'D': dict(name='Papel', bg=('#ffffff', '#ffffff'), text='GH', grad=('#000000', '#0a3d62'), dot=False),
    'E': dict(name='Oceano', bg=('#0b2a3a', '#000000'), text='GH', grad=('#ffffff', '#ffffff'), dot=False),
    'F': dict(name='Grafite', bg=('#1c1c1c', '#050505'), text='GH', grad=('#ffffff', '#9a9a9a'), dot=True),
}

def vgrad(size, a, b, horizontal=False):
    a = Image.new('RGB', (1, 1), a).getpixel((0, 0)); b = Image.new('RGB', (1, 1), b).getpixel((0, 0))
    g = Image.new('RGB', (size, size)); px = g.load()
    for i in range(size):
        t = i / (size - 1); c = tuple(round(a[k] + (b[k] - a[k]) * t) for k in range(3))
        for j in range(size): px[(i, j) if horizontal else (j, i)] = c
    return g

def mark(st, size, bg=True, scale=1.0, radius=220):
    S = 1024
    im = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    if bg:
        mask = Image.new('L', (S, S), 0); ImageDraw.Draw(mask).rounded_rectangle((0, 0, S - 1, S - 1), radius=radius, fill=255)
        im.paste(vgrad(S, *st['bg']), (0, 0), mask)
    text = st['text'] + ('.' if st['dot'] else '')
    font = ImageFont.truetype(io.BytesIO(FONT), int(440 * scale))
    tm = Image.new('L', (S, S), 0); d = ImageDraw.Draw(tm)
    l, t, r, b = d.textbbox((0, 0), text, font=font)
    w, h = r - l, b - t
    k = min(1, st.get('maxw', 700) * scale / w)  # cabe na zona segura
    if k < 1: font = ImageFont.truetype(io.BytesIO(FONT), int(440 * scale * k)); l, t, r, b = d.textbbox((0, 0), text, font=font); w, h = r - l, b - t
    d.text(((S - w) / 2 - l, (S - h) / 2 - t), text, font=font, fill=255)
    # degradê diagonal como na foto (da esquerda para a direita)
    im.paste(vgrad(S, *st['grad'], horizontal=True), (0, 0), tm)
    return im.resize((size, size), Image.LANCZOS)

def build(key):
    st = STYLES[key]
    mark(st, 1024).save('icon.png')
    mark(st, 256).save('icon.ico', sizes=[(256, 256), (128, 128), (64, 64), (48, 48), (32, 32), (16, 16)])
    res = 'android/app/src/main/res'
    for dens, s in {'mdpi': 48, 'hdpi': 72, 'xhdpi': 96, 'xxhdpi': 144, 'xxxhdpi': 192}.items():
        mark(st, s).save(f'{res}/mipmap-{dens}/ic_launcher.png')
        mark(st, s, radius=512).save(f'{res}/mipmap-{dens}/ic_launcher_round.png')
        # ícone adaptativo: só o desenho, encolhido para a zona segura; o fundo vem de ic_launcher_background
        mark(st, int(s * 108 / 48), bg=False, scale=0.68).save(f'{res}/mipmap-{dens}/ic_launcher_foreground.png')
    bgc = st['bg'][1] if st['bg'][0] == st['bg'][1] else st['bg'][0]
    for f in ['android/app/src/main/res/values/ic_launcher_background.xml']:
        open(f, 'w', encoding='utf-8').write(f'<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">{bgc.upper()}</color>\n</resources>\n')
    for f in glob.glob(f'{res}/drawable*/splash.png'):
        w, h = Image.open(f).size
        im = Image.new('RGB', (w, h), st['bg'][1])
        m = mark(st, int(min(w, h) * 0.45), bg=False)
        im.paste(m, ((w - m.width) // 2, (h - m.height) // 2), m)
        im.save(f)
    # prévia do widget na lista de widgets do Android
    pw, ph = 500, 250
    p = Image.new('RGBA', (pw, ph), (0, 0, 0, 0)); m = Image.new('L', (pw, ph), 0)
    ImageDraw.Draw(m).rounded_rectangle((0, 0, pw - 1, ph - 1), radius=44, fill=255)
    p.paste(vgrad(pw, '#3a3a3a', '#000000').resize((pw, ph)), (0, 0), m)
    lg = mark(st, 110, bg=False); p.paste(lg, (24, 10), lg)
    d = ImageDraw.Draw(p); f1 = ImageFont.truetype('segoeuib.ttf', 26); f2 = ImageFont.truetype('segoeui.ttf', 21)
    d.text((32, 168), 'GHMusic', font=f1, fill='white'); d.text((32, 202), '♪ ♪ ♪', font=f2, fill='#ffffffb3')
    for x, sh in ((360, 'prev'), (410, 'play'), (458, 'next')):
        y = 196
        if sh == 'play': d.polygon([(x - 9, y - 13), (x - 9, y + 13), (x + 13, y)], fill='white')
        elif sh == 'prev': d.polygon([(x + 9, y - 11), (x + 9, y + 11), (x - 7, y)], fill='white'); d.line((x - 9, y - 11, x - 9, y + 11), fill='white', width=4)
        else: d.polygon([(x - 9, y - 11), (x - 9, y + 11), (x + 7, y)], fill='white'); d.line((x + 9, y - 11, x + 9, y + 11), fill='white', width=4)
    p.save(f'{res}/drawable/widget_preview.png')
    print('ícones gerados:', key, st['name'])

def preview(out):
    keys = list(STYLES); cw = 300
    sheet = Image.new('RGB', (cw * len(keys), 400), '#2b2f36'); d = ImageDraw.Draw(sheet)
    f = ImageFont.truetype('segoeuib.ttf', 30); f2 = ImageFont.truetype('segoeui.ttf', 20)
    for i, k in enumerate(keys):
        st = STYLES[k]; x = i * cw
        big = mark(st, 220); sheet.paste(big, (x + 40, 30), big)
        for j, s in enumerate((64, 40)):
            sm = mark(st, s, radius=512 if j else 220); sheet.paste(sm, (x + 70 + j * 100, 268 + (64 - s) // 2), sm)
        d.text((x + cw // 2, 350), f'{k} · {st["name"]}', font=f, fill='white', anchor='mm')
    sheet.save(out); print('prévia:', out)

if __name__ == '__main__':
    if sys.argv[1] == '--preview': preview(sys.argv[2])
    else: build(sys.argv[1])
