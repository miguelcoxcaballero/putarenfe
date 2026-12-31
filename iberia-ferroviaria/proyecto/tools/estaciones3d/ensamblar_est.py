"""Verifica y reúne las salidas independientes de exportar_est y reflejos.

python ensamblar_est.py 60000 --luz /tmp/luces --panoramas /tmp/vistas
Añadir --publicar para instalar en el visor. Sin --publicar no escribe nada.
"""
import argparse
import gzip
import json
import hashlib
from pathlib import Path
import struct
from PIL import Image

import taller_est as t
from exportar_est import archivo_bin, escribir, indice, plano_hash, serial
from leer_est import leer


def necesita(condicion, motivo):
    if not condicion:
        raise ValueError(motivo)


def paginas(datos):
    """Compatibilidad de teleindicadores compuestos horneados con el formato anterior.

    TFE1 conserva los cuatro flotantes de cada instancia. Reagrupar las contiguas
    de cada pórtico mantiene inalterados tanto vértices como los índices UV.
    """
    plano=gzip.decompress(datos)
    firma,n=struct.unpack_from('<4sI',plano)
    cab=json.loads(plano[8:8+n])
    bloque=plano[8+n+(-n%4):]
    grupos=[]
    for g in cab['objetos']:
        if g['id']!='teleindicador' or 'pagina' in (g.get('datos') or {}):
            grupos.append(g)
            continue
        i=0
        while i<g['n']:
            # El pórtico de viajeros.panel tiene un paso fijo de 3,35 m.
            j=i+1
            prev=struct.unpack_from('<4f',bloque,g['en']+i*16)
            while j<g['n']:
                sitio=struct.unpack_from('<4f',bloque,g['en']+j*16)
                distancia=(sitio[0]-prev[0])**2+(sitio[2]-prev[2])**2
                if abs(distancia-3.35**2)>.01 or abs(sitio[1]-prev[1])>.005 or abs(sitio[3]-prev[3])>.001:
                    break
                j+=1
                prev=sitio
            for k in range(i,j):
                grupos.append(dict(g,en=g['en']+k*16,n=1,datos=dict(g.get('datos') or {},pagina=k-i)))
            i=j
    if grupos==cab['objetos']:
        return datos
    cab['objetos']=grupos
    return archivo_bin(firma,cab,bloque)


def armado(codigo, luz, panoramas, geometria=False):
    a=luz/codigo
    b=(panoramas or luz)/codigo
    f=json.loads((a/'ficha.json').read_text())
    e=t.Estacion(codigo)
    necesita(f['codigo']==codigo and f['huella']==plano_hash(e),'El plano de la estación ha cambiado')
    archivos={'geo.bin':(a/'geo.bin').read_bytes()}
    necesita(hashlib.sha256(archivos['geo.bin']).hexdigest()==f['sha256'],'SHA-256 de geometría incorrecto')
    cab, mallas=leer(a/'geo.bin')
    necesita(cab['huella']==f['huella'] and cab['codigo']==codigo,'La geometría no corresponde al plano')
    g=f['geometria']
    necesita(len(mallas)==g['mallas'] and g['bytes']==len(archivos['geo.bin']),'Tamaño de malla incorrecto')
    necesita(f['exactitud'] and f['vistas'],'Se necesitan referencias y cámaras')
    for m in mallas:
        necesita(m['nivel'] in e.niveles,'Piso desconocido')
        necesita(m['F'].max()<len(m['P']),'Índice fuera de la malla')
        if m['lamina']>=0:
            necesita('L' in m and m['lamina']<len(f['luz']['laminas']),'UV1 sin iluminación')
    if not geometria:
        necesita(f['luz']['laminas'] and f.get('sondas'),'Falta luz o rejilla de sondas')
    def importar(carpeta,nombre):
        necesita(nombre==Path(nombre).name and nombre not in ('..','.'),'Ruta no relativa al paquete')
        archivos[nombre]=(carpeta/nombre).read_bytes()
        return archivos[nombre]
    def textura(carpeta,item,campo,escala,mapa=False):
        nombre=item[campo]
        importar(carpeta,nombre)
        with Image.open(carpeta/nombre) as im:
            im.load()
            necesita(im.format=='WEBP' and item[escala]>0,'Compresión o escala incorrecta')
            w,h=im.size
            necesita(w==h==f['luz']['lado'] if mapa else w==2*h,'Tamaño incompatible con el visor')
            necesita(any(hi>lo for lo,hi in im.convert('RGB').getextrema()),'Textura vacía en '+nombre)
    for pagina in f['luz']['laminas']:
        for k in ('dia','art'):
            textura(a,pagina,k,'escala_'+k,True)
    if f.get('sondas'):
        datos=gzip.decompress(importar(a,f['sondas']))
        firma,n=struct.unpack_from('<4sI',datos)
        c=json.loads(datos[8:8+n])
        sitios=c['nx']*c['nz']*len(c['alturas'])
        requiere=8+n+(-n%4)+c['valida']['en']+sitios
        necesita(firma==b'TFS1' and sitios>0 and len(datos)>=requiere,'Rejilla de sondas incompleta')
        necesita(len(c['alturas'])==3*len(e.niveles),'Faltan plantas en las sondas')
    if (b/'reflejos.json').exists():
        f['reflejos']=json.loads((b/'reflejos.json').read_text())
    elif (b/'ficha.json').exists():
        entrada=json.loads((b/'ficha.json').read_text())
        necesita(entrada['codigo']==codigo and entrada['huella']==f['huella'],'Reflejos de otra versión del plano')
        f['reflejos']=entrada.get('reflejos',[])
    if not geometria:
        necesita(len(f.get('reflejos',()))>=2,'Faltan vistas panorámicas')
    for z in f.get('reflejos',[]):
        necesita(z['nivel'] in e.niveles and len(z['centro'])==3,'Sonda panorámica no válida')
        for su in ('','_art'):
            if z.get('archivo'+su):
                textura(b,z,'archivo'+su,'escala'+su)
    archivos['geo.bin']=paginas(archivos['geo.bin'])
    g['bytes']=len(archivos['geo.bin'])
    f['sha256']=hashlib.sha256(archivos['geo.bin']).hexdigest()
    # La ficha es el último archivo que se instala. El índice se publica al final.
    archivos['ficha.json']=serial(f,2)+b'\n'
    peso=sum(map(len,archivos.values()))
    print(f"{codigo} · {len(mallas)} mallas · {g['triangulos']} triángulos · {g['visibles']} instanciados · "
          f"{len(f['exactitud'])} cotas · {len(archivos)} archivos · {peso/1e6:.2f} MB")
    if peso>9_000_000 or g['triangulos']>600_000 or g['visibles']>2_200_000:
        print('Revisar el presupuesto para una estación singular')
    return archivos


if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('estaciones',nargs='+')
    p.add_argument('--luz',type=Path,default=Path(t.MODELOS))
    p.add_argument('--panoramas',type=Path)
    p.add_argument('--geometria',action='store_true',help='Admite paquetes de prueba con la iluminación sin hornear')
    p.add_argument('--publicar',action='store_true')
    a=p.parse_args()
    destino=Path(t.MODELOS)
    for codigo in a.estaciones:
        necesita(codigo.isnumeric() and len(codigo)==5,'Se espera un código de estación de cinco cifras')
        conjunto=armado(codigo,a.luz,a.panoramas,a.geometria)
        if a.publicar:
            for nombre,contenido in conjunto.items():
                escribir(destino/codigo/nombre,contenido)
    if a.publicar:
        indice(destino)
