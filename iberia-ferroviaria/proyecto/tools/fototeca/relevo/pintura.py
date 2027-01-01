from pathlib import Path
import os,sys
R=Path(os.environ['R'])
d=R/'dist/red'
def cambia(p,str1,str2):
 f=Path(p)
 t=f.read_text()
 if str2 in t:return
 assert t.count(str1)==1,str1
 t=t.replace(str1,str2)
 f.write_text(t)
if '--diario' in sys.argv:
 cambia(d/'diario.js','Un tren de alta velocidad con la nueva librea de ten fe. Recreación de la edición de 2027.','Serie 103 en Sevilla Santa Justa con los colores de ten fe de 2027. Recreación en 3D.')
 cambia(d/'prensa.js','alt="Tren de ten fe" class="`{cls}"'.replace('`{','$'+'{'),'''alt="${a.brand?'Serie 103 azul en el andén de Sevilla Santa Justa':'Tren de ten fe'}" class="${cls}"''')
if '--fichas' in sys.argv:
 cambia(d/'material.js',"s106f:'106',s106v:'106'","s106f:'106',s106v:'106v'")
 cambia(d/'segunda.js','import {MODELS,STOCK}', 'import {MODELS,STOCK,productName}')
 cambia(d/'segunda.js',"titulo:'Alvia a medida'", "titulo:productName(STOCK.s120,s.date)+' a medida'")
 cambia(d/'cabina.js','Las fotografías de trenes y retos y los retratos del reparto se han recreado con generación de imágenes.', 'Las fichas del taller y de Trenes Pop se han renderizado con los modelos y las pinturas del juego en Blender Cycles. Los retratos y las ilustraciones de los retos se han creado con generación de imágenes.')
 cambia(R.parent/'README.md','En **Comparar libreas de 2026 y 2027** puedes abrir el modelo en cualquiera de las dos fechas.', '''En **Trenes → Taller 3D**, cambia de modelo con las flechas o el selector. Elige **En paralelo** para ver las dos épocas o **Superponer** para deslizar la frontera entre 2026 y 2027. Con el cursor en el separador puedes moverlo con las flechas del teclado. **Visita 3D** abre el modelo con esa pintura. Al volver, el separador se queda donde lo dejaste.

La [fototeca](docs/FOTOTECA.md) incluye 29 parejas del parque y dos de las ofertas de Trenes Pop. Para cada pareja se han usado la misma cámara y el mismo taller. En la edición del 1 de enero de 2027 de *El Raíl*, el 103 aparece en Sevilla Santa Justa.''')
