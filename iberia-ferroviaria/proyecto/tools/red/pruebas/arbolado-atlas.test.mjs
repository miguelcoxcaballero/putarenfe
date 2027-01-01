import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {crearCiudad,leerRelieve} from '../../../dist/complementos/ciudad/index.js';
import {normalise} from '../../../dist/estaciones/layout.js';
import {crowns} from '../../../dist/red/maqueta.js';

const dist=new URL('../../../dist/',import.meta.url),file=f=>fs.readFileSync(new URL(f,dist));
const read=f=>JSON.parse(file(f)),root='complementos/ciudad/datos/';

test('La visita reutiliza la extrusión del atlas sin retener la escena ni la cámara',async()=>{
  const idx=read(root+'indice.json'),fila=idx.estaciones['17000'];
  const layout=normalise(read('estaciones/planos/17000.json'));
  const u=gunzipSync(file(root+fila.archivo));
  const datos=leerRelieve(u.buffer.slice(u.byteOffset,u.byteOffset+u.byteLength),layout);
  const options={layout,look:{software:true},relieve:Promise.resolve({datos,idx,fila}),compartir:true};
  const [a,b]=await Promise.all([crearCiudad(options),crearCiudad(options)]);
  const [first,second]=[a,b].map(group=>group.children[0]);
  assert.notEqual(first,second);
  assert.notEqual(first.material,second.material);
  assert.notEqual(first.geometry,second.geometry);
  assert.equal(first.geometry.attributes.position.array,second.geometry.attributes.position.array);
  const c=await crearCiudad({...options,look:{software:false}});
  assert.notEqual(second.geometry.attributes.position.array,c.children[0].geometry.attributes.position.array);
  for(const item of [first,second,c.children[0]]){
    item.material.dispose();item.geometry.dispose();
  }
});

test('El arbolado se recupera con el edificio en los dos planos de Atocha, Sants y Chamartín',()=>{
  const index=read(root+'indice.json').estaciones;
  for(const id of ['17000','60000','18000','71801']){
    const plan=read('estaciones/planos/'+id+'.json');
    const item=index[id],ref=index[item.igual]||item;
    const bytes=gunzipSync(file(root+item.archivo));
    const raw=bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength);
    const {arboles}=leerRelieve(raw,plan);
    assert.equal(arboles.length,ref.arboles.osm+ref.arboles.sembrados,id);
    assert.ok(arboles.every(p=>Number.isFinite(p.x+p.z+p.alto)&&p.porte>=0&&p.porte<=3));
    assert.ok(arboles.some(p=>Math.hypot(p.x,p.z)<350));
  }
});

test('Las copas respetan la altura de la calle y la estación del año',()=>{
  const pts=[{x:12,z:50,alto:14,especie:'platano'},{x:-21,z:130,alto:7,especie:'cipres'}];
  const make=season=>crowns(pts,{x:0,z:0},8,season);
  const a=make('invierno'),b=make('primavera');
  assert.deepEqual([...a.vertices.slice(0,3)],[12,22,50]);
  assert.notEqual(a.vertices[3],b.vertices[3]);
  assert.ok(a.indices.every(n=>n*5<a.vertices.length));
  assert.ok(a.vertices.every(Number.isFinite));
});
