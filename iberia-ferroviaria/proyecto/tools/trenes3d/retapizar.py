"""Actualizar butacas y unión de vestíbulos sin hornear de nuevo los coches.

Ejemplo de uso desde tools/trenes3d
    python retapizar.py todos --carpeta /tmp/tapizados
    node banco.mjs todos --pruebas --carpeta=/tmp/tapizados

El destino siempre es un directorio de trabajo. Se verifica la igualdad
binaria de todos los grupos sin cambios antes de escribir los resultados.
"""
from pathlib import Path
from types import SimpleNamespace
import argparse
import functools
import gzip
import json
import re
import shutil
import struct
import numpy as np
import atlas
import exportar
from _malla import Malla
from _interior import _asiento,paso_sala
from fabricar import validar,actualizar
from taller import Tren,DE_PIE


def leer_grupos(datos):
    cuerpo=gzip.decompress(datos)
    firma,version,n=struct.unpack('<4sII',cuerpo[:12])
    assert firma==b'TF3D' and version==1
    cabecera=json.loads(cuerpo[12:12+n])
    inicio=12+n
    grupos={}
    for pieza,tramos in cabecera['mallas'].items():
        largo=sum(t['nv']*(9+t['normales']//4+(4 if t['uv'] else 0))+12*t['nt']
                  for t in tramos)
        grupos[pieza]=cuerpo[inicio:inicio+largo]
        inicio+=largo
    assert inicio==len(cuerpo)
    return cabecera,grupos


def empaquetar(cabecera,grupos):
    cab=json.dumps(cabecera,ensure_ascii=False,separators=(',',':')).encode()
    cab+=b' '*(-len(cab)%4)
    cuerpo=b''.join(grupos[k] for k in cabecera['mallas'])
    return gzip.compress(b'TF3D'+struct.pack('<II',1,len(cab))+cab+cuerpo,9,mtime=0)


@functools.lru_cache(None)
def geometria(nombre):
    if nombre=='paso-sala':
        return paso_sala()
    ancho,alto,asa=map(int,re.fullmatch(r'butaca-(\d+)-(\d+)-(-?\d+)',nombre).groups())
    piezas={}
    tren=SimpleNamespace(piezas=piezas,pieza=piezas.__setitem__)
    v=SimpleNamespace(tren=tren,poner_pieza=lambda *args,**kwargs:None)
    _asiento(v,0,0,0,1,ancho/1000,alto/1000,asa)
    # Oclusión del suelo, las patas y los asientos contiguos. El resto del
    # tren ya tiene su propio horneado de luz y conserva todos sus vértices.
    banco=Malla().caja(0,.964,2,2.4,.072,3.8,'gris_oscuro')
    vecinos=[dict(pieza=nombre,x=x,y=1.,z=z) for x,z in (
        (0,2),(ancho/1000+.036,2),(-ancho/1000-.036,2),(0,1.08),(0,2.92))]
    exportar.hornear({'banco':dict(largo=4,malla=banco,instancias=vecinos)},
                     piezas,rayos=96,vecinos=False)
    return piezas[nombre]


@functools.lru_cache(None)
def grupo_nuevo(nombre,alto):
    lamina=atlas.Atlas.__new__(atlas.Atlas)
    lamina.alto=alto
    nuevo=exportar.agrupar(geometria(nombre),lamina)
    cab,grupos=leer_grupos(exportar.codificar({nombre:nuevo},{}))
    return cab['mallas'][nombre],grupos[nombre]


def incluir_pasos(base,ficha,cabecera):
    """Identifica las hojas interiores de vidrio de las primeras entregas."""
    if 'paso-sala' in cabecera['mallas']:
        return False
    _,mallas=exportar.leer(base/'cerca.malla')
    n=0
    for vehiculo in ficha['vehiculos']:
        id_=vehiculo['id']
        instancias=cabecera['vehiculos'][id_]['instancias']
        for g in mallas[id_]:
            if g['clase']!='vidrio_claro':
                continue
            p=g['P']
            q=p[np.abs(np.abs(p[:,0])-.42)<.0008]
            for z in np.unique(np.round(q[:,2],3)):
                if not .24<z<vehiculo['largo']-.24: continue
                hoja=q[np.isclose(q[:,2],z,atol=.0008)]
                if len(hoja)<4 or abs(np.ptp(hoja[:,0])-.84)>.002 or abs(np.ptp(hoja[:,1])-1.98)>.002:
                    continue
                instancias.append(dict(pieza='paso-sala',x=0.,y=round(float(hoja[:,1].min()),4),z=float(z),giro=0.))
                n+=1
    return n>0


def retapizar(origen,destino,serie):
    base=origen/serie
    ficha=json.loads((base/'ficha.json').read_text(encoding='utf8'))
    if ficha.get('mercancias'):
        return
    if serie in DE_PIE:
        ficha['de_pie']=DE_PIE[serie]
    original=(base/'cerca.malla').read_bytes()
    cabecera,grupos=leer_grupos(original)
    assert cabecera['modelo']==serie and cabecera['nivel']=='cerca'
    actual=dict(grupos)
    modelos=[k for k in grupos if k.startswith('butaca-')]
    assert modelos,serie
    if incluir_pasos(base,ficha,cabecera):
        modelos.append('paso-sala')
    for pieza in modelos:
        cabecera['mallas'][pieza],actual[pieza]=grupo_nuevo(pieza,ficha['lamina'][1])
    nuevo=empaquetar(cabecera,actual)
    cab,comprobacion=leer_grupos(nuevo)
    assert cab==cabecera
    assert all(v==comprobacion[k] for k,v in grupos.items() if k not in modelos)
    triangulos={k:sum(t['nt'] for t in g) for k,g in cab['mallas'].items()}
    for v in ficha['vehiculos']:
        instancias=cab['vehiculos'][v['id']]['instancias']
        v['triangulos']['cerca']=triangulos[v['id']]+sum(triangulos[p]
            for i in instancias for p in exportar.piezas_de(i))
    carpeta=destino/serie
    shutil.copytree(base,carpeta,dirs_exist_ok=True)
    (carpeta/'cerca.malla').write_bytes(nuevo)
    actualizar(carpeta/'ficha.json',ficha)
    validar(ficha,carpeta)
    print(serie,', '.join(modelos),f'{(len(nuevo)-len(original))/1024:+.1f} kB')


if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('series',nargs='+')
    p.add_argument('--origen',type=Path,default=Path(exportar.SALIDA))
    p.add_argument('--carpeta',type=Path,required=True)
    opciones=p.parse_args()
    origen=opciones.origen.resolve()
    salida=opciones.carpeta.resolve()
    assert origen!=salida and salida!=Path(exportar.SALIDA).resolve()
    indice=json.loads((origen/'indice.json').read_text(encoding='utf8'))
    for nombre in (indice if 'todos' in opciones.series else opciones.series):
        if nombre not in indice:
            raise ValueError(f'No existe la serie {nombre}')
        retapizar(origen,salida,nombre)
    Tren.indice(str(salida))
