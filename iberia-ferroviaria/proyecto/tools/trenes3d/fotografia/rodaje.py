"""Mallas de la partida en metros, con la misma orientación que el visor."""
import argparse
import json
from pathlib import Path
import subprocess
import sys
import numpy as np
from scipy.optimize import least_squares
from scipy.spatial import ConvexHull

AQUI = Path(__file__).resolve().parent
sys.path.insert(0, str(AQUI.parent))
from exportar import leer, matrices, SALIDA
from ver import componer
import atlas


# Piezas con un emblema independiente superpuesto a la chapa. La imprenta
# reserva el mismo rectángulo para todas en libreas/parche.py.
CALCAS = {
    's103': ('cabeza', 'cola'), 's100': ('cabeza',), 'iryo': ('cabeza',),
    's104': ('cabeza', 'cola'), 's114': ('cabeza',), 'av2030': ('cabeza',)
}

# Límites de transición entre frente y costado bajo la franja del morro,
# en metros desde la punta y sobre el carril.
RETORNOS = {
    'iryo': (.86, .26, .61, .73),
    's114': (.69, .29, .745, .815),
    's104': (.52, .17, .856, .926)
}


def juego(*args):
    return json.loads(subprocess.check_output(['node', AQUI / 'escena.mjs', *map(str, args)]))


def descripcion(item):
    base = Path(SALIDA) / item['modelo']
    ficha = json.loads((base / 'ficha.json').read_text(encoding='utf-8'))
    ficha.update(ficha.get('variantes', {}).get(item['id'], {}))
    via = 1668 if item['id'] == 's106v' else ficha['ancho_via']
    return base, ficha, via


def piezas(ficha, nivel, via, solo_cabeza=False):
    """Reposo con puertas cerradas, pantógrafos recogidos y plataformas cargadas."""
    cab, malla = nivel
    formacion = componer(ficha, cab)
    veh = {v['id']: v for v in ficha['vehiculos']}
    escala = (via + 73) / (ficha['ancho_via'] + 73)
    for n, (vid, M, c) in enumerate(formacion):
        if n and solo_cabeza:
            return
        yield n, vid, malla[vid], M
        for i in cab['vehiculos'][vid]['instancias']:
            if i.get('cupo') and not (i['cupo'] & 4):
                continue
            X = M
            if i.get('union'):
                rodal = i.get('bogie') or i.get('radio')
                if n == len(formacion) - 1 or c.get('acople') or (c.get('sinRodal') and rodal):
                    continue
                X = np.eye(4)
                X[2, 3] = M[2, 3] - (veh[vid]['largo'] if c.get('girado') else 0)
            for nombre, B in matrices(i, 0.):
                if i.get('bogie') or i.get('radio'):
                    B[:3, 0] *= escala
                yield n, nombre, malla[nombre], X @ B


def caras_calca(uv, caras, hoja):
    """Triángulos en el rectángulo de la imprenta reservado al emblema."""
    u, v = (uv * hoja.tam).T
    rotulo = (u > atlas.HUECO) & (v > 768) & (v < 1024)
    return rotulo[caras].all(1)


def coordenadas(ficha, nombre, grupo, hoja):
    """Mantener la máscara frontal de la S-253 dentro de su marco físico."""
    uv = grupo['U']
    if ficha['id'] != 's253' or nombre != 'cabeza' or grupo['clase'] != 'carroceria':
        return uv
    # El rectángulo de la lámina de 2027, más ancho que el escudo sólido
    # de la luna, asoma por la unión con el costado. En ambos hombros se
    # prolonga el blanco del testero. En la lámina de 2026 ya era blanco.
    x, y, z = grupo['P'].T
    u, v = (uv * hoja.tam).T
    marco = (u > atlas.HUECO) & (v < atlas.FILA) & (np.abs(x) > .89) & (y > 2.16) & (z < 1.7)
    t = uv.copy()
    t[marco, 0] = (atlas.HUECO + (atlas.SEMI - 1.48 * np.sign(x[marco])) * atlas.E) / atlas.ANCHO
    return t


