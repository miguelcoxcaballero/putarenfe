"""Logotipos de OuiOui y YaIré para los menús y las pantallas, con los mismos trazos que llevan pintados sus trenes.

    python3 tools/marcas/rivales.py
"""
import json, sys
from pathlib import Path
AQUI = Path(__file__).resolve().parent; DIST = AQUI.parents[1] / 'dist'
sys.path.insert(0, str(AQUI.parents[0] / 'trenes3d' / 'libreas'))
import rotulos as R
from trazos import mueve, letras, circulo, corta, a_svg

ROJO, AZUL, ROSA = '#db1f26', '#1d9bcb', '#c22863'


def encaja(p, x, y, alto):
    """Lleva el trazo a (x, y) = izquierda y centro vertical, con la altura dada. Devuelve también su anchura."""
    b = p.computeTightBounds(); k = alto / b.height()
    q = mueve(p, ex=k, ey=k); b = q.computeTightBounds()
    return mueve(q, dx=x - b.left(), dy=y - (b.top() + b.bottom()) / 2), b.width()


def centra(p, cx, cy, alto):
    q, w = encaja(p, 0, cy, alto); return mueve(q, dx=cx - w / 2)


marcas = {}
r = 39
pal = centra(R.ouioui()['p'], 40, 40, 44); gui = centra(R.guino()['p'], 101, 41, 32)
marcas['OuiOui'] = dict(caja=[0, 0, 142, 80], placa=dict(color=AZUL), capas=[
    [a_svg(circulo(102, 40, r)), 'disco2'], [a_svg(circulo(40, 40, r)), 'disco'], [a_svg(pal), 'letra'], [a_svg(gui), 'letra2']],
    colores=dict(disco=ROSA, disco2=AZUL, letra='#ffffff', letra2='#ffffff'))
una = letras('OUiOUi', 'outfit-700-normal', 100, .0)[0]
marcas['OuiOui']['linea'] = [a_svg(encaja(una, 0, 0, 20)[0]), encaja(una, 0, 0, 20)[1]]

car, w1 = encaja(R.caracol(False)['p'], 16, 40, 42)
yai, w2 = encaja(R.minuscula('yairé')['p'], 16 + w1 + 12, 43, 46)
ancho = round(16 + w1 + 12 + w2 + 16)
marcas['YaIré'] = dict(caja=[0, 0, ancho, 80], placa=dict(color=ROJO), capas=[
    [f'M4 0H{ancho-4}Q{ancho} 0 {ancho} 4V76Q{ancho} 80 {ancho-4} 80H4Q0 80 0 76V4Q0 0 4 0Z', 'fondo'], [a_svg(car), 'letra'], [a_svg(yai), 'letra']],
    colores=dict(fondo=ROJO, letra='#ffffff'))
c2, a1 = encaja(R.caracol(False)['p'], 0, 0, 22); y2, a2 = encaja(R.minuscula('yairé')['p'], a1 + 6, 1, 23)
marcas['YaIré']['linea'] = [a_svg(c2) + a_svg(y2), a1 + 6 + a2]

js = '// Generado por tools/marcas/rivales.py con los trazos de las libreas. No editar a mano.\nexport const RIVALES=' + json.dumps(marcas, ensure_ascii=False, separators=(',', ':')) + ''';
// Variante clara u oscura: los discos y la placa se quedan en contorno de un solo color.
export function logoRival(nombre,variante='color'){
  const m=RIVALES[nombre],plano=variante==='white'?'#fff':variante==='dark'?'#263c40':null;
  return {caja:m.caja,arte:m.capas.filter(([,k])=>!plano||k!=='fondo').map(([d,k])=>
    `<path d="${d}" fill="${plano?(k.startsWith('disco')?'none':plano):m.colores[k]}"${plano&&k.startsWith('disco')?` stroke="${plano}" stroke-width="2.5"`:''}/>`).join('')};
}
'''
(DIST / 'marcas-rivales.js').write_text(js)
for nombre, f in (('OuiOui', 'ouioui'), ('YaIré', 'yaire')):
    m = marcas[nombre]
    for suf, plano in (('', None), ('-white', '#ffffff'), ('-dark', '#263c40')):
        arte = ''
        for d, k in m['capas']:
            if plano and k == 'fondo': continue
            disco = plano and k.startswith('disco')
            arte += f'<path d="{d}" fill="{"none" if disco else plano or m["colores"][k]}"' + (f' stroke="{plano}" stroke-width="2.5"' if disco else '') + '/>'
        (DIST / 'assets/logos' / f'{f}{suf}.svg').write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{" ".join(map(str, m["caja"]))}" role="img" aria-label="{nombre}"><title>{nombre}</title>{arte}</svg>')
print({k: (m['caja'], round(m['linea'][1])) for k, m in marcas.items()}, len(js))
