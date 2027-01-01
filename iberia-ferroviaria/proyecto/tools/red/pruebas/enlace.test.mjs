import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {Camera} from '../../../dist/red/camara.js';
import {Survey,focal,threshold} from '../../../dist/red/enlace.js';
import {normalise,simulateTraffic} from '../../../dist/estaciones/layout.js';
import {yard,massing,stock,outline,paired} from '../../../dist/red/maqueta.js';
import {PAREJAS} from '../../../dist/estaciones/parejas.js';
import {tieneObra,cargarObra,planoDeFase} from '../../../dist/estaciones/obras.js';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {Rig} from '../../../dist/estaciones/controls.js';
import * as T from '../../../dist/estaciones/vendor/three.js';

const read=file=>JSON.parse(fs.readFileSync(new URL('../../../dist/estaciones/planos/'+file,import.meta.url)));
const eq=(a,b,tol=1e-6)=>assert.ok(Math.abs(a-b)<tol,`${a} ≠ ${b}`);
const files=read('index.json');

function geometry(mesh,place){
  const {vertices,indices}=mesh;
  assert.equal(vertices.length%5,0,place);
  assert.equal(indices.length%3,0,place);
  assert.ok(vertices.every(Number.isFinite),place);
  assert.ok(indices.every(i=>i<vertices.length/5),place);
}
test('La silueta que se ve desde el aire procede de la revisión instalada del edificio',()=>{
  const src=new URL('../../../dist/',import.meta.url),tiles=new URL('red/atlas/volumenes/',src);
  const models=JSON.parse(fs.readFileSync(new URL('complementos/estaciones3d/modelos/indice.json',src))).estaciones;
  const list=JSON.parse(fs.readFileSync(new URL('indice.json',tiles)));
  assert.deepEqual(Object.keys(list).sort(),Object.keys(models).sort());
  for(const [id,item] of Object.entries(list)){
    const data=fs.readFileSync(new URL(id+'.bin',tiles)),raw=gunzipSync(data);
    assert.equal(item.fuente,models[id].sha256,'Regenerar con node tools/red/volumenes.mjs '+id);
    assert.equal(item.bytes,data.length,id);
    assert.equal(item.revision,createHash('sha256').update(data).digest('hex').slice(0,12),id);
    const buf=raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length);
    const mesh=outline(buf,item.laminas);
    if(item.laminas){
      assert(item.laminas>0&&item.laminas<=item.cara);
      const {vertices:v}=mesh,base=outline(buf).vertices;
      let paños=0;
      for(let i=0;i<v.length;i+=5){
        assert(v[i+3]>=0&&v[i+3]<=0xffffff);
        for(const offset of [0,1,2,4])assert.equal(v[i+offset],base[i+offset]);
        if(i%15===0&&v[i+3]!==v[i+8])paños++;
      }
      assert(paños>0,'Falta la modulación de los paños de cubierta de '+id);
    }
    assert.equal(mesh.indices.length,3*item.cara,id);
    geometry(mesh,id);
  }
});
test('La visita y el acceso usan las mismas fachadas por estación y fase',async()=>{
  const root=new URL('../../../dist/red/atlas/volumenes/fachadas/',import.meta.url);
  const list=JSON.parse(fs.readFileSync(new URL('indice.json',root)));
  const ids=new Set();
  for(const {id} of files){
    ids.add(id);
    if(!tieneObra(id))continue;
    const obra=await cargarObra(id);
    for(const [fase,info] of Object.entries(obra.fases))if(info.plano)ids.add(id+'-'+fase);
  }
  assert.deepEqual(new Set(Object.keys(list)),ids);
  for(const [key,row] of Object.entries(list)){
    if(!row.cara){assert.equal(row.bytes,0);continue}
    const data=fs.readFileSync(new URL(key+'.bin',root)),raw=gunzipSync(data);
    assert.equal(data.length,row.bytes,key);
    assert.equal(createHash('sha256').update(data).digest('hex').slice(0,16),row.revision,key);
    const mesh=outline(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length));
    assert.equal(mesh.indices.length,3*row.cara,key);
    geometry(mesh,key);
  }
});
test('Grúas, cubiertas y plazas se corresponden con la fase de la visita',async()=>{
  const url=new URL('../../../dist/red/atlas/volumenes/obras/',import.meta.url);
  const list=JSON.parse(fs.readFileSync(new URL('indice.json',url)));
  const expected=[];
  for(const entry of files.filter(p=>tieneObra(p.id))){
    const obra=await cargarObra(entry.id);
    for(const fase of Object.keys(obra.fases)){
      const id=entry.id+'-'+fase;
      const plan=planoDeFase(read(entry.file),obra,fase);
      if(!plan.piezas?.length)continue;
      expected.push(id);
      const row=list[id],data=fs.readFileSync(new URL(id+'.bin',url)),raw=gunzipSync(data);
      assert.equal(row.bytes,data.length,id);
      assert.equal(row.revision,createHash('sha256').update(data).digest('hex').slice(0,16),id);
      const mesh=outline(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length));
      assert.equal(mesh.indices.length,3*row.cara,id);
      geometry(mesh,id);
    }
  }
  assert.deepEqual(Object.keys(list).sort(),expected.sort());
});
test('Vías, edificios contiguos y trenes de cada barrio admiten las dos épocas',()=>{
  const fetchLayout=entry=>normalise({...entry,...read(entry.file),playa:read('../playas/'+entry.id+'.json')});
  for(const entry of files){
    const layout=fetchLayout(entry),id=entry.id;
    geometry(yard(layout),id);
    geometry(massing(layout),id);
    if(PAREJAS[id])geometry(paired(layout,fetchLayout(files.find(f=>f.id===PAREJAS[id]))),id);
    for(const date of ['2026-12-31','2027-01-01']){
      const options={minute:690,date};
      geometry(stock(layout,simulateTraffic(layout,options),options.minute,date,9),id);
    }
  }
});

test('El encuadre del mapa y el visor es reversible en todas las estaciones y orientaciones',()=>{
  for(const entry of files){
    const layout=normalise(read(entry.file)),s=new Survey(layout);
    for(const [w,h,bearing] of [[1280,720,0],[360,780,1.7],[900,715,-3.3]]){
      const c=new Camera(w,h);c.assign({bearing});c.assign(s.approach(c));
      assert.ok(c.scale>threshold(c));
      const p=s.pose(c);
      const hall=layout.hall||layout.bounds;
      eq(p.x,layout.bounds.x*.75+hall.x*.25);eq(p.z,layout.bounds.z*.75+hall.z*.25);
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
      const corner=new T.Vector3(22,p.y,-105).project(camera);
      const ray=s.ray(c,p,(corner.x+1)*w/2,(1-corner.y)*h/2);
      eq(ray.x+p.x,22);eq(ray.z+p.z,-105);
    }
  }
});
