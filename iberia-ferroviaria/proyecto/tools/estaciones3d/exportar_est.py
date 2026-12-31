"""Empaquetador TFE1 de edificios. Funciona con Python+bpy o desde Blender.

python exportar_est.py 04040 --publicar                 # geometría, sin luz precalculada
python exportar_est.py 04040 --luz --publicar           # conjunto final
python exportar_est.py 71801 --destino /tmp/ensayo      # escribe en /tmp/ensayo/71801

La lectura, agrupación y partición de las islas se comparte con el horneado.
La salida predeterminada es TENFE_QA/modelos, nunca la carpeta publicada.
"""
from __future__ import annotations

import argparse
from collections import defaultdict
import gzip
import hashlib
import json
import math
import os
from pathlib import Path
import struct
import sys
import time
from tempfile import NamedTemporaryFile

import numpy as np
import taller_est as t
import malla_est as mesh


def _dato(value):
    if isinstance(value, np.ndarray):
        return value.tolist()
    if isinstance(value, np.generic):
        return value.item()
    raise TypeError(type(value).__name__)


def serial(x, sangria=None):
    return json.dumps(x, ensure_ascii=False, sort_keys=True, allow_nan=False, default=_dato,
                      separators=(',', ':') if not sangria else None, indent=sangria).encode('utf-8')


def escribir(archivo, datos):
    """Sustitución atómica para no entregar un .bin incompleto al navegador."""
    archivo = Path(archivo)
    archivo.parent.mkdir(parents=True, exist_ok=True)
    with NamedTemporaryFile(dir=archivo.parent, prefix='.'+archivo.name, delete=False) as f:
        f.write(datos)
    os.chmod(f.name, 0o644)
    os.replace(f.name, archivo)


def archivo_bin(firma, cabecera, datos, compresion=7):
    cab = serial(cabecera)
    paquete = struct.pack('<4sI', firma, len(cab)) + cab + bytes(-len(cab) % 4) + datos
    return gzip.compress(paquete, compresslevel=compresion, mtime=0)


class Bloque:
    def __init__(self):
        self.datos = bytearray()

    def poner(self, a, **extra):
        self.datos += bytes(-len(self.datos) % 4)
        entrada = dict(en=len(self.datos), **extra)
        self.datos += np.ascontiguousarray(a).tobytes()
        return entrada


def acotar(v, centrado=False):
    """Cuantiza en la caja local. Un trozo de 60 m tiene un error de posición < 0,46 mm por eje."""
    mini, maxi = v.min(axis=0), v.max(axis=0)
    origen = (maxi + mini) / 2 if centrado else mini
    escala = np.maximum(1e-12, (maxi - mini) / (65534 if centrado else 65535))
    q = np.rint((v - origen) / escala)
    if centrado:
        q = np.pad(q.clip(-32767, 32767).astype('<i2'), ((0, 0), (0, 1)))
    else:
        q = q.clip(0, 65535).astype('<u2')
    return q, dict(origen=origen.tolist(), escala=escala.tolist())


def indices(columnas):
    # La clave se forma con los mismos bytes enviados al visor. Dos vértices
    # de la misma posición con arista dura o costura de UV siguen separados.
    matriz = np.column_stack([a.view('u1').reshape(len(a), -1) for a in columnas])
    clave = matriz.view(np.dtype((np.void, matriz.shape[1]))).ravel()
    _, primera, inversa = np.unique(clave, return_index=True, return_inverse=True)
    orden = np.argsort(primera)
    idx = np.empty(len(orden), dtype=np.int64)
    idx[orden] = np.arange(len(orden))
    return primera[orden], idx[inversa.ravel()]


