#!/usr/bin/env python3
"""Gera os ícones maskable a partir do ícone atual (icons/icon-1024.png).

O ícone normal tem os cantos arredondados e transparentes. O Android recorta o maskable por
conta própria (círculo, squircle), então ele precisa de fundo até a borda. O símbolo do ícone
atual já fica dentro da zona segura (círculo de 80% do lado), então basta pintar o fundo com
a cor da borda do ícone e colar o ícone por cima. O script confere a zona segura e para se o
símbolo não couber.

uso: python3 scripts/make-maskable.py      (precisa de Pillow)
"""
import os
from PIL import Image

ROOT = os.path.join(os.path.dirname(__file__), '..', 'icons')
SRC = os.path.join(ROOT, 'icon-1024.png')
SIZES = [192, 512]
SAFE_RADIUS = 0.40    # zona segura: círculo com 80% do lado


def main():
    src = Image.open(SRC).convert('RGBA')
    S = src.size[0]
    # cor do fundo: média de uma faixa logo dentro da borda de cima (fora do símbolo)
    band = src.crop((int(S * 0.30), int(S * 0.02), int(S * 0.70), int(S * 0.05))).convert('RGB')
    px = list(band.getdata())
    bg = tuple(sum(p[i] for p in px) // len(px) for i in range(3))
    # o símbolo (parte clara) precisa caber na zona segura
    far = 0.0
    spx = src.load()
    for y in range(0, S, 4):
        for x in range(0, S, 4):
            r, g, b, a = spx[x, y]
            if a > 200 and r > 150 and g > 130:
                far = max(far, (((x / S) - 0.5) ** 2 + ((y / S) - 0.5) ** 2) ** 0.5)
    if far > SAFE_RADIUS:
        raise SystemExit('o símbolo passa da zona segura (%.3f > %.2f): reduza o símbolo antes' % (far, SAFE_RADIUS))
    canvas = Image.new('RGBA', (S, S), bg + (255,))
    out = Image.alpha_composite(canvas, src).convert('RGB')
    for s in SIZES:
        p = os.path.join(ROOT, 'maskable-%d.png' % s)
        out.resize((s, s), Image.LANCZOS).save(p, 'PNG', optimize=True)
        print('wrote', p, '| fundo', bg, '| símbolo até %.3f do centro' % far)


if __name__ == '__main__':
    main()
