import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {District} from '../../../dist/red/barrio.js';
import {Survey} from '../../../dist/red/enlace.js';
import {normalise} from '../../../dist/estaciones/layout.js';

const dist=new URL('../../../dist/',import.meta.url),file=f=>fs.readFileSync(new URL(f,dist));
const read=f=>JSON.parse(file(f)),hash=f=>createHash('sha256').update(file(f)).digest('hex').slice(0,12);
const tiles='red/atlas/calles/',root=tiles+'periferia/',plans='estaciones/planos/';
const index=read(root+'index.json'),entries=read(plans+'index.json');

test('Un retroceso descarta una imagen pendiente sin cerrar la del destino actual',async t=>{
  const area=new District(),closed=[],seen=[];
  const original=globalThis.createImageBitmap;
  t.after(()=>{area.dispose();if(!original)delete globalThis.createImageBitmap;else globalThis.createImageBitmap=original});
  let release,begin;
  const started=new Promise(resolve=>{begin=resolve});
  t.mock.method(globalThis,'fetch',async url=>{
    if(url.endsWith('/index.json'))return {ok:true,json:async()=>index};
    const id=url.match(/([0-9]+)\.webp/)[1];
    seen.push(id);
    return {ok:id!=='60000',blob:async()=>id};
  });
  globalThis.createImageBitmap=async id=>{
    if(id==='17000'){
      begin();await new Promise(resolve=>{release=resolve});
    }
    return {width:1280,close:()=>closed.push(id)};
  };
  const req=area.seek('17000');
  await started;
  assert.equal(area.seek('17000'),req);
  const next=area.seek('71801');
  assert.ok(req.ctrl.signal.aborted);
  await next.ready;
  release();await req.ready;
  assert.equal(area.current.id,'71801');
  assert.deepEqual(closed,['17000']);
  await area.seek('60000').ready;
  for(let i=0;i<60;i++)assert.equal(area.seek('60000'),undefined);
  assert.deepEqual(seen,['17000','71801','60000']);
  area.dispose();
  assert.deepEqual(closed,['17000','71801']);
});

test('El callejero de cada estación está orientado al mismo norte que el plano',()=>{
  const area=new District();
  assert.equal(Object.keys(index.pages).length,entries.length);
  assert.ok(index.span>=4000);
  for(const entry of entries){
    const plan=read(plans+(entry.file||entry.id+'.json'));
    const layout=normalise({...entry,...plan});
    const survey=new Survey(layout),place=index.pages[entry.id];
    assert.ok(place?.tiles.length,entry.id);
    area.current={id:entry.id,place,image:{width:1280}};
    assert.ok(area.attach(layout,survey),entry.id);
    assert.ok(!Object.keys(layout).includes('district'),'No serializar la imagen con el plano');
    assert.ok(!area.attach(layout,{...survey,heading:survey.heading+.9}),'Evitar calles de otra orientación');
    assert.ok(!area.attach(layout,{...survey,e:survey.e+.8}),'Evitar calles de otra ubicación');
    assert.ok(Math.max(Math.abs(layout.bounds.x),Math.abs(layout.bounds.z))<index.span*.25,entry.id);
  }
});

test('El papel se ha trazado con las hojas instaladas y las imágenes están completas',()=>{
  assert.deepEqual(index.sources.slice().sort(),read('red/atlas/fuentes-vias.json').map(o=>o.sha256).sort());
  assert.equal(hash('red/atlas/vias.bin'),index.lines,'Regenerar las vías con node tools/red/periferia.mjs');
  for(const [name,value] of Object.entries(index.source)){
    assert.equal(hash(tiles+name+'.bin'),value,'Regenerar con node tools/red/periferia.mjs · '+name);
  }
  for(const [id,place] of Object.entries(index.pages)){
    for(const k of place.tiles)assert.ok(index.source[k],k);
    const path=root+id+'.webp';
    assert.equal(hash(path),place.hash,id);
    assert.equal(file(path).subarray(8,12).toString(),'WEBP',id);
  }
});