def malla(bloque, p):
    if not len(p['P']):
        return None
    h = {k: p[k] for k in ('nombre', 'nivel', 'parte', 'material', 'tinte', 'movil', 'pieza', 'lamina') if p.get(k) is not None}
    h.update(json.loads(p.get('extra') or '{}'))
    pos = p['P'].reshape(-1, 3)
    nor = p['N'].reshape(-1, 3)
    uv = p['U'].reshape(-1, 2)
    if not (np.isfinite(pos).all() and np.isfinite(nor).all() and np.isfinite(uv).all()):
        raise ValueError(f"{h['nombre']} presenta coordenadas no finitas")
    h['caja'] = np.r_[pos.min(0), pos.max(0)].round(6).tolist()
    q, d = acotar(pos, True)
    u, du = acotar(uv)
    largos = np.linalg.norm(nor, axis=1)
    if np.any(largos < 1e-5):
        nor = nor.copy()
        p0, p1, p2 = p['P'].transpose(1, 0, 2)
        caras = np.repeat(np.cross(p1-p0, p2-p0), 3, 0)
        nor[largos < 1e-5] = caras[largos < 1e-5]
        largos = np.linalg.norm(nor, axis=1)
    n = np.pad(np.rint(nor / np.maximum(largos[:, None], 1e-15)*127).astype('i1'), ((0, 0), (0, 1)))
    canales = {'pos': (q, d), 'nor': (n, {}), 'uv0': (u, du)}
    if p.get('lamina', -1) >= 0:
        luz = p['L'].reshape(-1, 2)
        if not (np.isfinite(luz).all() and luz.min() >= -1e-6 and luz.max() <= 1+1e-6):
            raise ValueError('UV1 fuera de la lámina en '+h['nombre'])
        canales['uv1'] = (np.rint(luz.clip(0, 1)*65535).astype('<u2'), {})
    if 'C' in p:
        canales['col'] = (np.rint(p['C'].reshape(-1, 4).clip(0, 1)*255).astype('u1'), {})
    filas, ix = indices([np.ascontiguousarray(a) for a, _ in canales.values()])
    # Hay tornillería inferior a un milímetro. No conservar caras que hayan
    # colapsado en la cuantización, aunque tengan tres UV distintas.
    v = q[:, :3].reshape(-1, 3, 3).astype(np.int64)
    vivas = np.any(np.cross(v[:, 1]-v[:, 0], v[:, 2]-v[:, 0]), axis=1)
    if not vivas.all():
        ix = ix.reshape(-1, 3)[vivas].ravel()
        if not len(ix):
            return None
        activos, ix = np.unique(ix, return_inverse=True)
        filas = filas[activos]
    for nombre, (a, meta) in canales.items():
        h[nombre] = bloque.poner(a[filas], **meta)
    h['vertices'], h['indices'] = len(filas), len(ix)
    corto = len(filas) <= 65535
    h['idx'] = bloque.poner(ix.astype('<u2' if corto else '<u4'), tipo='u16' if corto else 'u32')
    if 'M' in p:
        matrices = np.asarray(p['M'][:, :3], dtype='<f4')
        if not np.isfinite(matrices).all():
            raise ValueError('Transformación inválida en '+p['nombre'])
        h['copias'] = bloque.poner(matrices, n=len(matrices))
    return h


def mobiliario(bloque, sueltos):
    grupos = defaultdict(list)
    for o in sueltos:
        grupos[serial({k: v for k, v in o.items() if k != 'sitio' and v is not None})].append(o['sitio'])
    return [dict(json.loads(k), **bloque.poner(np.asarray(sitios, dtype='<f4'), n=len(sitios)))
            for k, sitios in grupos.items()]


def camaras(E):
    return [{k: v for k, v in v.items() if k != 'foto_local' and v is not None}
            for v in E.vistas.values()]


def plano_hash(E):
    return hashlib.sha256(serial(E.plano)).hexdigest()[:20]


