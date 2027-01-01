// Comprobar la línea de visión, no solo el signo de las cotas.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {normalise} from '../../dist/estaciones/layout.js';
import {contains,foundation} from '../../dist/estaciones/structure.js';
import {Navigation} from '../../dist/estaciones/navigation.js';
import {excavation,streetLevel,surfacePlan,sectionTilt} from '../../dist/estaciones/subsuelo.js';

const read=id=>JSON.parse(readFileSync(new URL('../../dist/estaciones/planos/'+id+'.json',import.meta.url)));
let views=0,bad=[];
for(const {id} of read('index')){
  const layout=normalise(read(id)),street=streetLevel(layout);
  for(const hall of layout.halls){
    const {skirt,depth}=foundation(layout,hall);
    if(hall.level==='P0')assert.ok(hall.y-depth-skirt<=street+1e-5,id+' · vestíbulo suspendido en calle');
    else assert.equal(skirt,0,id+' · zócalo fuera de la planta de calle');
  }
  if(layout.levels.every(l=>l.y<street-.3)){
    const {portals}=surfacePlan(layout);
    assert.ok(portals.length,'Falta la boca de '+id);
    if(id==='78805'){
      const lift=portals.find(p=>p.lift);
      assert.ok(lift,'Ascensor de la plaza');
      const door=layout.features.find(f=>f.fid===lift.fid);
      assert.equal(door.level,'N1');
      assert.ok(Math.abs(lift.x-17.57)<.03&&Math.abs(lift.z-71.98)<.03,'Posición del hueco señalada en OSM');
      assert.equal(lift.y-lift.drop,door.y);
      assert.ok(Math.abs(lift.x-lift.d/2-door.x)<.001,'El desembarco toca el vestíbulo');
      assert.ok(!portals.some(p=>p!==lift&&contains(p,lift.x,lift.z,2)),'Hueco independiente de las escaleras');
    }
    for(const aspect of [.52,1.48,2.1]){
      const rig={camera:{aspect,fov:49},lens(fov){this.camera.fov=fov}};
      const nav=Object.assign(Object.create(Navigation.prototype),{layout,rig});
      const p=nav.face(layout.halls[0]);
      // La cámara orbital guarda el punto de mira, no la altura del ojo.
      // El rayo central debe entrar por el hueco, sin atravesar la acera.
      const eye=p.y+p.range*Math.sin(p.tilt);
      assert.ok(eye>street&&p.tilt>0,id+' cámara sobre la calle');
      const run=Math.max(0,street-p.y)/Math.tan(p.tilt);
      const x=p.x+run*Math.sin(p.yaw),z=p.z+run*Math.cos(p.yaw);
      const portal=portals.find(q=>contains(q,p.x,p.z)&&contains(q,x,z));
      assert.ok(portal,id+' mira por la abertura de la escalera');
      assert.ok(Math.cos(p.yaw-portal.angle*Math.PI/180)>.91,id+' mira el rótulo de frente');
    }
  }
  for(const level of layout.levels.filter(l=>l.y<street-.3)){
    const rects=excavation(level);
    for(const aspect of [.52,1.48,2.1]){
      const nav=Object.assign(Object.create(Navigation.prototype),{layout,rig:{camera:{aspect,fov:49}}});
      const p=nav.floorPose(level);
      if(id==='71802'&&level.id==='N2')assert.ok(Math.abs(p.x)<4);
      for(const delta of [0,.5,1.5,2.5,Math.PI,4,5,6]){
        const yaw=p.yaw+delta, tilt=sectionTilt({...p,yaw},street,rects);
        const length=Math.min(p.range*Math.cos(tilt),(street-p.y)/Math.tan(tilt));
        assert.ok(Number.isFinite(length));
        views++;
        for(let i=0;i<=24;i++){
          const x=p.x+Math.sin(yaw)*length*i/24,z=p.z+Math.cos(yaw)*length*i/24;
          if(!rects.some(([a,b,c,d])=>a<=x&&x<=b&&c<=z&&z<=d)){
            bad.push([id,level.id,p.x,p.z]);break;
          }
        }
      }
    }
  }
}
console.log(views,'vistas de sótanos',bad.length,'obstrucciones',Array.from(new Set(bad.map(String))).slice(0,12));
assert.equal(bad.length,0);
