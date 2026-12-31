import test from 'node:test';
import assert from 'node:assert/strict';
import {nativeRequests,nativeProfile} from '../../../dist/red/lidar.js';
import {solution,alternatives,standard,design,minRadius} from '../../../dist/red/alineacion.js';
import {exposure} from '../../../dist/red/riesgos.js';
import {distance,sampleEvery} from '../../../dist/red/geo.js';
const flat={resolution:20,contains:()=>true,at:()=>610,flags:()=>0};
const dense={...flat,flags:()=>2};
const span=[[-3.6896,40.4054],[-3.6823,40.4721]];
const rail={speed:250,gauge:'std',power:'25kv',axes:[[-.66,.75],[-.12,-.99]]};

test('Recortes de 2 m en península, Baleares y Canarias con orla, límite y proporción',async()=>{
  for(const path of [span,[[-16.34,28.28],[-16.32,28.35],[-16.31,28.39]],[[2.6,39.58],[3.07,39.63]],[[0,38],[.9,38]],[[0,38],[0,38.44]]]){
    const {jobs,samples,km}=nativeRequests(path);
    let count=0,last=-1,previous;
    assert.ok(samples>=km*500);
    for(const {start,end,req} of jobs){
      assert.ok(req.w<=1024&&req.h<=1024&&req.w>=6&&req.h>=6);
      if(previous)assert.equal(start,previous.end);
      assert.equal(req.step,2);
      assert.equal(+new URL(req.url).searchParams.get('width'),req.w);
      previous={end};
    }
    const value=(x,y)=>1200+12*x-13*y;
    const profile=await nativeProfile(path,(done,total)=>{
      assert.equal(done,++count);assert.equal(total,jobs.length);
    },new AbortController().signal,async({bounds:b})=>({at(x,y){
      if(x<b[0]||y<b[1]||x>b[2]||y>b[3])return NaN;
      return value(x,y);
    }}));
    assert.equal(profile.count,samples+1);assert.equal(profile.coverage,100);
    assert.ok(Math.abs(profile.at(0)-value(...path[0]))<.001);
    assert.ok(Math.abs(profile.at(1)-value(...path.at(-1)))<.001);
  }
});
test('Un corte de cobertura se marca y el perfil no inventa la altitud',async()=>{
  let n=0;
  const r=await nativeProfile(span,null,new AbortController().signal,async()=>{
    if(n++===1)throw Error('Sin servicio');
    return {at:()=>718};
  });
  assert.equal(r.errors,1);assert.ok(r.coverage>60&&r.coverage<90);assert.equal(r.at(.1),718);
  assert.ok(Number.isNaN(r.at(.41)));
  const ctrl=new AbortController();ctrl.abort();
  await assert.rejects(nativeProfile(span,null,ctrl.signal,async()=>{}),{name:'AbortError'});
});
test('Cuatro alternativas diferenciadas a cada velocidad aunque el terreno sea llano',()=>{
  for(const speed of [60,90,160,250,300,350]){
    const variants=alternatives(flat,span,{...rail,speed});
    const paths=[];
    for(const r of variants){
      assert.ok(r.valid,speed+' km/h '+r.purpose+' '+r.errors);
      assert.deepEqual(r.pts[0],span[0]);assert.deepEqual(r.pts.at(-1),span[1]);
      assert.ok(r.pts.length>2);
      const points=sampleEvery(r.pts,1,16,16).pts;
      for(const path of paths){
        const d=Math.max(...points.map((q,i)=>distance(q,path[i])));
        assert.ok(d>.012,speed+' km/h '+r.purpose+' separación '+d);
      }
      paths.push(points);
      assert.ok(r.minRadius>=r.radius*.98);
    }
  }
});
test('Un casco urbano continuo requiere accesos y protección de edificios',()=>{
  const {path}=solution(flat,span,rail,null,'balanced');
  const normal=design(flat,path,standard(rail));
  const urban=design(dense,path,standard(rail));
  assert.ok(urban.urbanBore>3.5);
  assert.ok(urban.cost>normal.cost*2);
  assert.ok(urban.urban>0);
  assert.ok(urban.maxGrade<=urban.grade+.01);
  assert.ok(urban.profile[0][2]===610&&urban.profile.at(-1)[2]===610);
  const a=exposure(urban),b=exposure({...urban,survey:{level:'native',coverage:100}});
  assert.ok(b.probability<a.probability);
  assert.equal(a.base,b.base);
});
test('Una línea lenta rodea la sierra y una rápida la atraviesa',()=>{
  // Cordal de 900 m con un collado bajo a 17 km del eje recto.
  const pass=[-3.49,40.55],sierra={resolution:110,contains:()=>true,flags:()=>0,
    at:(x,y)=>{
      const north=(y-40.55)*111.2,east=(x-pass[0])*84.5;
      return 600+900*Math.exp(-((north/2)**2))*(1-Math.exp(-((east/3.2)**2)));
    }};
  const ends=[[-3.69,40.3],[-3.69,40.8]];
  const at=speed=>solution(sierra,ends,{speed,gauge:'std',power:'25kv',tracks:2},null,'balanced').route;
  const slow=at(80),fast=at(330);
  assert.ok(slow.valid&&fast.valid);
  assert.ok(slow.minRadius>=slow.radius*.98&&fast.minRadius>=fast.radius*.98);
  assert.ok(slow.tunnels<fast.tunnels*.6&&slow.km>fast.km+2,'lenta '+slow.km+' km y '+slow.tunnels+' de túnel, rápida '+fast.km+' y '+fast.tunnels);
});