def exportar(E, piezas, ruta, iluminacion=None, compresion=7):
    bloque = Bloque()
    mallas = [h for p in piezas if (h := malla(bloque, p)) is not None]
    objetos = mobiliario(bloque, E.sueltos)
    if not mallas:
        raise ValueError('El guion no produjo mallas visibles.')
    partes = defaultdict(set)
    for m in mallas:
        if m['nivel'] not in E.niveles or m['parte'] not in ('base', 'cover', 'rails', 'services'):
            raise ValueError('Nivel o grupo no reconocido '+m['nombre'])
        partes[m['nivel']].add(m['parte'])
    for o in objetos:
        partes[o['nivel']].add(o.get('parte', 'services'))
    vistas = camaras(E)
    cab = dict(version=1, codigo=E.codigo, huella=plano_hash(E), mallas=mallas,
               objetos=objetos, luces=E.luces, moviles=E.moviles, vistas=vistas,
               materiales=E.materiales, obstaculos=getattr(E,'obstaculos',[]))
    datos = archivo_bin(b'TFE1', cab, bloque.datos, compresion)
    resumen = dict(mallas=len(mallas), triangulos=sum(h['indices']//3 for h in mallas),
                   visibles=sum(h['indices']//3*h.get('copias',{}).get('n',1) for h in mallas),
                   instancias=sum(h.get('copias',{}).get('n',0) for h in mallas),
                   objetos=len(E.sueltos), luces=len(E.luces), bytes=len(datos))
    ficha = dict(version=1, codigo=E.codigo, nombre=E.nombre, huella=cab['huella'], singular=E.singular,
                 niveles={k:sorted(v) for k,v in partes.items()}, geometria=resumen,
                 sha256=hashlib.sha256(datos).hexdigest(),
                 vistas=vistas, exactitud=E.exactitud, notas=E.notas,
                 **(iluminacion or {'luz': {'laminas':[]},'sondas':None}))
    if hasattr(E, 'sustituye'):
        ficha['sustituye'] = E.sustituye
    meta = serial(ficha, 2)+b'\n'
    if b'/home/' in meta or b'/workspace/' in meta:
        raise ValueError('La ficha contiene una ruta privada. Las referencias deben ser URL públicas.')
    escribir(ruta/'geo.bin', datos)
    escribir(ruta/'ficha.json', meta)
    return ficha


def indice(destino):
    """Actualiza el índice sin perder una estación terminada en otro proceso."""
    import fcntl
    destino = Path(destino)
    fd = os.open(destino, os.O_RDONLY)
    try:
        fcntl.flock(fd, fcntl.LOCK_EX)
        estaciones = {}
        for path in sorted(destino.glob('*/ficha.json')):
            f = json.loads(path.read_text())
            if not (path.parent/'geo.bin').exists():
                continue
            estaciones[f['codigo']] = dict(nombre=f['nombre'], sha256=hashlib.sha256(path.read_bytes()).hexdigest()[:16], bytes=f['geometria']['bytes'])
        escribir(destino/'indice.json', serial(dict(version=1, estaciones=estaciones), 2)+b'\n')
    finally:
        os.close(fd)


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('estacion')
    salida = parser.add_mutually_exclusive_group()
    salida.add_argument('--destino',type=Path)
    salida.add_argument('--publicar',action='store_true')
    parser.add_argument('--luz',action='store_true')
    parser.add_argument('--muestras',type=int,default=16)
    parser.add_argument('--lado',type=int,choices=(512,1024,2048),default=1024)
    parser.add_argument('--laminas',type=int,default=1)
    parser.add_argument('--rebotes',type=int,choices=(2,3,4,5,6),default=4,help='Rebotes máximos de luz indirecta en Cycles')
    parser.add_argument('--muestras-sonda',type=int,default=24,help='Muestras por dirección de cada sonda de irradiancia')
    parser.add_argument('--densidad',type=float,default=1.)
    parser.add_argument('--hilos',type=int,default=2)
    parser.add_argument('--compresion',type=int,choices=range(1,10),default=7)
    parser.add_argument('--panoramas',type=int,choices=range(5),default=0)
    parser.add_argument('--comprobar',action='store_true')
    parser.add_argument('--cycles',action='store_true',help='Luz con Cycles en vez de Embree: mucho más lenta')
    op=parser.parse_args(argv)
    destino=op.destino or (Path(t.MODELOS) if op.publicar else Path(t.QA)/'modelos')
    inicio=time.monotonic()
    E = t.cargar(op.estacion)
    print(E.nombre, t.recuento(), f'{time.monotonic()-inicio:.2f} s', flush=True)
    piezas = mesh.preparar(E, densidad=op.densidad)
    print('Mallas y UV',len(piezas), f'{time.monotonic()-inicio:.2f} s', flush=True)
    luz=None
    ruta = destino/E.codigo
    panoramas=None
    if op.panoramas:
        from reflejos import panoramas as calcular
        panoramas=calcular(E,ruta,op.panoramas,hilos=op.hilos)
    if op.luz:
        from importlib import import_module
        hornear = import_module('hornear' if op.cycles else 'luz_rapida').hornear
        luz = hornear(E,piezas,ruta,op)
    if panoramas:
        luz = dict(luz or {'sondas':None}, reflejos=panoramas)
    ficha = exportar(E,piezas,ruta,luz,op.compresion)
    if op.comprobar:
        from leer_est import leer
        cab, mallas = leer(ruta/'geo.bin')
        for q in mallas:
            assert q['F'].min() >= 0 and q['F'].max() < len(q['P'])
            assert np.isfinite(q['P']).all() and np.isfinite(q['U']).all()
            assert np.abs(np.linalg.norm(q['N'],axis=1)-1).max() < .02, q['nombre']
        assert len(cab['mallas']) == ficha['geometria']['mallas']
    indice(destino)
    print(ruta, ficha['geometria'], f'{time.monotonic()-inicio:.2f} s', flush=True)


if __name__ == '__main__':
    main(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else None)
