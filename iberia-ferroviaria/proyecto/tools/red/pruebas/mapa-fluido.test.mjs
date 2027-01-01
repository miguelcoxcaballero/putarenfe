import test from 'node:test';
import assert from 'node:assert/strict';
import {Camera,grow} from '../../../dist/red/camara.js';
import {capture,elevation,geometry} from '../../../dist/red/fotograma.js';
import {drift} from '../../../dist/red/movimiento.js';
import {contains} from '../../../dist/red/relieve.js';
import {Cartographer,fits} from '../../../dist/red/fondo.js';
import {streetKeys,centerReady} from '../../../dist/red/barrios.js';
import {Plans} from '../../../dist/red/calles-capa.js';
import {clipImage,photoBlend} from '../../../dist/red/relieve-capa.js';

const madrid=(scale=66)=>{
  const c=new Camera(960,600);
  c.assign(c.target([[-3.6939,40.4]],{scale,pitch:.6,bearing:.24}));
  return c;
};
test('el primer barrio recibido no oculta Madrid si aún faltan las calles del centro',()=>{
  const c=madrid(),index={'-8_80':[92000,0],'-7_80':[300,0]};
  assert.equal(centerReady({keys:['-7_80']},c,index),false);
  assert.equal(centerReady({keys:['-8_80']},c,index),true);
  c.assign(c.target([[-3.4,40.4]],{scale:77}));
  assert.equal(centerReady({keys:['-8_80']},c,index),false);
  assert.equal(centerReady({keys:['-7_80']},c,index),true);
});
test('el mapa cubre las cuatro esquinas al mover, girar e inclinar la cámara',()=>{
  const c=madrid(),old=capture(c);
  assert.ok(contains(drift(old,c),c,3));
  c.move(-30,20);c.zoomAt(580,310,1.08);c.bearing+=.031;c.pitch+=.032;c.update();
  assert.ok(contains(drift(old,c),c,124));
  c.move(530,250);
  assert.ok(!contains(drift(old,c),c,124));
  c.region='canarias';
  assert.ok(!contains(drift(old,c),c,124));
  assert.ok(!contains([1,0,1,0,0,0],c,124));
});
test('un resultado antiguo nunca sustituye a otra región, otra escala o nuevas ortofotos',()=>{
  const cam=madrid(),view=cam.bounds(154);
  const old={box:grow(view,.12),version:1,scale:cam.scale,region:cam.region};
  assert.ok(fits(old,view,cam,1));
  assert.ok(!fits(old,view,cam,2));
  assert.ok(!fits(old,grow(view,.36),cam,1));
  assert.ok(!fits({...old,region:'canarias'},view,cam,1));
  assert.ok(!fits({...old,scale:cam.scale*2},view,cam,1));
});
test('se conserva solo la última petición del gesto y se liberan los bitmaps obsoletos',()=>{
  const sent=[],shown=[],source={version:1};
  const queue=new Cartographer(source,data=>shown.push(data.job.position));
  queue.worker={terminate(){}};
  queue.submit=async job=>{sent.push(job.position)};
  queue.request({version:1,position:0});source.version++;
  for(let i=1;i<=200;i++)queue.request({version:2,position:i});
  assert.deepEqual(sent,[0]);
  let closed=0;
  queue.complete({surface:{close(){closed++}}});
  assert.deepEqual(sent,[0,200]);assert.deepEqual(shown,[]);assert.equal(closed,1);
  queue.complete({});
  assert.deepEqual(shown,[200]);
  queue.dispose();
  queue.request({version:2,position:201});
  assert.deepEqual(sent,[0,200]);
});
test('las calles y el terreno interpolan las mismas alturas sin enviar las texturas',()=>{
  const grid=geometry({w:1,n:2,e:3,s:4,rx:.5,ry:.5,cols:2,heights:new Float32Array([10,20,30,40]),surface:{}});
  assert.ok(!('surface' in grid));
  assert.equal(elevation(grid,1,2),10);
  assert.equal(elevation(grid,2,3),25);
  assert.equal(elevation(grid,2.5,2.5),22.5);
});
test('la precarga de calles incluye Madrid, respeta el margen y limita las peticiones en tableta',()=>{
  const c=madrid(4.5),index={};
  for(let i=-16;i<0;i++)for(let j=76;j<86;j++)index[i+'_'+j]=[15000,6000];
  const before=streetKeys(c,index,false);
  assert.equal(before[0],'-8_80');assert.equal(before.length,2);
  c.scale=7;c.update();
  const normal=streetKeys(c,index,false),mobile=streetKeys(c,index,true);
  assert.equal(mobile[0],'-8_80');assert.ok(mobile.length<=7);
  assert.ok(normal.length>mobile.length&&normal.length<=12);
  index['-8_80']=[151000,90000];
  assert.deepEqual(streetKeys(c,index,true),['-8_80']);
});
test('al volver al mapa se abortan las descargas de la ciudad y se conserva la caché acotada',()=>{
  const events=[],seen=[];
  const plans=new Plans(data=>events.push(data));
  plans.fetch=async (key,signal)=>{seen.push(signal)};
  plans.cover(['a','b','c','d'],true);assert.equal(seen.length,2);
  plans.cover([],true);assert.ok(seen.every(s=>s.aborted));
  plans.tiles.set('a',{count:100000});plans.tiles.set('b',{count:90000});
  plans.cover(['b'],true);
  assert.deepEqual(events,[{forget:'a'}]);assert.ok(plans.tiles.has('b'));
  plans.dispose();
});
test('el recorte de una hoja a nivel de estación evita coordenadas gigantes y no pinta fuera del mapa',()=>{
  const args=[],ctx={drawImage(...p){args.push(p)}};
  const source={box:{w:0,n:0,e:1000,s:1000,width:1000,height:1000},img:{width:4000,height:4000}};
  clipImage(ctx,source,{w:249,n:230,e:251,s:232},250,231,500,500);
  assert.deepEqual(args[0].slice(1),[996,920,8,8,-500,-500,1000,1000]);
  clipImage(ctx,source,{w:1100,n:230,e:1102,s:232},250,231,500,500);
  assert.equal(args.length,1);
});
test('la ortofoto se funde al salir de su escala sin saltos en la opacidad',()=>{
  const ortho={scale:10,region:'peninsula'};
  const opacity=scale=>photoBlend(ortho,'peninsula',scale);
  assert.equal(photoBlend(ortho,'canarias',10),0);
  assert.equal(opacity(2),0);assert.equal(opacity(10),1);assert.equal(opacity(33),0);
  assert.ok(opacity(5)>0&&opacity(5)<opacity(7));
  assert.ok(opacity(25)>0&&opacity(25)<opacity(20));
  for(let i=0;i<350;i++)assert.ok(Math.abs(opacity(i/10)-opacity((i+1)/10))<.03);
});
