"""Reflejos del edificio con la cámara panorámica de Cycles, en luz lineal.

El cálculo usa el edificio a resolución completa. Para iterar, tras exportar
la geometría con luz, se puede invocar este archivo por separado.
"""
import argparse
import hashlib
import json
import math
from pathlib import Path
import tempfile
import time

import numpy as np
import taller_est as t
import ver_est as ver
from exportar_est import indice, escribir, serial
from hornear import webp, cielo, rgb

bpy=t.bpy

# Centros sobre corredores transitables. La altura de los ojos se hereda de la
# cámara contrastada con su foto cuando existe. La caja limita el parallax.
ESPECIALES={
    '54413':[
        ('vestibulo','P0','vestibulo',[-56,0,-249.1,45,11.44,-169.3]),
        ('andenes','P0','andenes',[-34.35,0,-150.82,25.13,10.05,206.375]),
        ('cercanias','N1','cercanias',[34.15,-8.,-95.,55.16,-1.4,113.5]),
        ('exterior','P0','plaza',None)],
    '92102':[
        ('vestibulo','P0','vestibulo',[-20.4,0,-168.15,-9.6,10.43,-145.55]),
        ('andenes','P0','andenes',[-1,0,-195,21.32,6.52,162]),
        ('exterior','P0','portada',None)],
    '04040':[
        ('vestibulo','P1','hotel',[-55,8,-237,54,27.6,-141]),
        ('andenes','P0','anden-bancos',[-56,0,-140,53,27.6,163]),
        ('exterior','P1','ebro',None)],
    '71801':[
        ('vestibulo','P0','control',[-66,0,-144,67,4.9,-4.5]),
        ('andenes','N1','anden-ave',[-66,-7,-150,67,-1,65]),
        ('exterior','P0','paisos-catalans',None)],
    '17000':[
        ('vestibulo','P1','embarque',[-117.5,7,-278.2,127,17.05,-192]),
        ('andenes','P0','alta-velocidad',[-118,0,-227,127,6,180]),
        ('galeria','N1','galeria',[-17,-5,-109,120,-.3,-91]),
        ('exterior','P1','plaza',None)],
    '60000':[
        ('nave','P0','nave-suelo',[-14,-.2,-350,39,25,-200]),
        ('salidas','P0',[20,1.63,-160],[-61,0,-202,58,5.75,-137]),
        ('andenes','P0',[20.1,1.66,-78],[-64,0,-135,60,21.6,49]),
        ('exterior','P0','fachada',None)],
}


def tomar(E,n):
    if E.codigo in ESPECIALES:
        return ESPECIALES[E.codigo][:n]
    vistas=list(E.vistas.values())
    def por(nombre,nivel,defecto):
        y=E.y(nivel)+1.62
        return next((v['ojo'] for v in vistas if any(a in v['id'].lower() for a in nombre) and
                     abs(v['ojo'][1]-y)<1.9 and not v.get('corte')),defecto)
    h=max(E.vestibulos, key=lambda a:a['w']*a['d'])
    nivel=h['level']
    x,y,z=h['x'],E.y(nivel),h['z']
    w,d=h['w']/2,h['d']/2
    sala=por(['vestibulo','hall','embarque','taquillas','salidas'],nivel,[x+w*.21,y+1.62,z-d*.06])
    caja=[x-w,y,z-d,x+w,y+h['h'],z+d]
    resultado=[('vestibulo',nivel,sala,caja)]
    if E.andenes:
        a=max(E.andenes,key=lambda p:p['w']*min(250,p['d']))
        p=a['level']
        ojo=por(['anden','nave','via-','vias'],p,[a['x']+.24*a['w'],E.y(p)+1.65,a['z']-.34*a['d']])
        limites=[min(r['x']-r['w']/2 for r in E.andenes),E.y(p),min(r['z']-r['d']/2 for r in E.andenes),
                 max(r['x']+r['w']/2 for r in E.andenes),E.y(p)+(6 if p=='N1' else 17),max(r['z']+r['d']/2 for r in E.andenes)]
        resultado.append(('andenes',p,ojo,limites))
    resultado.append(('exterior',nivel,('entrada' if E.codigo=='03216' else por(['plaza','fachada','exterior'],nivel,[x+3,y+1.7,z-d-24])),None))
    return resultado[:n]


