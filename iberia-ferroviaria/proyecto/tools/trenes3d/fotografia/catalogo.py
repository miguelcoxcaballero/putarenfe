"""Control de procedencia, compresión y coherencia de las dos ediciones."""
import argparse
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
from PIL import Image, ImageChops, ImageStat

from rodaje import (AQUI, CALCAS, RETORNOS, caras_calca, descripcion,
                    exportar_camaras, juego, leer, piezas, vista)
from atlas import Atlas

PROYECTO = AQUI.parents[2]
NAVE = PROYECTO / 'dist/estaciones/taller.js'
EPOCAS = ('antigua', 'nueva')
REVELADO = ' + Embree (luz rasante)'


def huella(path):
    return sha256(path.read_bytes()).hexdigest()


def fuente(path):
    return {'ruta': str(path.relative_to(PROYECTO)), 'sha256': huella(path)}


def codificar(im, limite):
    """Buscar la mejor calidad WebP dentro del presupuesto de la fototeca."""
    def prueba(calidad):
        b = BytesIO()
        im.save(b, format='WEBP', quality=calidad, method=6)
        return b.getvalue()
    a, b = 66, 94
    mejor = None
    while a <= b:
        q = 90 if a == 66 and b == 94 else (a + b) // 2
        datos = prueba(q)
        if len(datos) <= limite:
            mejor = (datos, q)
            a = q + 1
        else:
            b = q - 1
    if mejor is None:
        raise ValueError('La imagen supera el límite con calidad 66')
    return mejor


def procedencia(item, epoca):
    base, ficha, via = descripcion(item)
    datos = {
        'id': item['id'], 'foto': item['foto'], 'nombre': item['nombre'],
        'epoca': epoca, 'serie': item['modelo'],
        'librea': item[epoca], 'anchoVia': via,
        'variante': item['id'] if item['id'] in ficha.get('variantes', {}) else None,
        'vehiculos': [x['vehiculo'] for x in ficha['formacion']],
        'malla': fuente(base / 'cerca.malla'), 'ficha': fuente(base / 'ficha.json'),
        'textura': fuente(base / 'libreas' / (item[epoca] + '.webp')),
        'nave': fuente(NAVE)
    }
    ajustes = []
    serie = ficha['id']
    if serie in CALCAS:
        ajustes.append('Fondo transparente de la calca')
    if serie in RETORNOS:
        ajustes.append('Continuidad de UV en el retorno inferior del capó')
    if serie == 'iryo':
        ajustes.append('Reflejo atenuado en la punta')
    if serie == 's253' and epoca == 'nueva':
        ajustes.append('UV de la chapa alineados con el marco de la luna frontal')
    if ajustes:
        datos['ajustes'] = ajustes
    return datos


def anotar(args, item, epoca, pose, programa, salida, calidad):
    return {
        **procedencia(item, epoca), 'archivo': salida.name,
        'camara': pose, 'motor': programa, 'muestras': args.muestras,
        'resolucion': [args.ancho, round(2 * args.ancho / 3)],
        'calidadWebP': calidad, 'bytes': salida.stat().st_size, 'sha256': huella(salida)
    }


