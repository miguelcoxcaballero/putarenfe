"""Lector de geo.bin y de los .bin de objetos (TFE1) para Blender y para las comprobaciones."""
import gzip
import json
import os
import struct
import numpy as np
import taller_est as t


def leer(ruta):
    """(cabecera, [malla…]) con pos, nor, uv0, uv1, col e idx ya en coma flotante, en ejes del plano."""
    b = open(ruta, 'rb').read()
    b = gzip.decompress(b) if b[:2] == b'\x1f\x8b' else b
    assert b[:4] == b'TFE1', 'No es TFE1'
    n = struct.unpack('<I', b[4:8])[0]
    cab = json.loads(b[8:8 + n])
    o = 8 + n + (-(8 + n) % 4)
    d = memoryview(b)[o:]
    sal = []
    for m in cab['mallas']:
        nv, r = m['vertices'], dict(m)
        q = np.frombuffer(d, '<i2', nv * 4, m['pos']['en']).reshape(-1, 4)[:, :3]
        r['P'] = q * np.array(m['pos']['escala']) + np.array(m['pos']['origen'])
        r['N'] = np.frombuffer(d, 'i1', nv * 4, m['nor']['en']).reshape(-1, 4)[:, :3] / 127.
        if m.get('uv0'):
            r['U'] = np.frombuffer(d, '<u2', nv * 2, m['uv0']['en']).reshape(-1, 2) * np.array(m['uv0'].get('escala', [1 / 65535] * 2)) + np.array(m['uv0'].get('origen', [0, 0]))
        if m.get('uv1'):
            r['L'] = np.frombuffer(d, '<u2', nv * 2, m['uv1']['en']).reshape(-1, 2) / 65535.
        if m.get('col'):
            r['C'] = np.frombuffer(d, 'u1', nv * 4, m['col']['en']).reshape(-1, 4) / 255.
        r['F'] = np.frombuffer(d, '<u2' if m['idx']['tipo'] == 'u16' else '<u4', m['indices'], m['idx']['en']).reshape(-1, 3).astype(np.int64)
        if m.get('copias'):
            r['M'] = np.frombuffer(d, '<f4', m['copias']['n'] * 12, m['copias']['en']).reshape(-1, 3, 4)
        sal.append(r)
    return cab, sal


def a_blender(m, nombre):
    """Malla de Blender a partir de una de leer()."""
    bpy = t.bpy
    me = bpy.data.meshes.new(nombre)
    P, F = m['P'], m['F']
    me.vertices.add(len(P))
    me.vertices.foreach_set('co', np.stack([P[:, 0], -P[:, 2], P[:, 1]], 1).astype(np.float32).ravel())
    me.loops.add(F.size)
    me.loops.foreach_set('vertex_index', F.ravel().astype(np.int32))
    me.polygons.add(len(F))
    me.polygons.foreach_set('loop_start', np.arange(0, F.size, 3, dtype=np.int32))
    me.polygons.foreach_set('use_smooth', np.ones(len(F), bool))
    me.update(calc_edges=True)
    if 'U' in m:
        me.uv_layers.new(name='UV').data.foreach_set('uv', m['U'][F.ravel()].astype(np.float32).ravel())
    N = m['N']
    me.normals_split_custom_set_from_vertices(np.stack([N[:, 0], -N[:, 2], N[:, 1]], 1).astype(np.float32))
    mat = m['material']
    try:
        t.ficha_material(mat)
    except KeyError:
        d = (m.get('ficha') or {})
        t.E.materiales[mat] = dict(tex=None, color=d.get('color', [.5, .5, .5]), rug=d.get('rug', [.4, .6]), metal=d.get('metal', 0), media=d.get('color', [.5, .5, .5]))
    tin = m.get('tinte')
    me.materials.append(t.material(mat, tin if tin and tin != [1, 1, 1] else None))
    return me


def mallas_objeto(ide, variante=0):
    """Mallas de cerca de un objeto del catálogo, o None si todavía no está."""
    for r in (os.path.join(t.OBJETOS, ide + '.bin'), os.path.join(t.QA, 'objetos', ide + '.bin')):
        if os.path.exists(r):
            try:
                cab, ms = leer(r)
            except Exception as e:                              # a medio escribir por otro equipo
                print('No se pudo leer', r, e)
                continue
            if cab.get('materiales'):
                for n, f in cab['materiales'].items():
                    if n not in t.MATERIALES:
                        t.E.materiales.setdefault(n, f)
            v = cab.get('variantes') or []
            ids = {variante, str(variante), v[variante]['id'] if isinstance(variante, int) and variante < len(v) else None} - {None}
            return [a_blender(m, ide + '·' + m['material']) for m in ms
                    if m.get('lod', 0) == 0 and (m.get('variante') is None or m['variante'] in ids)]
    return None
