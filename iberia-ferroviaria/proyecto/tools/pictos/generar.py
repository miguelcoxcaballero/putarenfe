#!/usr/bin/env python3
"""Genera dist/red/pictos.js a partir de dibujos.py, y hojas de contacto para revisarlos.

  python3 tools/pictos/generar.py                 escribe dist/red/pictos.js
  python3 tools/pictos/generar.py --hoja h.png    además, hoja a 96, 32 y 20 px (necesita cairosvg)
      --cols 12 --solo reloj,via --lado 96
Dependencias: skia-pathops.
"""
import argparse
import io
import os
import sys

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
from dibujos import D  # noqa: E402

SALIDA = os.path.abspath(os.path.join(AQUI, '..', '..', 'dist', 'red', 'pictos.js'))


def cuerpo(f):
    return '<path fill-rule="evenodd" d="%s"/>' % f.svg()


def escribir():
    L = ['// Pictogramas de señalética. Generado por tools/pictos/generar.py desde dibujos.py: no editar a mano.',
         '// Un solo color (currentColor), cuadrícula de 48, zona viva de 4 a 44.', '', 'export const PICTOS = {']
    for n in sorted(D):
        L.append("  '%s': '%s'," % (n, cuerpo(D[n])))
    L += ['};', '', "const limpio = t => String(t).replace(/[&<>\"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '\"': '&quot;' }[c]));", '',
          '/** SVG en línea de un pictograma. Con título se anuncia a los lectores de pantalla; sin él, es decorativo. */',
          "export function picto(nombre, lado = 24, cls = '', titulo = '') {",
          "  const d = PICTOS[nombre] || PICTOS.ayuda;",
          "  const voz = titulo ? `role=\"img\" aria-label=\"${limpio(titulo)}\"` : 'aria-hidden=\"true\" focusable=\"false\"';",
          "  return `<svg class=\"picto${cls ? ' ' + limpio(cls) : ''}\" viewBox=\"0 0 48 48\" width=\"${lado}\" height=\"${lado}\" fill=\"currentColor\" ${voz}>${d}</svg>`;",
          '}', '']
    open(SALIDA, 'w').write('\n'.join(L))


def hoja(nombres, salida, cols, lado):
    import cairosvg
    from PIL import Image, ImageDraw
    def ras(n, l, c):
        s = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" fill="%s">%s</svg>' % (c, cuerpo(D[n]))
        return Image.open(io.BytesIO(cairosvg.svg2png(s.encode(), output_width=l, output_height=l)))
    w, h = lado + 20, lado + 76
    im = Image.new('RGB', (w * cols, h * -(-len(nombres) // cols)), '#fbf4e6')
    q = ImageDraw.Draw(im)
    for i, n in enumerate(nombres):
        x, y = i % cols * w, i // cols * h
        a = ras(n, lado, '#35062c'); im.paste(a, (x + 10, y + 8), a)
        q.rectangle([x + w // 2, y + lado + 16, x + w - 1, y + lado + 54], fill='#5b064b')
        for c, dx in (('#35062c', 2), ('#fbf4e6', w // 2 + 2)):
            a = ras(n, 32, c); im.paste(a, (x + dx, y + lado + 19), a)
            a = ras(n, 20, c); im.paste(a, (x + dx + 34, y + lado + 25), a)
        q.text((x + 4, y + h - 18), n, fill='#35062c')
    im.save(salida)


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--hoja'); ap.add_argument('--solo'); ap.add_argument('--desde', type=int, default=0); ap.add_argument('--n', type=int, default=999)
    ap.add_argument('--cols', type=int, default=12); ap.add_argument('--lado', type=int, default=96)
    a = ap.parse_args()
    escribir()
    print(len(D), 'pictogramas,', os.path.getsize(SALIDA), 'bytes')
    if a.hoja:
        N = a.solo.split(',') if a.solo else list(D)
        hoja(N[a.desde:a.desde + a.n], a.hoja, a.cols, a.lado)
