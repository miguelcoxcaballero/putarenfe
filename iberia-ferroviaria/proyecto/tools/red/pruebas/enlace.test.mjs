import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {Camera} from '../../../dist/red/camara.js';
import {Survey,focal,threshold} from '../../../dist/red/enlace.js';
import {normalise} from '../../../dist/estaciones/layout.js';
import {Rig} from '../../../dist/estaciones/controls.js';
import * as T from '../../../dist/estaciones/vendor/three.js';

const read=file=>JSON.parse(fs.readFileSync(new URL('../../../dist/estaciones/planos/'+file,import.meta.url)));
const eq=(a,b,tol=1e-6)=>assert.ok(Math.abs(a-b)<tol,`${a} ≠ ${b}`);
const files=read('index.json');

test('El encuadre del mapa y el visor es reversible en todas las estaciones y orientaciones',()=>{
  for(const entry of files){
    const layout=normalise(read(entry.file)),s=new Survey(layout);
    for(const [w,h,bearing] of [[1280,720,0],[360,780,1.7],[900,715,-3.3]]){
      const c=new Camera(w,h);c.assign({bearing});c.assign(s.approach(c));
      assert.ok(c.scale>threshold(c));
      const p=s.pose(c);
      eq(p.x,layout.bounds.x);eq(p.z,layout.bounds.z);
      for(const [k,v] of Object.entries(s.atlas(c,p)))eq(c[k],v);
      // Comprueba también un giro y un desplazamiento arbitrario del visor.
      p.yaw+=.34;p.x+=60;p.z-=23;p.range*=1.24;
      c.assign(s.atlas(c,p));const back=s.pose(c);
      for(const [k,v] of Object.entries(p))eq(back[k],v);
    }
  }
});
test('Una esquina de la cubierta se proyecta en el mismo píxel al entregar la cámara a Three',()=>{
  for(const id of ['60000','17000','71801','04040','92102']){
    const s=new Survey(normalise(read(id+'.json')));
    for(const [w,h,bearing] of [[1366,768,1.1],[430,926,-.9]]){
      const c=new Camera(w,h);c.assign({bearing});c.assign(s.approach(c));
      const p=s.pose(c),camera=new T.PerspectiveCamera(w/h<.82?57:45,w/h,.05,7600);
      Rig.prototype.apply.call({pose:p,camera});
      const Y=p.y+13,[mx,my]=s.map(29,-84);
      const [x,y]=c.xy(mx,my,13/c.factor/s.k);
      const q=new T.Vector3(29,Y,-84).project(camera);
      const distance=-new T.Vector3(29,Y,-84).applyMatrix4(camera.matrixWorldInverse).z;
      eq((q.x+1)*w*.5,c.cx+(x-c.cx)*p.range/distance);
      eq((1-q.y)*h*.5,c.cy+(y-c.cy)*p.range/distance);
      eq(focal(c),camera.projectionMatrix.elements[5]*h*.5);
    }
  }
});