def panoramas(E,ruta,numero=3,muestras=6,hilos=2,ancho=1024,solo=None):
    inicio=time.monotonic()
    zonas=[]
    for clave,nivel,camara,caja in tomar(E,numero):
        if solo and clave not in solo:continue
        ojo=E.vistas[camara]['ojo'] if isinstance(camara,str) else camara
        h=dict(id=clave,nivel=nivel,centro=ojo)
        if caja and all(caja[i]<ojo[i]<caja[i+3] for i in range(3)):
            h['caja']=caja
        zonas.append(h)
    e=ver.motor(ancho,ancho//2,muestras,hilos,4)
    e.cycles.sample_clamp_indirect=7
    e.cycles.use_adaptive_sampling=False
    cam=bpy.data.objects.new('Panorama de sala',bpy.data.cameras.new('Panorama de sala'))
    e.collection.objects.link(cam)
    cam.data.type='PANO'
    cam.data.panorama_type='EQUIRECTANGULAR'
    cam.data.clip_start,cam.data.clip_end=.035,1800.
    cam.rotation_euler=(math.pi/2,0,-math.pi/2)
    e.camera=cam
    e.render.image_settings.file_format='OPEN_EXR'
    e.render.image_settings.color_depth='16'
    with tempfile.TemporaryDirectory() as tmp:
        e.render.filepath=str(Path(tmp)/'entorno.exr')
        for dia in (True,False):
            cielo(dia,True)
            for q in zonas:
                if not dia and q['id']=='exterior':
                    continue
                cam.location=t.P(*q['centro'])
                bpy.context.view_layer.update()
                bpy.ops.render.render(write_still=True)
                im=bpy.data.images.load(e.render.filepath,check_existing=False)
                a=rgb(im)
                bpy.data.images.remove(im)
                if not np.isfinite(a).all() or a.max()<1e-6:
                    print('Panorama vacío en',q['id'],'día' if dia else 'noche',flush=True)
                    continue
                nombre='reflejo-'+q['id']+('' if dia else '-art')+'.webp'
                q['escala' if dia else 'escala_art']=webp(ruta/nombre,np.maximum(a,0),87)
                q['archivo' if dia else 'archivo_art']=nombre
                print(nombre,'·',np.round(np.quantile(a,[.25,.5,.75,.98]),4),round(time.monotonic()-inicio,1),'s',flush=True)
    return [q for q in zonas if 'archivo' in q or 'archivo_art' in q]


if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('codigo')
    p.add_argument('--destino',type=Path,default=Path(t.QA)/'modelos')
    p.add_argument('--solo',nargs='+',help='Recalcular estas salas conservando el resto de esta exportación')
    p.add_argument('--numero',type=int,default=4)
    p.add_argument('--muestras',type=int,default=6)
    p.add_argument('--hilos',type=int,default=2)
    p.add_argument('--ancho',type=int,choices=[512,1024],default=1024)
    a=p.parse_args()
    ruta=a.destino/a.codigo
    ruta.mkdir(parents=True,exist_ok=True)
    E=t.cargar(a.codigo)
    r=panoramas(E,ruta,a.numero,a.muestras,a.hilos,a.ancho,a.solo)
    ficha=ruta/'ficha.json'
    if a.solo:
        assert set(a.solo)=={q['id'] for q in r},'Faltan salas solicitadas'
        previo=ruta/'reflejos.json'
        old=json.loads(ficha.read_text()).get('reflejos',[]) if ficha.exists() else json.loads(previo.read_text()) if previo.exists() else []
        r=[q for q in old if q['id'] not in a.solo]+r
    if ficha.exists():
        d=json.loads(ficha.read_text())
        d['reflejos']=r
        escribir(ficha,serial(d,2)+b'\n')
        indice(a.destino)
    else:
        escribir(ruta/'reflejos.json',serial(r,2)+b'\n')
