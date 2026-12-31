#!/usr/bin/env python3
"""Build standalone JSON for each station plus a small city index."""
import argparse
import json
from pathlib import Path
from catalog import STATIONS,OUT
from geometry import read_clip, OUT_FIELDS
from landmarks import LANDMARKS
from guides import PLANS
from references import include_guides
from traceability import trace
from interiors import apply_interiors

MODELS={**PLANS,**LANDMARKS}

def write(path,data):
    path.parent.mkdir(exist_ok=True,parents=True)
    raw=json.dumps(data,ensure_ascii=False,allow_nan=False,separators=(',',':'))+'\n'
    tmp=path.with_suffix('.tmp')
    tmp.write_text(raw,encoding='utf-8')
    tmp.replace(path)
    return len(raw.encode())

def index(out):
    rows=[]
    for code in STATIONS:
        path=out/(code+'.json')
        if path.exists():
            data=json.loads(path.read_text())
            rows.append({k:data[k] for k in OUT_FIELDS})
    write(out/'index.json',rows)
    print(len(rows),'estaciones en',len({r['city'] for r in rows}),'ciudades',flush=True)

def build(work,out,codes):
    for code in codes:
        clip=read_clip(work,code)
        plan=MODELS[code](code,clip)
        apply_interiors(plan)
        include_guides(plan)
        trace(plan)
        data=plan.export()
        size=write(out/(code+'.json'),data)
        print(code,data['name'],len(data['tracks']),'vías,',len(data['platforms']),'andenes,',size,'bytes',flush=True)
    index(out)

if __name__=='__main__':
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('stations',nargs='*')
    ap.add_argument('--work',type=Path,default=Path.cwd())
    ap.add_argument('--out',type=Path,default=OUT)
    args=ap.parse_args()
    build(args.work,args.out,args.stations or list(MODELS))
