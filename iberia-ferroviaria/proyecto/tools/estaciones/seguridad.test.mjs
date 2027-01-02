// node tools/estaciones/seguridad.test.mjs
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {normalise} from '../../dist/estaciones/layout.js';
import {securityPlan,configureSecurity,previewSecurity,gatePoint} from '../../dist/estaciones/seguridad.js';
import {Paths} from '../../dist/estaciones/paths.js';
import {Conducta} from '../../dist/complementos/personas/conducta.js';
import {Vestuario} from '../../dist/complementos/personas/reparto.js';
import {medir} from '../../dist/complementos/personas/animacion.js';
import {recorridoValido} from '../../dist/complementos/personas/guion.js';

const file=path=>readFileSync(new URL('../../dist/'+path,import.meta.url));
const layout=id=>JSON.parse(file('estaciones/planos/'+id+'.json'));
const people=gunzipSync(file('complementos/personas/viajeros.bin'));
const cab=JSON.parse(people.subarray(4,4+people.readUInt32LE(0)));
for(const c of cab.cuerpos)c.kp=medir(c.juntas,c.fin).kp;
const clothes=new Vestuario(cab,'2027-01-01');
let stations=0,gates=0,travellers=0;
for(const item of layout('index')){
  const s=normalise({...item,...layout(item.id)}),plan=securityPlan(s);
  const routes=new Paths(s,{levels:s.levels.map(level=>({level,lighting:{}}))});
  const crowd=new Conducta(s,clothes,true);
  assert.deepEqual(plan.warnings,[],s.id);
  stations++;
  for(const p of crowd.gente){
    assert(recorridoValido(s,plan,p.level,p.g));
    travellers++;
  }
  for(const l of plan.levels){
    const floor=s.byId.get(l.id);
    for(const g of l.gates){
      const a=gatePoint(g,-2.7),b=gatePoint(g,2.7),msg=s.id+' '+g.id;
      assert(g.active&&l.canMove(a,b)&&!l.canMove(b,a),msg);
      const walk=(x,y)=>routes.move(floor,y.x,y.z,{...x,y:floor.y+1.697});
      const end=walk(a,b),reverse=walk(b,a);
      assert(Math.hypot(end.x-b.x,end.z-b.z)<.01,msg);
      assert.equal(l.secure(reverse.x,reverse.z),l.secure(b.x,b.z),msg);
      // Los viajeros saben pasar por aquí, de un lado al otro, y en el control hay sitio para la cola.
      const paso=crowd.rutas.pasos.find(e=>e.f.id===g.id&&e.tipo===(g.kind==='check'?'control':'salida')&&!e.socorro);
      assert(paso&&paso.a.lado!==paso.b.lado,msg+' sin paso para los viajeros');
      if(g.kind==='check')assert(paso.fondo>0&&crowd.gente.some(p=>p.puesto===g.id),msg+' sin cola o sin vigilante');
      gates++;
    }
  }
}

const level='P0',room={level,x:0,z:0,w:40,d:30};
const s=normalise({id:'ensayo',halls:[room]});
const zones=[{...room,z:4,w:20,d:8}];
const wall={...room,w:6,d:.2,kind:'wall'};
const g={...room,x:-5,angle:0};
const base=configureSecurity(s,{zones,checks:[g],exits:[{...g,x:5,angle:180}],solids:[wall]}).level(level);
assert(base.borders.some(e=>e.kind==='wall'));
assert(!base.canMove({x:1,z:-8},{x:1,z:12}));
assert(base.secure(2,2));
const next=previewSecurity(s,{zones:[...zones,{...room,w:.05,x:1,secure:false}]}).level(level);
assert(!next.canMove({x:-6,z:5},{x:5,z:5}));
assert.equal(base,securityPlan(s).level(level));
assert(configureSecurity(s,{}).level(level).canMove({x:1,z:-8},{x:1,z:12}));
console.log({stations,gates,travellers});

// Scene lifecycle without a graphics context. Use the same geometry builder
// as the viewer with an untextured substitute for the canvas lettering.
import * as T from '../../dist/estaciones/vendor/three.js';
import {Look} from '../../dist/estaciones/materials.js';
import {securityLayer} from '../../dist/estaciones/control3d.js';
const look=new Look({textures:false});
look.sign=()=>({material:look.mat('paint'),uv:[[0,0],[1,0],[1,1],[0,1]]});
const rows=[{level:s.levels[0],container:new T.Group()}],crowd={posiciones:()=>[]};
const model=securityLayer(s,rows,look,{}, {},crowd);
const camera={userData:{paseante:true}};
await model.refresh({zones,exits:[{...g,x:5,angle:180}]});
const door=model.doors[0];
camera.position={...gatePoint(door.g,1),y:1.697};
model.tick(.1,camera);assert.equal(door.open,0);
camera.position={...gatePoint(door.g,-1),y:1.697};
model.tick(.1,camera);assert(door.open>0);
await model.refresh({});
assert.equal(rows[0].container.children.length,0);
model.dispose();
