import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {normalise} from '../../dist/estaciones/layout.js';
import {surfacePlan,excavation,contour,streetLevel,trench} from '../../dist/estaciones/subsuelo.js';
import {securityPlan} from '../../dist/estaciones/seguridad.js';
import {directions} from '../../dist/estaciones/directions.js';
import {preview,empty,fitGate,bill,clean} from '../../dist/estaciones/reformas.js';

const read=id=>JSON.parse(readFileSync(new URL('../../dist/estaciones/planos/'+id+'.json',import.meta.url)));
let below=0,allUnder=0,routes=0,passing=0;
for(const {id} of read('index')){
  const l=normalise(read(id)),surface=surfacePlan(l),ground=streetLevel(l);
  if(l.bottom<0){
    below++;
    assert.ok(ground>l.bottom+1,id);
    if(!l.byId.has('P0')){
      assert.ok(surface.portals.length,id);
      for(const h of [...l.halls,...l.roofs]){
        assert.ok(h.y+h.h<=surface.street-.1,id+' invade la calle desde '+h.level);
      }
      allUnder++;
    }
    for(const level of l.levels.filter(l=>l.y<ground)){
      const rects=excavation(level),{edges,floor}=contour(rects);
      assert.ok(edges.length>=4&&floor.every(a=>a.every(Number.isFinite)&&a[1]>a[0]&&a[3]>a[2]),id);
      for(const h of [...level.halls,...level.platforms])
        assert.ok(floor.some(([a,b,c,d])=>a<=h.x&&h.x<=b&&c<=h.z&&h.z<=d),id);
      if(!trench(level))assert.ok(surface.cuts.every(a=>Math.abs(a[4]-level.y+1.025)>.01));
    }
  }
  const plan=securityPlan(l);
  if(!plan.levels.some(q=>q.gates.length))continue;
  for(const t of l.tracks.filter(t=>t.type==='av')){
    const d=directions(l,t);
    if(!d){passing++;continue}
    assert.ok(d.trace,id+' · vía '+t.n);
    assert.ok(d.steps.some(e=>e.link?.feature.kind==='check'),id+' · falta control');
    for(const step of d.steps){
      const road=plan.level(step.level);
      for(let j=1;j<step.points.length;j++)assert.ok(road.canMove(step.points[j-1],step.points[j],0),id);
    }
    routes++;
  }
}
const test=normalise({id:'ensayo',levels:[{id:'P0',y:0}],halls:[{x:0,z:0,w:60,d:40,level:'P0'}]});
const z={x:0,z:4,w:28,d:12,level:'P0',kind:'secure',id:'verde',angle:0};
let draft={items:[z],removed:[]};
const bare=preview(test,draft).level('P0');
assert.ok(bare.secure(0,0)&&!bare.secure(0,-5));
assert.ok(!bare.canMove({x:0,z:-5},{x:0,z:1}));
const check=fitGate({...z,kind:'check',id:'rx',w:3.2,d:5,x:-5,z:-2.8},bare.borders);
const exit=fitGate({...z,kind:'exit',id:'out',w:3.2,d:1.05,x:5,z:-1.8},bare.borders);
draft=clean(test,{items:[z,check,exit,{...z,id:'bank',kind:'seat',x:0,z:4},{...z,id:'bad',kind:'__proto__'}],removed:[]});
assert.equal(draft.items.length,4);
const p=preview(test,draft).level('P0');
assert.ok(p.checks[0].active&&p.exits[0].active,JSON.stringify(p.warnings));
assert.ok(p.blocked(0,4,.1));
assert.equal(bill(draft,draft),0);
assert.ok(bill(empty(),draft)>158000);
assert.deepEqual(clean(test,JSON.parse(JSON.stringify(draft))),draft);
assert.ok(routes>=134&&below>=95);
console.log({below,allUnder,routes,passing});
const {builtPieces,fitDoor,securityEdits}=await import('../../dist/estaciones/reformas.js');
const wall={...z,x:0,z:-5,w:12,d:.18,kind:'wall',id:'w'};
const door=fitDoor({...wall,x:2,z:-5.5,w:2,kind:'door',id:'d'},[wall]);
const solids=securityEdits({items:[wall,door]}).solids;
assert.deepEqual(solids.map(r=>r.w),[7,3]);
assert.equal(door.z,-5);
assert.ok(!preview(test,{items:[wall,door]}).level('P0').blocked(2,-5,.1));
assert.ok(preview(test,{items:[wall]}).level('P0').blocked(2,-5,.1));
assert.equal(builtPieces([wall])[0].w,12);
const blockedGate={...z,kind:'exit',id:'out',w:3.2,d:1.05,x:0,z:-2};
const tile={...wall,x:0,z:-2,w:.5,d:.5,kind:'clock',id:'clk'};
const busy=preview(test,{items:[z,tile]}).level('P0');
const safe=fitGate(blockedGate,busy.borders,busy.canPlace);
assert.ok(busy.canPlace(safe)&&safe.x!==blockedGate.x);

