#!/usr/bin/env python3
"""Gera todos os ícones do app a partir da arte aprovada (design/icone-opusx-fonte.jpg).

A arte vem como um quadrado de cantos arredondados sobre preto puro, com um filete claro na
moldura. iOS e Android arredondam sozinhos, então o ícone precisa ser um quadrado cheio:

  1. centraliza o kettlebell (parte dourada) na tela;
  2. pinta a tela inteira com a cor de fundo do próprio quadrado (medida na arte);
  3. cola a arte por cima, por uma máscara de transição larga que fica para dentro da moldura,
     então o filete e os cantos arredondados somem e o fundo emenda sem degrau;
  4. confere a margem: o desenho inteiro, com o brilho de baixo, tem de caber no círculo de
     80% do lado (zona segura do Android). Se não couber, para.

Saídas em icons/:
  icon-{180,192,256,384,512,1024}.png   uso geral (favicon, apple-touch-icon, manifest "any")
  maskable-{192,512}.png                 Android; o mesmo desenho um pouco menor, com mais folga

uso: /usr/bin/python3 scripts/make-icons-kettlebell.py      (precisa de Pillow)
"""
import os
import statistics
from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, '..', 'design', 'icone-opusx-fonte.jpg')
OUT = os.path.join(HERE, '..', 'icons')
ANY_SIZES = [180, 192, 256, 384, 512, 1024]
MASKABLE_SIZES = [192, 512]
MASKABLE_SCALE = 0.90     # o desenho no maskable, em relação ao ícone normal
SAFE_RADIUS = 0.40        # zona segura: círculo com 80% do lado
INSET = 0.068             # quanto a máscara entra para dentro da moldura, em fração do lado
FEATHER = 0.027           # suavização da borda da máscara
RADIUS = 0.200            # raio dos cantos da máscara


def lum(c):
    return (c[0] + c[1] + c[2]) / 3.0


def tile_box(im):
    """Limites do quadrado arredondado: primeira coluna e linha que saem do preto puro."""
    S = im.size[0]
    px = im.load()
    mid = S // 2
    left = next(x for x in range(S) if lum(px[x, mid]) > 5)
    right = next(x for x in range(S - 1, -1, -1) if lum(px[x, mid]) > 5)
    top = next(y for y in range(S) if lum(px[mid, y]) > 5)
    bottom = next(y for y in range(S - 1, -1, -1) if lum(px[mid, y]) > 5)
    return left, top, right, bottom


def is_gold(c):
    return c[0] > 120 and c[1] > 80 and c[0] > c[2] + 40


def is_art(c):
    """Kettlebell, chama e o brilho quente embaixo dele (tudo que não é fundo)."""
    return c[0] > 50 and c[0] > c[2] + 22


def bbox(im, test):
    px = im.load()
    S = im.size[0]
    xs, ys = [], []
    for y in range(S):
        for x in range(S):
            if test(px[x, y]):
                xs.append(x)
                ys.append(y)
    return min(xs), min(ys), max(xs), max(ys)


def reach(im, test):
    """Distância do ponto mais afastado do centro, em fração do lado."""
    px = im.load()
    S = im.size[0]
    far = 0.0
    for y in range(S):
        for x in range(S):
            if test(px[x, y]):
                far = max(far, (((x + 0.5) / S - 0.5) ** 2 + ((y + 0.5) / S - 0.5) ** 2) ** 0.5)
    return far


def place(src, scale, shift):
    """A arte na tela, reduzida por `scale` e deslocada por `shift` (em px da arte original)."""
    S = src.size[0]
    n = int(round(S * scale))
    art = src if n == S else src.resize((n, n), Image.LANCZOS)
    out = Image.new('RGB', (S, S), (0, 0, 0))
    o = (S - n) // 2
    out.paste(art, (o + int(round(shift[0] * scale)), o + int(round(shift[1] * scale))))
    return out


def build(scale=1.0):
    src = Image.open(SRC).convert('RGB')
    S = src.size[0]
    assert src.size == (S, S), 'a arte precisa ser quadrada'
    # deslocamento que centraliza o kettlebell (parte dourada)
    kx0, ky0, kx1, ky1 = bbox(src, is_gold)
    shift = (round((S - 1) / 2 - (kx0 + kx1) / 2), round((S - 1) / 2 - (ky0 + ky1) / 2))
    art = place(src, scale, shift)
    l, t, r, b = tile_box(art)

    # cor de fundo: mediana do fundo do quadrado, longe da moldura e do desenho
    px = art.load()
    gx0, gy0, gx1, gy1 = bbox(art, is_art)
    pad = int(S * 0.03)
    ring = [px[x, y]
            for y in range(t + pad * 2, b - pad * 2, 5)
            for x in range(l + pad * 2, r - pad * 2, 5)
            if not (gx0 - pad < x < gx1 + pad and gy0 - pad < y < gy1 + pad)]
    bg = tuple(int(statistics.median(c[i] for c in ring)) for i in range(3))

    # máscara bem para dentro da moldura, com transição larga: o fundo do quadrado vai virando
    # a cor lisa aos poucos, sem degrau, e o filete e os cantos arredondados ficam de fora
    inset = int(S * INSET * scale)
    mask = Image.new('L', (S, S), 0)
    ImageDraw.Draw(mask).rounded_rectangle(
        [l + inset, t + inset, r - inset, b - inset], radius=int(S * RADIUS * scale), fill=255)
    mask = mask.filter(ImageFilter.GaussianBlur(S * FEATHER * scale))

    out = Image.new('RGB', (S, S), bg)
    out.paste(art, (0, 0), mask)
    return out, bg, shift


def main():
    master, bg, shift = build()
    S = master.size[0]
    kx0, ky0, kx1, ky1 = bbox(master, is_gold)
    far = reach(master, is_art)
    print('fundo', bg, '| deslocamento', shift)
    print('kettlebell: margem esq %d, dir %d, cima %d, baixo %d (de %d px)'
          % (kx0, S - 1 - kx1, ky0, S - 1 - ky1, S))
    print('desenho com brilho até %.3f do centro (zona segura %.2f)' % (far, SAFE_RADIUS))
    if far > SAFE_RADIUS:
        raise SystemExit('o desenho passa da zona segura: reduza antes de gerar')

    for s in ANY_SIZES:
        p = os.path.join(OUT, 'icon-%d.png' % s)
        (master if s == S else master.resize((s, s), Image.LANCZOS)).save(p, 'PNG', optimize=True)
        print('wrote', os.path.relpath(p, os.path.join(HERE, '..')))

    mk = build(MASKABLE_SCALE)[0]
    print('maskable: desenho até %.3f do centro' % reach(mk, is_art))
    for s in MASKABLE_SIZES:
        p = os.path.join(OUT, 'maskable-%d.png' % s)
        mk.resize((s, s), Image.LANCZOS).save(p, 'PNG', optimize=True)
        print('wrote', os.path.relpath(p, os.path.join(HERE, '..')))


if __name__ == '__main__':
    main()
