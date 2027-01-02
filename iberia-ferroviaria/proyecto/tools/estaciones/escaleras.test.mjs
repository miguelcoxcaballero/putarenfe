// Escaleras, mecánicas y ascensores: ninguno pisa a otro ni vuela sobre la vía desde su andén.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const D=new URL('../../dist/estaciones/planos/',import.meta.url);
const PROPIOS=new Set('03216 04040 13200 17000 51003 54413 60000 65000 71801 79400 92102 18000'.split(' ')),recto=f=>Math.round(f.angle||0)%180===0;
test('las escaleras ni se pisan ni se salen del andén',()=>{
  const mal=[];
  for(const f of fs.readdirSync(D)){
    const p=JSON.parse(fs.readFileSync(new URL(f,D))),id=f.slice(0,-5);
    if(!p.features||PROPIOS.has(id))continue;
    const S=p.features.filter(q=>['stairs','escalator','lift'].includes(q.kind)&&recto(q));
    S.forEach((a,i)=>{
      for(const b of S.slice(i+1))if([a.level,a.to].sort().join()===[b.level,b.to].sort().join()&&Math.abs(a.x-b.x)<(a.w+b.w)/2-.25&&Math.abs(a.z-b.z)<(a.d+b.d)/2-.25)mal.push(`${id}: ${a.name} sobre ${b.name} en ${a.x}, ${a.z}`);
      for(const P of p.platforms)if((P.level===a.level||P.level===a.to)&&Math.abs(a.x-P.x)<P.w/2&&Math.abs(a.z-P.z)<P.d/2)for(const s of [-1,1]){
        const fuera=s*(a.x-P.x)+a.w/2-P.w/2;
        if(fuera>.05&&p.tracks.some(t=>t.level===P.level&&s*(t.x-P.x)-P.w/2>0&&s*(t.x-P.x)-P.w/2<2.2&&t.z0<a.z&&t.z1>a.z))mal.push(`${id}: ${a.name} vuela ${fuera.toFixed(2)} m sobre la vía en ${a.x}, ${a.z}`);
      }
    });
  }
  assert.deepEqual(mal,[]);
});