// El ancho de vía queda libre aunque las cuatro esquinas estén en andenes.
import {placementProblem} from '../../dist/estaciones/reformas.js';
const losa={x:0,z:0,w:8,d:50};
const muelle={halls:[],platforms:[{...losa,x:-6},{...losa,x:6}],features:[]};
const banco={x:5,z:0,w:2.2,d:.7,kind:'seat',angle:37};
assert.equal(placementProblem(muelle,banco),'');
assert.ok(placementProblem(muelle,{...banco,x:0}));
const tramo={x:0,z:0,w:16,d:.18,kind:'wall',angle:24};
assert.ok(placementProblem(muelle,tramo));
assert.equal(placementProblem(muelle,{...tramo,kind:'secure'}),'');
muelle.halls.push({...losa,w:4,d:10});
assert.equal(placementProblem(muelle,tramo),'');
muelle.features.push({...losa,w:1,d:2,kind:'stairs'});
assert.match(placementProblem(muelle,tramo),/acceso/);
assert.equal(placementProblem(muelle,{...tramo,z:8,x:-6,w:3,angle:90}),'');

// Mobiliario real de serie y piezas de la reforma. La posición del modelo
// no cambia de identificador al cambiar el nivel de detalle.
const {stockFixture,stockItems,applyStock}=await import('../../dist/estaciones/mobiliario.js');
const floor={id:'P0',y:0,...muelle};
const tienda={levels:[floor],byId:new Map([['P0',floor]]),bounds:{x:0,z:0,w:40,d:40}};
const original=stockFixture(tienda,'expendedora-tenfe',{x:5,z:0,y:.006});
const papelera=stockFixture(tienda,'papelera',{x:5,z:3,y:0});
assert.equal(original,stockFixture(tienda,'expendedora-tenfe',{x:5,z:0,y:0}));
assert.equal(stockItems(tienda,floor,empty()).length,2);
assert.equal(stockFixture(tienda,'ascensor',{x:1,z:0,y:0}),null);
const cerca={...banco,level:'P0',id:'s1'};
assert.match(placementProblem(floor,cerca,[original]),/pieza/);
assert.equal(placementProblem(floor,cerca,[original],original.id),'');
assert.equal(placementProblem(floor,{...cerca,kind:'tile'},[original]),'');
const valla={...tramo,kind:'rope',level:'P0',id:'fila1',x:5,z:4,w:3};
const edits=clean(tienda,{removed:[original.id,papelera.id],items:[valla]});
applyStock(tienda,edits);
assert.ok(original.retired&&papelera.retired);
assert.equal(stockItems(tienda,floor,edits).length,0);
assert.equal(bill(empty(),edits),1184+20+3*92);
applyStock(tienda,empty());
assert.ok(!original.retired&&!papelera.retired);

// Salas llenas de un toque y suelos pintados.
{
  const {Salas,Mancha,PASO}=await import('../../dist/estaciones/salas.js');
  const {celdasDe,tramosDe,cost,PINTAR,RESTAURAR}=await import('../../dist/estaciones/reformas.js');
  const caja=(x0,z0,x1,z1)=>[x0,z0,x1,z0,x1,z0,x1,z1,x1,z1,x0,z1,x0,z1,x0,z0];
  // Vestíbulo de 20 × 10 partido por un tabique con una puerta de dos metros.
  const s=new Salas({losas:[{x:0,z:0,w:20,d:10,clase:1}],barreras:[caja(-9.9,-4.9,9.9,4.9),[2,-4.9,2,-1],[2,1,2,4.9]]});
  const a=s.sala(-5,0),b=s.sala(6,0);assert(a&&b&&a!==b,'la puerta cierra la sala');
  const m=s.mancha(a);assert(m.area>105&&m.area<125);assert.equal(m.abierto.length,0);
  const q=new Mancha(m);assert(q.dentro(-5,0)&&!q.dentro(6,0));assert.equal(q.cortes({x:-5,z:0},{x:6,z:0}).length,1);
  // Dos losas contiguas de distinta clase: el borde queda abierto y se cierra con vidrio.
  const t=new Salas({losas:[{x:0,z:0,w:8,d:8,clase:1},{x:8,z:0,w:8,d:8,clase:2}]}),n=t.mancha(t.sala(0,0));assert(n.abierto.length>=4);
  const suelos=[{level:'P0',suelo:'s-roble',ret:[0,0,.5,.5,0],t:[0,0,4,0,1,4]}];
  assert.deepEqual(tramosDe(celdasDe(suelos)),suelos);
  const vacio={items:[],removed:[]},con={...vacio,suelos};
  assert.equal(bill(vacio,con),Math.round(2*PINTAR));assert.equal(bill(con,vacio),Math.round(2*RESTAURAR));assert.equal(bill(con,con),0);
  assert.equal(cost({kind:'secure',celdas:[0,0,4,4],w:9,d:9}),6);
  assert.equal(PASO,.25);
}
