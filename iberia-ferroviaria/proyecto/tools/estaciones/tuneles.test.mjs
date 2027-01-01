import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {normalise} from '../../dist/estaciones/layout.js';
import {slabVoids,buriedHallHeight} from '../../dist/estaciones/structure.js';
import {perforate,streetLevel,trench,undergroundPlan} from '../../dist/estaciones/subsuelo.js';

const read=id=>JSON.parse(readFileSync(new URL('../../dist/estaciones/planos/'+id+'.json',import.meta.url)));
let halls=0,boxes=0,tracks=0,ends=0,openings=0,slabs=0;
const contains=(tiles,x,z)=>tiles.some(([a,b,n,f])=>x>=a&&x<=b&&z>=n&&z<=f);
const area=tiles=>tiles.reduce((v,[a,b,n,f])=>v+(b-a)*(f-n),0);
const overlap=([a,b,n,f],[u,v,k,l])=>a<v&&b>u&&n<l&&f>k;
const check=(gaps,tiles)=>{
  for(const g of gaps)for(const tile of tiles)assert.ok(!overlap(g,tile),'Hueco invadido');
};
assert.equal(area(perforate([[0,10,0,10]],[[1,6,0,6],[3,7,5,12]])),53);
for(const {id} of read('index')){
  const layout=normalise(read(id)),street=streetLevel(layout);
  for(const level of layout.levels){
    const plan=undergroundPlan(layout,level);
    if((!level.tracks.length&&!level.halls.length)||level.y>=street-.3||trench(level)){
      assert.equal(plan,null);
      continue;
    }
    const label=id+' · '+level.id;
    assert.ok(plan,label);
    assert.ok(plan.top<street&&plan.bottom<level.y-1,label);
    for(const hall of level.halls){
      const h=buriedHallHeight(layout,hall);
      assert.ok(h>=2.45&&hall.y+h<=plan.top,label+' · altura de vestíbulo '+h);
      const gaps=slabVoids(layout,hall,hall.y+h-.32);
      check(gaps,perforate([[-hall.w/2,hall.w/2,-hall.d/2,hall.d/2]],gaps));
      halls++;
    }
    check(plan.gaps,plan.ceiling);
    if(!level.tracks.length)continue;
    assert.ok(plan.top-level.y>4.7,label);
    assert.equal(plan.tubes.length,level.tracks.reduce((c,t)=>c+(t.through?2:1),0),label);
    boxes++;tracks+=level.tracks.length;ends+=plan.tubes.length;openings+=plan.gaps.length;
    for(const roof of level.roofs){
      const holes=slabVoids(layout,roof);
      if(!holes.length)continue;
      slabs++;
      const tiles=perforate([[-roof.w/2,roof.w/2,-roof.d/2,roof.d/2]],holes);
      check(holes,tiles);
      assert.ok(area(tiles)<roof.w*roof.d,label);
    }
    for(const track of level.tracks){
      for(const x of [track.x-1.6,track.x,track.x+1.6]){
        for(let z=track.z0;z<=track.z1;z+=2){
          assert.ok(contains(plan.floor,x,z),label+' · sin fondo');
          assert.ok(contains(plan.ceiling,x,z)||contains(plan.gaps,x,z),label+' · cielo abierto');
          for(const direction of [-1,1])assert.ok(plan.edges.some(([a,n,b,f])=>
            a===b&&z>=n&&z<=f&&(a-x)*direction>0),label+' · sin hastial');
        }
      }
    }
  }
}
assert.ok(boxes>=41&&tracks>=127&&slabs>=15);
console.log({halls,boxes,tracks,ends,openings,slabs});
