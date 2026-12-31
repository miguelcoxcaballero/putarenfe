"""Comprueba que cada pieza conserva sus melodías originales A y B, completas y sin tocar.

  python3 comprobar_melodias.py [id …]

Para cada melodía busca un compás de arranque en el que TODAS sus notas aparezcan entre los eventos marcados como melodía:
misma altura salvo octavas completas, misma duración escrita y mismo sitio en pulsos (se admite la aumentación exacta ×2 o ×½).
No se fía de cómo se escribió la pieza: mira los eventos finales. Pueden repartírsela varios instrumentos.
"""
import collections, sys
import partitura as P
from render import cargar

EPS = .02


def buscar(eventos, notas):
    """(pulso de arranque, factor, saltos de octava, instrumentos) de la mejor enunciación, y las notas que faltan en ella."""
    por = collections.defaultdict(list)
    for e in eventos: por[int(e['midi']) % 12].append(e)
    n0 = notas[0]; mejor = (None, notas)
    for f in (1., 2., .5):
        for a in por[n0['midi'] % 12]:
            if abs(a['durp'] - n0['dur'] * f) > EPS: continue
            ini = a['pulso'] - n0['pulso'] * f; faltan, usadas = [], []
            for n in notas:
                c = [e for e in por[n['midi'] % 12] if abs(e['pulso'] - ini - n['pulso'] * f) < EPS and abs(e['durp'] - n['dur'] * f) < EPS and (e['midi'] - n['midi']) % 12 == 0]
                if c: usadas.append(c[0])
                else: faltan.append(n)
            if mejor[0] is None or len(faltan) < len(mejor[1]): mejor = (dict(pulso=ini, factor=f, octavas=sorted({int(u['midi'] - n['midi']) // 12 for u, n in zip(usadas, [x for x in notas if x not in faltan])}), inst=sorted({u['inst'] for u in usadas})), faltan)
            if not faltan: return mejor
    return mejor


def comprobar(pid, p=None):
    p = p or cargar(pid); M = P.melodias()[pid]; mel = [e for e in p.eventos if e.get('mel') and e['midi'] is not None]; bien = True
    for k in 'AB':
        r, faltan = buscar(mel, M[k]['notas']); ok = not faltan; bien &= ok
        d = f"compás {r['pulso'] / p.compas:g}, ×{r['factor']:g}, octavas {r['octavas']}, {', '.join(r['inst'])}" if r else 'no aparece'
        print(f"{'BIEN ' if ok else 'FALLA'} {pid:14} {k}: {len(M[k]['notas']) - len(faltan)}/{len(M[k]['notas'])} notas · {d}" + ('' if ok else ' · faltan ' + ' '.join(f"{n['nota']}@{n['pulso']:g}" for n in faltan[:8])))
    return bien


if __name__ == '__main__':
    import os
    ids = sys.argv[1:] or list(P.melodias()); r = []
    for i in ids:
        if not os.path.exists(os.path.join(P.AQUI, 'piezas', i + '.py')): print('SIN PIEZA', i); r.append(False); continue
        r.append(comprobar(i))
    print(f'{sum(r)} de {len(r)} piezas conservan sus dos melodías'); sys.exit(0 if all(r) else 1)
