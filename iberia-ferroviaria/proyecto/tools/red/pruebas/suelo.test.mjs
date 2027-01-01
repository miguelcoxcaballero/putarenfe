import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {landAssessment,landChoice,landPrice,installLand} from '../../../dist/red/suelo.js';

const norm={tracks:2,speed:300,landMode:'auto'};
test('Los derechos y las obras varían al pasar de superficie a túnel',()=>{
  function cross(kind,depth=0,price=1180){
    const fill=v=>Array(81).fill(v);
    return landAssessment({step:.05,price:fill(price),kind:fill(kind),z:fill(650),rail:fill(650-depth),norm});
  }
  const open=cross(0),bore=cross(1,20),cover=cross(1,8),deck=cross(2,-11),rural=cross(0,0,0);
  assert.equal(open.surface,4);assert.equal(open.area,88000);
  assert.equal(bore.portals,2);assert.equal(bore.deepBore,4);assert.equal(cover.openCut,4);
  assert.ok(bore.tempArea<cover.tempArea&&bore.protection<cover.protection);
  assert.ok(bore.area<deck.area&&deck.area<open.area);
  assert.ok(open.acquisition>bore.acquisition&&open.risk>bore.risk&&open.months>bore.months);
  assert.ok(open.premium>0&&open.mutual>0&&open.mutual<1);
  assert.equal(rural.risk+rural.acquisition+rural.protection+rural.area,0);
  assert.equal(landChoice(104,norm).bore,false);assert.equal(landChoice(1450,norm).bore,true);
  assert.equal(landChoice(68,{...norm,landMode:'tunnel'}).bore,true);
  assert.equal(landChoice(1800,{...norm,landMode:'acquire'}).bore,false);
  assert.ok(landChoice(325,{...norm,landMode:'avoid'}).penalty>landChoice(325,norm).penalty);
});
test('Capa urbana por sector, ambas mitades de celda y respaldo',()=>{
  const bytes=gunzipSync(readFileSync(new URL('../../../dist/red/atlas/suelo.bin',import.meta.url)));
  assert.equal(installLand(bytes),21);
  const city=(x,y)=>Math.max(...[-1,0,1].flatMap(a=>[-1,0,1].map(b=>landPrice(x+a*.0005,y+b*.0005))));
  for(const [x,y] of [[-3.7038,40.4168],[2.1701,41.387],[-5.992,37.39],[-8.724,42.233],
    [-.376,39.47],[2.65,39.571],[-15.431,28.124],[-5.316,35.889],[-2.94,35.292],[-1.645,42.816]])
    assert.ok(city(x,y)>0,x+','+y);
  assert.ok(city(-3.704,40.417)>city(-3.69,39.5));
  assert.equal(landPrice(-4,36.3),0);
  assert.equal(landPrice(33,50,2),220);assert.equal(landPrice(33,50,3),0);
  assert.throws(()=>installLand(bytes.subarray(0,bytes.length-1)));
  assert.ok(city(-3.704,40.417)>0);
});
