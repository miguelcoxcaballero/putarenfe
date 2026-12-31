#!/usr/bin/env python3
"""Aplica el enganche de «acabados» a una copia del visor y escribe el parche.

  python3 parchea.py /home/user/qa/visor/acabados

Copia dist/estaciones del árbol de trabajo a CARPETA/sitio, hace las sustituciones de
abajo y deja CARPETA/acabados.patch y la copia versionada junto a este guion. Si el visor
cambia y alguna sustitución ya no encaja, avisa y para: así el parche nunca sale a medias.
"""
import shutil, subprocess, sys
from pathlib import Path
R = Path(__file__).resolve().parents[5]                 # raíz del repositorio
REL = 'iberia-ferroviaria/proyecto/dist/estaciones'
D = Path(sys.argv[1] if len(sys.argv) > 1 else '/home/user/qa/visor/acabados')
CAMBIOS = {
'extensions.js': [
 ("ciudad:false}", "ciudad:false,acabados:true}"),
 ("  ciudad:()=>import('../complementos/ciudad/index.js')", "  ciudad:()=>import('../complementos/ciudad/index.js'),\n  acabados:()=>import('../complementos/acabados/index.js')"),
 ("const [rooms,trains,city]=await Promise.all([add('estaciones'),add('trenes'),add('ciudad')]);",
  "const [rooms,trains,city,finishes]=await Promise.all([add('estaciones'),add('trenes'),add('ciudad'),add('acabados')]);"),
 ("crearCiudad:city?.crearCiudad}", "crearCiudad:city?.crearCiudad,\n    vestir:finishes?.vestir}"),
],
'renderer.js': [
 ("    light.day(settings,preset);\n    model=studio", "    try{look.acabados=extra.vestir?.(look,{compacto:compact,estudio:studio})||null}catch{look.acabados=null}\n    light.day(settings,preset);\n    model=studio"),
 # Rebote del suelo claro: los techos dejan de verse casi negros de día.
 ("hemi.groundColor.copy(blend(0x77727a,0xaaa49d,d));", "hemi.groundColor.copy(blend(0x77727a,look.acabados?0xdcd8d0:0xaaa49d,d));"),
],
'materials.js': [
 ("    let m,flags={};\n", "    const dressed=this.acabados?.material(name);\n    if(dressed){this.materials.set(name,dressed);return dressed}\n    let m,flags={};\n"),
 ("    this.signs.dispose();\n    for(const g of this.geometry", "    this.signs.dispose();this.acabados?.dispose();\n    for(const g of this.geometry"),
],
'geometry.js': [
 ("  put(shape,m,color,mat='paint'){\n", "  put(shape,m,color,mat='paint'){\n    if(this.look.acabados)[mat,color]=this.look.acabados.elige(mat,color,this,shape);\n"),
 ("  panel(points,color,mat='paint',uv=null){\n", "  panel(points,color,mat='paint',uv=null){\n    if(this.look.acabados)[mat,color]=this.look.acabados.elige(mat,color,this);\n"),
 ("      mesh.computeBoundingSphere();\n      this.add(mesh,material);", "      this.look.acabados?.medir(mesh,data);\n      mesh.computeBoundingSphere();\n      this.add(mesh,material);"),
],
'architecture.js': [
 ("function room(base,cover,layout,rect,index,options,extra) {","function room(base,cover,layout,rect,index,options,extra,look) {"),
 ("room(base,cover,layout,r,index,options,extra);","room(base,cover,layout,r,index,options,extra,look);"),
 ("  hallFloor(base,layout,rect,index);\n", "  look.acabados?.sala(rect,layout,base,cover);\n  hallFloor(base,layout,rect,index);\n"),
 ("  for(const r of roofs){\n", "  for(const r of roofs){\n    look.acabados?.sala(r,layout,base,cover);\n"),
 ("  const {halls,roofs}=level;\n", "  const {halls,roofs}=level;\n  look.acabados?.sala({style:layout.style},layout,base,cover,rails,services);\n"),
],
}
sitio = D / 'sitio/dist/estaciones'
shutil.rmtree(sitio, ignore_errors=True); shutil.copytree(R / REL, sitio)
base = D / 'base'; shutil.rmtree(base, ignore_errors=True); shutil.copytree(R / REL, base)
trozos = []
for f, lista in CAMBIOS.items():
    s = (sitio / f).read_text()
    for a, b in lista:
        if s.count(a) != 1: sys.exit(f'{f}: «{a[:70]}» aparece {s.count(a)} veces')
        s = s.replace(a, b)
    (sitio / f).write_text(s)
    p = subprocess.run(['diff', '-u', '--label', f'a/{REL}/{f}', '--label', f'b/{REL}/{f}', str(base / f), str(sitio / f)], capture_output=True, text=True).stdout
    trozos.append(f'diff --git a/{REL}/{f} b/{REL}/{f}\n' + p)
texto = ''.join(trozos)
# Solo en la copia de pruebas: acceso a la cámara para capturar poses propias.
q = sitio / 'index.js'; s = q.read_text(); q.write_text(s.replace('    get model(){return view?.model},', '    get model(){return view?.model},get vista(){return view},', 1))
(D / 'acabados.patch').write_text(texto)
Path(__file__).with_name('acabados.patch').write_text(texto)
r = subprocess.run(['git', 'apply', '--check', str(D / 'acabados.patch')], cwd=R, capture_output=True, text=True)
print('parche', len(texto.splitlines()), 'líneas ·', 'aplica' if r.returncode == 0 else 'NO aplica: ' + r.stderr[:400])
