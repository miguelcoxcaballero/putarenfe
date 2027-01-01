import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {StationBuilder} from '../../../dist/red/preparador.js';
import {paperRect} from '../../../dist/red/raster-urbano.js';
import {blocks} from '../../../dist/red/maqueta.js';
import {normalise} from '../../../dist/estaciones/layout.js';
import {leerRelieve,recibirCiudad,crearCiudad} from '../../../dist/complementos/ciudad/index.js';

const dist=new URL('../../../dist/',import.meta.url),file=f=>fs.readFileSync(new URL(f,dist));
const read=f=>JSON.parse(file(f)),root='complementos/ciudad/datos/';

test('La orla transparente de la maqueta queda siempre fuera del recorte',()=>{
  let casos=0;
  for(const [W,H] of [[325,700],[619,413],[1436,900]]){
    for(const x of [-120,0,45,W*.21,W*.5,W-4,W+136])for(const y of [-20,H*.5,H-12,H+34]){
      for(const rx of [33.7,62,132,195.55,234,540,1210])for(const k of [.41,.713,1]){
        const ry=rx*k,box=paperRect(W,H,x,y,rx,ry);
        assert.ok(box.width<=W&&box.height<=H&&box.x>=0&&box.y>=0&&box.x+box.width<=W&&box.y+box.height<=H);
        assert.ok(box.x<=Math.max(0,x-rx)&&box.x+box.width>=Math.min(W,x+rx));
        assert.ok(box.y<=Math.max(0,y-ry)&&box.y+box.height>=Math.min(H,y+ry));
        casos++;
      }
    }
  }
  assert.equal(casos,1764);
  const c=paperRect(620,420,310,210,56.5,53);
  assert.ok(c.width*c.height<.075*620*420);
});

test('El cambio de estación cancela los lotes y cierra una imagen tardía sin sustituir el plano nuevo',async t=>{
  const original=globalThis.Worker,canvas=globalThis.OffscreenCanvas;
  class Worker{
    log=[];
    postMessage(data){this.log.push(structuredClone(data))}
    terminate(){this.stopped=true}
  }
  globalThis.Worker=Worker;globalThis.OffscreenCanvas=class{};
  const loader=new StationBuilder(true);
  t.after(()=>{
    loader.stop();
    if(original)globalThis.Worker=original;else delete globalThis.Worker;
    if(canvas)globalThis.OffscreenCanvas=canvas;else delete globalThis.OffscreenCanvas;
  });
  const a=new AbortController(),b=new AbortController();
  loader.open({id:'17000',planoDe:()=>{},districtReady:Promise.resolve(true)},a.signal);
  const w=loader.worker;
  assert.equal(w.log[0].layout.id,'17000');
  const paper=loader.run(a.signal,'paper'),city=loader.run(a.signal,'city');
  const id=w.log[1].id;
  a.abort();assert.equal(w.log.at(-1).cancel,w.log[0].key);
  assert.equal(loader.waiting.size,0);
  assert.deepEqual(await Promise.all([paper,city]),[undefined,undefined]);
  loader.open({id:'71801'},b.signal);
  const yard=loader.run(b.signal,'yard');
  let closed=0;
  w.onmessage({data:{id,value:{image:{close:()=>closed++}}}});
  assert.equal(closed,1);
  assert.equal(loader.waiting.size,1);
  w.onmessage({data:{id:w.log.at(-1).id,value:318}});
  assert.equal(await yard,318);
  const pending=loader.run(b.signal,'station');
  w.onerror({preventDefault(){}});
  assert.equal(await pending,undefined);
  assert.ok(w.stopped&&loader.failed);
  assert.equal(loader.run(b.signal,'yard'),undefined);
});

test('Los índices transferidos al atlas sirven en el interior y se reconstruyen al cambiar la distancia',async()=>{
  const idx=read(root+'indice.json'),fila=idx.estaciones['71801'],plan=read('estaciones/planos/71801.json');
  const layout=normalise(plan),signal=new AbortController().signal;
  const u=gunzipSync(file(root+fila.archivo)),raw=u.buffer.slice(u.byteOffset,u.byteOffset+u.byteLength);
  const datos=leerRelieve(raw,layout);
  const block=await blocks(layout,{datos,fila,idx},true,signal,true),buf=block.buf;
  assert.ok(block.count>100&&block.indices===buf.index);
  assert.ok(block.vertices.every(Number.isFinite));
  const {hitos,cab,arboles}=datos;
  const msg=structuredClone({datos:{hitos,cab,arboles},raw,idx,fila,buf,block},
    {transfer:[raw,block.vertices.buffer,...Object.values(buf).filter(ArrayBuffer.isView).map(a=>a.buffer)]});
  assert.equal(block.vertices.length,0);
  const capa=recibirCiudad(layout,true,msg);
  const options={layout,look:{software:true},relieve:capa,compartir:true};
  const first=await crearCiudad(options);
  assert.equal(first.children[0].geometry.index.array,msg.block.indices);
  assert.ok(Object.getOwnPropertyDescriptor(capa.datos,'edificios').get);
  const next=await crearCiudad({...options,look:{software:false}});
  assert.ok(next.userData.cantidad>first.userData.cantidad);
  assert.equal(capa.datos.edificios.length,datos.edificios.length);
  assert.equal(Object.getOwnPropertyDescriptor(capa.datos,'edificios').get,undefined);
  for(const group of [first,next]){
    const mesh=group.children[0];mesh.material.dispose();mesh.geometry.dispose();
  }
});