def vista(ficha, nivel, via, oferta=False):
    """Ajustar el trípode al gálibo de la testera. La focal se fija en 54 mm.

    Criterio de encuadre 3:2: conservar verticales, horizonte próximo al centro,
    morro en el 92 % del ancho y el último coche dentro de cuadro.
    """
    pts = np.concatenate([g['P'] @ M[:3, :3].T + M[:3, 3]
                          for _, _, grupos, M in piezas(ficha, nivel, via, True)
                          for g in grupos])
    pts = pts[ConvexHull(pts).vertices]
    w = ficha['vehiculos'][0]['ancho'] / 2
    largo = ficha['largo_total']
    pts = np.vstack((pts, (w, 0., largo - .7)))
    X, Y, Z = pts.T
    f = 54.0

    def proyeccion(v):
        x, y, z, giro, dy = v
        a = np.radians(giro)
        co, si = np.cos(a), np.sin(a)
        px = f * 36 / (co * (Z - z) - si * (X - x))
        u = 648 - px * (co * (X - x) + si * (Z - z))
        v = 432 + dy - px * (Y - y)
        return np.array([u.min(), v.min(), u.max(), v.max()])

    def residual(v):
        x, y, z, giro, dy = v
        c = proyeccion(v)
        return np.r_[(c - [58, 124, 1196, 750]) * [.78, .92, 1, 1],
                     (x - 5.45) * 11, (y - 1.86) * 52, (z + 9.74) * 6,
                     (giro - 19.47) * 6, (dy - 30) * .19]

    inicio = (5.24, 1.87, -9.74, 19.47, 30)
    ajuste = least_squares(residual, inicio, bounds=([4.3, 1.3, -13, 16, -12], [7, 2.3, -6.8, 24, 72]))
    x, y, z, giro, dy = ajuste.x
    marco = proyeccion(ajuste.x)
    if oferta:
        # Otro punto de vista real, con los rótulos propios del otro costado.
        x, giro = -x, -giro
        marco[0], marco[2] = 1296 - marco[2], 1296 - marco[0]
    return dict(posicion=np.round([x, y, z], 4).tolist(), focal=f, giro=round(float(giro), 4),
                desplazamiento=round(float(dy / 1296), 6), encuadre=marco.round(1).tolist())


def grupos_taller(largo, via):
    """Aplicar las matrices de Batch, sin las sombras pintadas del visor."""
    escena = juego('taller', largo, via)
    for g in escena['grupos']:
        if 'shape' not in g:
            yield g['mat'], np.reshape(g['p'], (-1, 3)), np.reshape(g['f'], (-1, 3)), np.reshape(g['c'], (-1, 3)), None
            continue
        proto = escena['formas'][g['shape']]
        P = np.reshape(proto['p'], (-1, 3))
        N = np.reshape(proto['n'], (-1, 3))
        d = np.reshape(g['data'], (-1, 19))
        R = d[:, :16].reshape(-1, 4, 4)
        A = R[:, :3, :3]
        p = P @ A + R[:, None, 3, :3]
        n = N @ np.linalg.inv(A).transpose(0, 2, 1)
        n /= np.maximum(1e-10, np.linalg.norm(n, axis=2, keepdims=True))
        c = np.repeat(d[:, 16:19], len(P), axis=0)
        f = np.reshape(proto['f'], (1, -1)) + len(P) * np.arange(len(R))[:, None]
        yield g['mat'], p.reshape(-1, 3), f.reshape(-1, 3), c, n.reshape(-1, 3)


def exportar_camaras(poses):
    datos = {k: [*v['posicion'], v['giro'], v['desplazamiento']] for k, v in poses.items()}
    cuerpo = json.dumps(datos, ensure_ascii=False, separators=(',', ':'))
    cuerpo = cuerpo.replace('{', '{\n  ').replace('],', '],\n  ').replace('}', '\n}')
    return ('// Cámara de catálogo en metros. Valores de tools/trenes3d/fotografia/rodaje.py.\n'
            '// [x, y, z, giro en grados, desplazamiento vertical]\n'
            'export const camaras=' + cuerpo + ';\n')


if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--camaras', type=Path)
    args = p.parse_args()
    poses = {}
    for modelo in juego('catalogo'):
        if modelo.get('oferta'):
            continue
        base, ficha, via = descripcion(modelo)
        poses[modelo['foto']] = vista(ficha, leer(base / 'cerca.malla'), via)
    if args.camaras:
        args.camaras.write_text(exportar_camaras(poses), encoding='utf-8')
    else:
        print(json.dumps(poses, ensure_ascii=False, indent=2))
