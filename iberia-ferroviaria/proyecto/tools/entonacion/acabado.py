"""Contrasta cada frase con su original antes de pasarla al catálogo definitivo."""
import argparse
from pathlib import Path
import shutil
import time

from alinear import Reconocedor, alinear
from catalogo import escribir, leer, tomas, sha
from dirigir import edit
from verificar import measure


def rank(row):
    # Prima evitar saturación y preservar palabras. Si dos intentos pasan las
    # mismas pruebas se mantiene la versión de menor intervención adicional.
    flags=row['revisar'].split(',') if row['revisar'] else []
    return (int('pico' in flags), len(flags), max(0, row['antes']-row['despues']),
            abs(row['cambio_db'])+abs(row['mediana_st']))


def main(args):
    recognizer=None
    work=args.trabajo
    original=work/'alineadas'
    out=work/'master'
    check=work/'control'
    variation=work/'ajustes'
    src=work/'final'
    for d in (out,check,variation):
        d.mkdir(exist_ok=True)
    manifest=out/'manifest.json'
    ready={m['id']:m for m in leer(manifest)['takes']} if manifest.exists() else {}
    selected=[]
    for r in tomas(True):
        key=r['id']
        name=key+'.json'
        if key in ready and (check/name).exists():
            m=ready[key]
            if m['source']==r['source'] and (out/m['file']).exists() and sha(out/m['file'])==m['sha256']:
                selected.append(m)
                continue
        before=work/'verificadas'/name
        while args.seguir and not before.exists():
            time.sleep(20)
        if not before.exists():
            raise ValueError(f'Falta la transcripción de contraste de {key}')
        al=leer(original/name)
        line=next(m for m in leer(src/'manifest.json')['takes'] if m['id']==key)
        asr=leer(before)
        path=src/line['file']
        result=measure(r,al,asr,line,path)
        flags=result['revisar']
        if flags:
            # Una caída de inteligibilidad invita a espaciar menos y reducir
            # modulación. Un problema de dinámica conserva la dirección.
            delicate=any(w in flags for w in ('dicción','registro','tiempo'))
            presets=[(.78,.68),(.57,.4),(.42,.23)] if delicate else [(1.,1.),(.84,.9)]
            if 'curva' in flags:presets=[(1.34,.9),(1.6,.83)]
            for gain,speed in presets:
                new=edit(r,original,variation,intensity=gain,master=True,rhythm_scale=speed)
                candidate=variation/new['file']
                if not recognizer:
                    recognizer=Reconocedor(args.modelo,1)
                logp=recognizer.inferir(candidate)
                trial=alinear({**r,'source':new['sha256']},recognizer,logp)
                tested=measure(r,al,trial,new,candidate)
                if rank(tested)<rank(result):
                    line,path,asr,result=new,candidate,trial,tested
                if not result['revisar']:break
        assert line['source']==r['source'] and sha(path)==line['sha256']
        shutil.copyfile(path,out/line['file'])
        escribir(check/name,asr)
        selected.append(line)
        escribir(manifest,{'version':1,'takes':selected})
        print(r['n'],key,flags or 'ok','→',result['revisar'] or 'ok',
              result['antes'],result['despues'],result['cambio_db'],flush=True)
    assert len(selected)==545


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('trabajo',type=Path)
    parser.add_argument('--modelo',required=True,type=Path)
    parser.add_argument('--seguir',action='store_true')
    main(parser.parse_args())