def actualizar(carpeta, imagen):
    path = carpeta / 'catalogo.json'
    indice = json.loads(path.read_text(encoding='utf-8')) if path.exists() else {'imagenes': []}
    indice['imagenes'] = [x for x in indice['imagenes'] if x['archivo'] != imagen['archivo']]
    indice['imagenes'].append(imagen)
    indice['imagenes'].sort(key=lambda x: x['archivo'])
    tmp = path.with_suffix('.tmp')
    tmp.write_text(json.dumps(indice, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    tmp.replace(path)


def vigente(args, item, epoca, pose, programa):
    """Reanudar sólo cuando imagen, fuentes y parámetros coinciden."""
    ruta = args.salida / (item['foto'] + '-' + epoca + '.webp')
    indice = args.salida / 'catalogo.json'
    if not ruta.is_file() or not indice.is_file():
        return False
    datos = json.loads(indice.read_text(encoding='utf-8'))
    d = next((v for v in datos['imagenes'] if v['archivo'] == ruta.name), None)
    if not d or ruta.stat().st_size > args.limite:
        return False
    actual = anotar(args, item, epoca, pose, programa, ruta, d['calidadWebP'])
    return d == actual


def comprobar_fuentes():
    """Validar la formación completa y la correspondencia con las vistas 3D."""
    modelos = juego('catalogo')
    assert len(modelos) == len(set(m['foto'] for m in modelos)), 'Identificador de foto repetido'
    poses = {}
    for item in modelos:
        base, ficha, via = descripcion(item)
        atlas = Atlas(ficha['vehiculos'])
        nivel = leer(base / 'cerca.malla')
        cuentas = {n for n, _, _, _ in piezas(ficha, nivel, via)}
        assert cuentas == set(range(len(ficha['formacion']))), item['id']
        calcas = {nombre for nombre, grupos in nivel[1].items()
                  for g in grupos if g['clase'] == 'carroceria' and caras_calca(g['U'], g['F'], atlas).any()}
        assert calcas == set(CALCAS.get(ficha['id'], ())), (item['id'], calcas)
        huellas = set()
        for ep in EPOCAS:
            librea = base / 'libreas' / (item[ep] + '.webp')
            with Image.open(librea) as im:
                assert im.size == atlas.tam, librea
                im.verify()
            huellas.add(huella(librea))
        assert len(huellas) == 2, item['id']
        if not item.get('oferta'):
            poses[item['foto']] = vista(ficha, nivel, via)
    tabla = PROYECTO / 'dist/estaciones/taller-vistas.js'
    assert tabla.read_text(encoding='utf-8') == exportar_camaras(poses), tabla
    print(len(poses), 'cámaras de serie y', len(modelos), 'pares de libreas comprobados.')


def verificar(carpeta, limite, ancho):
    check = json.loads((carpeta / 'catalogo.json').read_text(encoding='utf-8'))
    datos = {x['archivo']: x for x in check['imagenes']}
    modelos = juego('catalogo')
    esperados = {m['foto'] + '-' + e + '.webp' for m in modelos for e in EPOCAS}
    assert len(datos) == len(check['imagenes']), 'Registro duplicado en catalogo.json'
    assert set(datos) == esperados, f'Diferencias con el catálogo: {esperados ^ set(datos)}'
    assert len({x['sha256'] for x in datos.values()}) == len(esperados), 'Hay fotos duplicadas'
    for m in modelos:
        base, ficha, via = descripcion(m)
        pose = vista(ficha, leer(base / 'cerca.malla'), via, m.get('oferta'))
        par = []
        for epoca in EPOCAS:
            archivo = m['foto'] + '-' + epoca + '.webp'
            d = datos[archivo]
            ruta = carpeta / archivo
            for clave, valor in procedencia(m, epoca).items():
                assert d[clave] == valor, (archivo, clave)
            assert d['motor'].endswith(REVELADO), archivo
            assert d['camara'] == pose, archivo
            assert d['resolucion'] == [ancho, round(ancho * 2 / 3)], archivo
            assert d['sha256'] == huella(ruta) and d['bytes'] == ruta.stat().st_size <= limite, archivo
            with Image.open(ruta) as im:
                assert im.format == 'WEBP' and im.size == tuple(d['resolucion']), archivo
                par.append(im.convert('RGB').resize((270, 180)))
        cambio = ImageStat.Stat(ImageChops.difference(*par)).mean
        assert sum(cambio) > 5, f'No se distingue el repintado de {m["id"]}'
    print(len(datos), 'fotos comprobadas.', sum(x['bytes'] for x in datos.values()), 'bytes.')


if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--salida', type=Path, help='Comprobar también las imágenes terminadas')
    p.add_argument('--limite', type=int, default=160000)
    p.add_argument('--ancho', type=int, default=1536)
    a = p.parse_args()
    comprobar_fuentes()
    if a.salida:
        verificar(a.salida, a.limite, a.ancho)

