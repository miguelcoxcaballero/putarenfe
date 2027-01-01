"""Verifica identidad, texto reconocido, prosodia, nivel y duración de cada toma."""
from catalogo import palabras, leer, tomas, sha
from pathlib import Path
import numpy as np
import csv, sys, re, argparse, unicodedata
import soundfile as sf
from scipy.signal import resample_poly
import parselmouth as pm
from difflib import SequenceMatcher


def chars(s):
    return re.sub('[^a-z]','',unicodedata.normalize('NFD',s.lower()))


def stats(path):
    y,sr=sf.read(path)
    assert np.isfinite(y).all() and y.ndim==1
    pitch=pm.Sound(y,sampling_frequency=sr).to_pitch(pitch_floor=70,pitch_ceiling=475).selected_array['frequency']
    voiced=pitch[pitch>0]
    assert len(voiced)>3
    return np.median(voiced),20*np.log10(np.max(np.abs(resample_poly(y,3,1)))),20*np.log10(np.std(y)),len(y)/sr


fields=['n','id','actor','s','pasos','pausas','variacion_st','mediana_st','pico_db','cambio_db','antes','despues','revisar']


def measure(r,original,edit,m,path):
    k=r['id']
    assert m['source']==original['source']==r['source']
    assert r['person']==m['person'] and m['source']!=m['sha256']
    assert m['sha256']==sha(path)==edit['source']
    assert m['phrasings'][-1][1]+1==len(original['words'])==len(edit['words'])
    assert m['phrasings'][0][0]==0
    assert all(g[1]+1==h[0] for g,h in zip(m['phrasings'],m['phrasings'][1:]))
    pitch0,_,rms0,dur0=stats(r['file'])
    pitch,peak,rms,dur=stats(path)
    assert abs(m['duration']-dur)<.002
    expected=chars(''.join(w[0] for w in original['words']))
    def score(t):
        return SequenceMatcher(None,expected,chars(t['hyp']),autojunk=False).ratio()
    before,after=score(original),score(edit)
    st=12*np.log2(pitch/pitch0)
    review=[]
    if abs(st)>1.3:review.append('registro')
    if peak>-.16:review.append('pico')
    if abs(rms-rms0)>2.35:review.append('nivel')
    # Para medir el cambio de ritmo se excluyen los silencios retirados
    # antes de la primera palabra y después de la última.
    raw=m.get('uncut',dur)
    if 'trim' in m:
        start,end=m['trim']
        assert min(start,end)>=0 and abs(raw-start-end-dur)<.002
        if start and edit['words'][0][2][0]<.10:review.append('inicio')
        if end and dur-edit['words'][-1][2][-1]<.14:review.append('cierre')
    if not .83<=raw/dur0<=1.19:review.append('tiempo')
    if after<before-.065:review.append('dicción')
    if m['movement']<.10:review.append('curva')
    return dict(zip(fields,[r['n'],k,r['person'],round(dur,2),len(m['phrasings']),len(m['pauses']),m['movement'],
                                             round(st,2),round(peak,2),round(rms-rms0,2),round(before,3),round(after,3),','.join(review)]))


def verify(args):
    final=args.salida
    data={a['id']:a for a in leer(final/'manifest.json')['takes']}
    rows=list(tomas(True))
    if not args.parcial:
        assert len(rows)==len(data)==545
        assert set(p.name for p in final.glob('*.mp3'))=={v['file'] for v in data.values()}
    table=csv.DictWriter(sys.stdout,fieldnames=fields,delimiter='\t')
    table.writeheader()
    for r in rows:
        k=r['id']
        a=args.original/(k+'.json')
        b=args.editadas/(k+'.json')
        if args.parcial and (k not in data or not b.exists()):continue
        original=leer(a);edit=leer(b);m=data[k];path=final/m['file']
        table.writerow(measure(r,original,edit,m,path))
        sys.stdout.flush()


if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    for key in ('original','editadas','salida'):p.add_argument(key,type=Path)
    p.add_argument('--parcial',action='store_true')
    verify(p.parse_args())
