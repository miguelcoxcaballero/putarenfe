"""Limpia el margen exterior de las respuestas sin comprimir dos veces la voz."""
import argparse
from pathlib import Path
import shutil
from alinear import Reconocedor, alinear
from catalogo import escribir, leer, tomas, sha
from dirigir import edit
from verificar import measure


def main(args):
    recognizer=Reconocedor(args.modelo,1)
    w=args.trabajo
    src=w/'master'
    out=w/'publicacion'
    control=w/'audicion'
    variants=w/'margenes'
    for folder in (out,control,variants):
        folder.mkdir(exist_ok=True)
    by_id={m['id']:m for m in leer(src/'manifest.json')['takes']}
    result=[]
    for row in tomas(True):
        key=row['id']
        name=key+'.json'
        m=by_id[key]
        path=src/m['file']
        tr=leer(w/'control'/name)
        assert tr['source']==sha(path)==m['sha256']
        first=tr['words'][0][2][0]
        last=m['duration']-tr['words'][-1][2][-1]
        # El alineador sitúa fonemas, no el principio del ataque ni el fin de
        # la reverberación. Se mantienen 235 y 305 ms para ambas transiciones.
        a=first-.235 if first>.45 else 0
        b=last-.305 if last>.53 else 0
        if a or b:
            original=leer(w/'alineadas'/name)
            gain,pace=m.get('retake',(1.,1.))
            new=edit(row,w/'alineadas',variants,intensity=gain,rhythm_scale=pace,master='retake' in m,trim=(a,b))
            candidate=variants/new['file']
            trial=alinear({**row,'source':new['sha256']},recognizer,recognizer.inferir(candidate))
            report=measure(row,original,trial,new,candidate)
            print(row['n'],key,round(a,2),round(b,2),report['revisar'] or 'ok',flush=True)
            if not report['revisar']:
                m,tr,path=new,trial,candidate
        shutil.copyfile(path,out/m['file'])
        escribir(control/name,tr)
        result.append(m)
    assert len(result)==545
    escribir(out/'manifest.json',{'version':1,'takes':result})


if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('trabajo',type=Path)
    p.add_argument('--modelo',required=True,type=Path)
    main(p.parse_args())
