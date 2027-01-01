import assert from 'node:assert/strict';
import * as T from '../../dist/estaciones/vendor/three.js';
import {readFileSync} from 'node:fs';
import {normalise,simulateTraffic} from '../../dist/estaciones/layout.js';
import {Fleet,stageTrains} from '../../dist/estaciones/fleet.js';

// Dos vías con el mismo material. La versión exacta no entra en la primera.
// El fallo al sustituir la reserva no debe afectar a la segunda composición.
const calls=[],released=[],errors=[];
const plane=new T.PlaneGeometry(1,1),material=new T.MeshBasicMaterial();
const look={geometry:new Map([['plane',plane]]),mat:()=>material,geo:()=>plane,invalidate(){},pending:[],software:true,detailed:true};
const fleet=new Fleet({platforms:[]},look,{
  async cargarTren({modelo,calidad,destino,fecha}){
    calls.push([modelo,calidad,destino,fecha]);
    const g=new T.Group();
    g.userData.length=150;
    g.userData.dispose=()=>released.push([destino,calidad]);
    return g;
  },
  issue(_,e){errors.push(e.message)}
});
fleet.date='2027-01-02';
function place(n,x,length){
  const group=new T.Group();
  group.position.x=x;fleet.group.add(group);
  return {key:String(n),stock:{v:{model:'s103'},length:120,count:6},group,minutes:1,stay:2,
    row:{product:'AVE',destination:String(n)},track:{n,z0:0,z1:length,x,level:'P0'}};
}
const a=place(1,0,124),b=place(2,7,246);fleet.items=[a,b];
const view={position:new T.Vector3(-180,1,1)};
const update=async()=>{fleet.tryNearby(view);await new Promise(r=>setImmediate(r));assert.deepEqual(errors,[])};
await update();assert.equal(a.noFit,true);
await update();assert.equal(b.group.userData.ligero,true);
for(let i=0;i<5;i++){view.position.x+=2;await update()}
assert.deepEqual(calls.map(c=>c[2]),['1','2']);
view.position.x=7;
await update();
assert.ok(b.group.userData.addon);
assert.deepEqual(calls.map(c=>c[1]),[0,0,1]);
assert.ok(calls.every(c=>c[3]==='2027-01-02'));
assert.deepEqual(released,[['1',0],['2',0]]);
assert.equal(fleet.pending.size,0);
fleet.dispose();plane.dispose();material.dispose();
assert.deepEqual(released.at(-1),['2',1]);
console.log('Distancia · modelo ligero, promoción, vía corta y liberación de recursos');

// La actualización intermedia del reloj no debe reactivar los trenes ocultos.
const layout=normalise(JSON.parse(readFileSync(new URL('../../dist/estaciones/planos/71802.json',import.meta.url))));
const viewFleet=new Fleet(layout,look);
const opts={minute:811,date:'2027-01-02',visiting:true};
const filas=simulateTraffic(layout,{...opts,departures:[{id:'x',day:opts.date,dep:812,destination:'Mataró',product:'Cercanías',type:'cer'}],arrivals:[]});
viewFleet.visible(null,new Set(layout.tracks.map(t=>t.level)));
viewFleet.items=stageTrains(layout,filas,opts.minute,opts.date,viewFleet.capacity).map(v=>({...v,group:new T.Group()}));
assert.ok(viewFleet.items.length);
viewFleet.update(filas,opts);
viewFleet.seek(811.1);
assert.ok(viewFleet.items.every(t=>!t.exposed&&!t.group.visible));
viewFleet.visible(null,null);
assert.ok(viewFleet.items.some(t=>t.exposed&&t.group.visible));
viewFleet.dispose();
console.log('Passeig de Gràcia · el avance del reloj respeta el subsuelo');
