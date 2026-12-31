"""Publica los másteres comprobados y su índice. No copia WAV ni librerías de instrumentos."""
from argparse import ArgumentParser
import hashlib, json
from pathlib import Path
import shutil
from verificar_album import TODAS, NUEVAS, comprobar, audio
from render import AQUI, MP3


def publicar(origen):
    proyecto=Path(AQUI).parents[1]
    destino=proyecto/'dist/assets/musica'
    destino.mkdir(parents=True,exist_ok=True)
    total=sum(comprobar(i) for i in TODAS)
    tiempo=sum(audio(i,origen) for i in TODAS)
    temas=[]
    for i in TODAS:
        m=json.loads((Path(AQUI)/'salida'/(i+'.json')).read_text())
        archivo=origen/(i+'.mp3')
        huella=hashlib.sha256(archivo.read_bytes()).hexdigest()[:12]
        if archivo.resolve()!=(destino/archivo.name).resolve():
            shutil.copyfile(archivo,destino/archivo.name)
        temas.append(dict(id=i,title=m['titulo'],family=m['familia'],mood=m['animo'],
                          bpm=m['bpm'],meter=m['compas'],duration=m['duracion'],description=m['descripcion'],
                          sections=[[t['inicio'],t['nombre']] for t in m['secciones']],
                          premiere=i in NUEVAS,version=huella))
    indice=proyecto/'dist/red/repertorio.js'
    indice.write_text('// Generado por tools/orquesta/publicar.py a partir de las partituras y los másteres.\n'
                      +'export const SONGS=[\n'+',\n'.join('  '+json.dumps(x,ensure_ascii=False,separators=(',',':')) for x in temas)+'\n];\n')
    print(f'{len(temas)} grabaciones, {tiempo:.1f} segundos, {total} notas originales, {indice}')


if __name__=='__main__':
    args=ArgumentParser()
    args.add_argument('--origen',type=Path,default=Path(MP3))
    publicar(args.parse_args().origen)
