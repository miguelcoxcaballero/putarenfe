"""Escribe los SVG sueltos de la identidad «ten fe» para la interfaz del juego.

    python3 exportar_identidad.py [carpeta]

Cada rótulo es un solo trazado con `fill="currentColor"`: toma el color del texto
que lo rodea. Además se dejan versiones en blanco, morado y marino del nombre y
del emblema, y `indice.json` con nombre, proporción y uso.
"""
import json
import os
import sys

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [AQUI, os.path.dirname(AQUI)]
import pictogramas                                                  # noqa: E402
import rotulos as R                                                 # noqa: E402

SALIDA = os.path.join(AQUI, '..', '..', '..', 'dist', 'complementos', 'trenes', 'identidad')
TINTAS = {'blanco': '#F0EFEC', 'morado': '#5B064B', 'marino': '#001F4C'}
USO = {'ten-fe': 'Nombre de la compañía', 'galleta': 'Emblema de la compañía (el del juego), desde 2027',
       'emblema-f': 'Emblema redondo alternativo con la efe', 'emblema-cercanias': 'Marca de Cercanías',
       'emblemas-testero': 'Pareja de emblemas del testero de Cercanías de 2027'}


def main(salida=SALIDA):
    os.makedirs(salida, exist_ok=True)
    ind = {}
    for n, f in R.ROTULOS.items():
        r = f()
        x0, y0, x1, y1 = r['caja']
        with open(os.path.join(salida, n + '.svg'), 'w', encoding='utf8') as h:
            h.write(R.svg(r))
        ind[n] = dict(ancho=round((x1 - x0) / (y1 - y0), 3), epoca='antigua' if 'antigua' in n else 'nueva',
                      uso=USO.get(n, 'Rótulo de producto'))
        if n in ('ten-fe', 'galleta', 'emblema-f'):
            ind[n]['epoca'] = 'todas' if n == 'ten-fe' else 'nueva'
            for t, c in TINTAS.items():
                with open(os.path.join(salida, '%s-%s.svg' % (n, t)), 'w', encoding='utf8') as h:
                    h.write(R.svg(r, c))
    for n, s in pictogramas.svgs().items():
        with open(os.path.join(salida, 'picto-%s.svg' % n), 'w', encoding='utf8') as h:
            h.write(s)
        ind['picto-' + n] = dict(ancho=1, epoca='todas', uso='Pictograma')
    with open(os.path.join(salida, 'indice.json'), 'w', encoding='utf8') as h:
        json.dump(ind, h, ensure_ascii=False, indent=1)
        h.write('\n')
    print(len(ind), 'rótulos en', os.path.abspath(salida))


if __name__ == '__main__':
    main(*sys.argv[1:2])
