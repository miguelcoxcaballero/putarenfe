"""Prueba de los arreglos, alturas, posiciones y duraciones exactas, y de la entrega estéreo."""
import argparse, json, os, sys
from pathlib import Path
import numpy as np
import soundfile as sf
from render import cargar, AQUI
from partitura import melodias

NUEVAS=['puerto','bergara','cristal','regional','relevo','ronda','patios']
TODAS=list(melodias())+NUEVAS


def comprobar(pid):
    p=cargar(pid)
    assert not p.avisos,(pid,p.avisos)
    assert 105<=p.largo<=265 and len(p.eventos)>380,(pid,p.largo,len(p.eventos))
    assert len({e['inst'] for e in p.eventos})>=10
    for e in p.eventos:
        assert e['durp']>0 and e['pulso']>=0 and e['pulso']+e['durp']<=p.cursor*p.compas+.001,(pid,e)
    notas=0
    if pid in melodias():
        m=melodias()[pid]
        assert p.bpm==m['bpm'] and p.compas==m['compas']
        assert len(p.secciones)==len(m['forma'])
        for letra in 'AB':
            ini=p.secciones[m['forma'].index(letra)].ini*p.compas
            compas={(round(e['pulso']-ini,5),e['midi'],e['durp']) for e in p.eventos if e.get('mel')}
            for n in m[letra]['notas']:
                assert (round(n['pulso'],5),n['midi'],n['dur']) in compas,(pid,letra,n)
                notas+=1
    else:
        assert p.original is None
        assert len([e for e in p.eventos if e.get('mel')])>=100
    print(f'{pid:14} {p.largo:6.1f} s     {len(p.eventos):5} notas   {notas:3} originales exactas',flush=True)
    return notas


def audio(pid,carpeta):
    f=Path(carpeta)/(pid+'.mp3')
    informe=json.loads((Path(AQUI)/'salida'/(pid+'.json')).read_text())
    assert abs(informe['lufs']+17)<.5 and informe['pico_real']<=-1 and informe['correlacion']>-.1
    assert f.stat().st_size>100_000
    with sf.SoundFile(f) as fd:
        assert fd.channels==2 and fd.samplerate==44100
        assert abs(len(fd)/44100-informe['duracion'])<.25
        pico=max(np.max(np.abs(x)) for x in fd.blocks(blocksize=44100,dtype='float32'))
    assert .05 < pico < 1,(pid,pico)
    return informe['duracion']


if __name__=='__main__':
    arg=argparse.ArgumentParser()
    arg.add_argument('--audio',type=Path)
    arg.add_argument('--solo-originales',action='store_true')
    op=arg.parse_args()
    ids=list(melodias()) if op.solo_originales else TODAS
    total=sum(comprobar(i) for i in ids)
    print(f'{len(ids)} piezas, {total} notas originales preservadas en su octava exacta.')
    if op.audio:
        tiempo=sum(audio(i,op.audio) for i in ids)
        print(f'{len(ids)} grabaciones validadas. Duración total {int(tiempo//60)} min {round(tiempo%60)} s.')
