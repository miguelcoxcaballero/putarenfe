"""Extrae las normales mensuales de observatorios de AEMET. Solo para construir los datos.

Uso: python tools/red/clima.py /ruta/externa/para/cache
Las tablas originales no se sirven ni se requieren durante una partida.
"""
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from urllib.request import urlopen
import json,re,html,sys

ORIGEN = 'https://www.aemet.es/es/serviciosclimaticos/datosclimatologicos/valoresclimatologicos'
DESTINO = Path(__file__).resolve().parents[2] / 'dist' / 'red' / 'normales.js'
cache=Path(sys.argv[1])
cache.mkdir(exist_ok=True,parents=True)


def pagina(codigo, comunidad):
    ficha = cache / f'{codigo}.html'
    if not ficha.exists():
        with urlopen(f'{ORIGEN}?l={codigo}&k={comunidad}',timeout=18) as fd:
            datos=fd.read()
        if 'data-fulltext="Enero"' not in datos.decode('latin-1'):
            raise ValueError('Página incompleta')
        ficha.write_bytes(datos)
    return ficha.read_text(encoding='latin-1')


def extraer(datos):
    codigo, comunidad, nombre = datos
    try:
        texto=pagina(codigo,comunidad)
        estacion=re.search(r'Ind. climatol.gico</span>:&nbsp;([^<]+)',texto)
        if estacion.group(1).strip()!=codigo:raise ValueError(estacion.group(1))
        x,y=(float(re.search(f'class="{k}"\\s+title="([-.0-9]+)',texto).group(1)) for k in ('longitude','latitude'))
        h=int(re.search(r'Altitud \(m\)</span>:&nbsp;(-?\d+)',texto).group(1))
        periodo=re.search(r'Periodo</span>:&nbsp;(\d{4}-\d{4})',texto).group(1)
        filas=[]
        for fila in re.findall(r'data-fulltext="[^"]+">[^<]+</th>(.*?)</tr>',texto,re.S)[:12]:
            columnas=[html.unescape(e).strip() for e in re.findall(r'<td[^>]*>(.*?)</td>',fila,re.S)]
            def numero(i):
                t=columnas[i].replace(',','.')
                return float(t) if re.fullmatch(r'-?\d+(\.\d+)?',t) else None
            # TM, Tm, precipitación, días con precipitación ≥1 mm, nieve, tormenta y niebla
            filas.append([numero(i) for i in (1,2,3,5,6,7,8)])
        if len(filas)!=12 or any(x[0] is None or x[1] is None for x in filas):
            raise ValueError('Faltan meses o temperaturas')
        return [codigo,comunidad,nombre,round(x,5),round(y,5),h,periodo,filas]
    except Exception as exc:
        print(codigo,nombre,exc,flush=True)
        return None


if __name__=='__main__':
    lista=json.JSONDecoder().raw_decode(pagina('3195','mad').split('var comunidades = ')[1])[0]
    datos=[(e['id'],p['idccaa'],e['nombre']) for c in lista for p in c['provincias'] for e in p['estaciones']]
    with ThreadPoolExecutor(3) as pool:
        filas=[fila for fila in pool.map(extraer,datos) if fila]
    print('Estaciones con datos',len(filas),'de',len(datos),flush=True)
    if len(filas) < .95*len(datos):sys.exit(1)
    encabezado='// Fuente AEMET. Normales climatológicas de los observatorios. Generado con tools/red/clima.py.\n'
    DESTINO.write_text(encabezado+'export const NORMALES=[\n'+',\n'.join(json.dumps(f,separators=(',',':'),ensure_ascii=False) for f in filas)+'\n];\n')
