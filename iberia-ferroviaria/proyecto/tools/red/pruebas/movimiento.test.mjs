import test from 'node:test';
import assert from 'node:assert/strict';
import {Camera} from '../../../dist/red/camara.js';
import {Glide,WheelMotion,cssMatrix,drift,registration,marginNeeded,carryTown} from '../../../dist/red/movimiento.js';
import {capture} from '../../../dist/red/fotograma.js';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {project} from '../../../dist/red/geo.js';
const eq=(a,b,tol=1e-7)=>assert.ok(Math.abs(a-b)<tol,`${a} no coincide con ${b}`);
const position=(m,x,y)=>[m[0]*x+m[2]*y+m[4],m[1]*x+m[3]*y+m[5]];
const fresh=(w=1220,h=782,scale=50)=>{
  const c=new Camera(w,h);
  c.heightAt=()=>645;
  c.assign(c.target([[-3.6896,40.405]],{pitch:.73,bearing:-.42,scale}));
  return c;
};
test('Un cuadro tardío de estación no deja un rectángulo al volver al atlas',()=>{
  const c=fresh(),frame=registration(c),style={},scene={canvas:{style}};
  eq(marginNeeded(drift(frame,c),c),0);
  eq(marginNeeded([1,0,0,1,16,-24],c),24);
  assert.equal(marginNeeded([1,1,1,1,0,0],c),Infinity);
  c.zoomAt(c.cx,c.cy,.33);
  carryTown(scene,c,frame);
  assert.equal(scene.exposed,1);
  assert.match(style.maskImage,/linear-gradient/);
  assert.equal(style.maskComposite,'intersect');
  assert.match(style.transform,/matrix/);
  carryTown(scene);
  assert.deepEqual([style.transform,style.maskImage,style.maskComposite,scene.exposed],['','','',0]);
  c.zoomAt(c.cx,c.cy,5);
  carryTown(scene,c,frame);
  assert.equal(scene.exposed,0);
  assert.equal(style.maskImage,'');
});
test('Rueda y trackpad conservan todos los impulsos a 30, 60, 120 y 144 Hz',()=>{
  for(const hz of [30,60,120,144]){
    const c=fresh(),step=1000/hz,wheel=new WheelMotion(-step),start=c.state(),aim=[400,309];
    const spot=c.groundAt(...aim);
    let factor=1;
    for(let i=0;i<200;i++){
      if(i<21){
        const f=i<10?1.063:i===10?1.7:1/1.063;
        wheel.add(f,...aim);
      }
      const m=wheel.step(step*i);
      c.zoomAt(...aim,m);factor*=m;
      const p=c.xy(...spot);eq(p[0],aim[0]);eq(p[1],aim[1]);
    }
    assert.equal(wheel.left,0);eq(factor,1.7);eq(c.scale,start.scale*factor);
  }
  const wheel=new WheelMotion(0);
  wheel.add(3.2,0,0);wheel.add(1/3.2,0,0);
  eq(wheel.step(17),1);
});
test('La inercia se extingue sin rebote ni salto, independientemente de los fotogramas',()=>{
  for(const hz of [20,30,60,120,144]){
    const glide=new Glide(0);
    for(let t=10;t<=100;t+=10)glide.push(8,-6,t);
    assert(glide.start(100,820));
    let x=0,y=0,more=true;
    for(let i=1;i<=200&&more;i++){
      const delta=glide.step(100+i*1000/hz);
      assert(delta[0]>0);assert(delta[1]<0);
      x+=delta[0];y+=delta[1];more=delta[2];
    }
    eq(x,62.4);eq(y,-46.8);assert(!more);
  }
  const glide=new Glide(0);
  glide.push(16,6,16);assert.equal(glide.start(16,800),false);
  glide.push(16,6,32);assert.equal(glide.start(171,800),false);
});
test('Papel, relieve y manzanas conservan la misma posición con giro, inclinación y márgenes',()=>{
  for(const shape of [[393,852,.75],[793,429,4.55],[1512,987,160]]){
    const c=fresh(...shape),start=registration(c),record=capture(c);
    const points=[[0,0],[c.w,c.h],[117,284],[c.cx,c.cy]];
    const map=points.map(p=>c.groundAt(...p,true));
    c.assign({bearing:1.04,pitch:.94,scale:c.scale*2.7,cxRatio:.38,cyRatio:.22});
    c.move(-37,254);
    const m=drift(start,c);
    assert.deepEqual(m,drift(record,c));
    const pad=153,css=cssMatrix(m,pad).slice(7,-1).split(',').map(Number);
    for(const [i,[x,y]] of points.entries()){
      const [u,v]=c.xy(...map[i],start.height);
      const screen=position(m,x,y),p=position(css,x+pad,y+pad);
      eq(screen[0],u);eq(screen[1],v);
      eq(p[0]-pad,u,.002);eq(p[1]-pad,v,.002);
    }
    c.region='canarias';assert.equal(drift(start,c),null);
    c.region='peninsula';c.resize(459,414);assert.equal(drift(start,c),null);
  }
});
test('El vuelo a otra ciudad sube, sigue el eje y recupera exactamente el destino',()=>{
  const c=fresh(),start=c.state(),end=c.target([[2.1395,41.379]],{scale:224,bearing:Math.PI*2-.31,pitch:.19});
  let previous=-Infinity,min=c.scale;
  for(let i=0;i<160;i++){
    c.transition(end,i/160,start);
    assert(c.x>=previous-1e-10&&c.x<=end.x+1e-10);
    assert(Number.isFinite(c.scale)&&c.scale>=c.minScale);
    assert(c.bearing>=start.bearing-1e-10&&c.bearing<=-.31+1e-10);
    previous=c.x;min=Math.min(c.scale,min);
  }
  assert(min<3);c.transition(end,1,start);
  assert.deepEqual(c.state(),end);
  c.transition({scale:50},.5,end);eq(c.scale,Math.sqrt(50*end.scale));
});
test('El mosaico de acceso cubre las estaciones con su margen de fundido y sus ficheros WebP',()=>{
  const root=new URL('../../../dist/',import.meta.url),out=new URL('red/atlas/calles/avance/',root);
  const {pages,span}=JSON.parse(fs.readFileSync(new URL('index.json',out)));
  const plans=JSON.parse(fs.readFileSync(new URL('estaciones/planos/index.json',root)));
  const ids=new Set();
  for(const entry of pages){
    assert(!ids.has(entry.id));ids.add(entry.id);
    const bytes=fs.readFileSync(new URL(entry.id+'.webp',out));
    assert.equal(bytes.toString('ascii',8,12),'WEBP');
    assert.equal(entry.hash,createHash('sha256').update(bytes).digest('hex').slice(0,12));
  }
  for(const plan of plans){
    const [x,y]=project([plan.lon,plan.lat]);
    assert(pages.some(s=>Math.hypot(s.x-x,s.y-y)<span*.36),plan.id);
  }
});
test('La escala de la textura de respaldo no cambia el punto bajo el cursor',()=>{
  const c=fresh(),pad=357,reg=registration(c);
  c.move(-290,183);c.assign({bearing:1.55,scale:c.scale*.58});
  const m=drift(reg,c),sx=4.375,sy=5.25;
  const css=cssMatrix(m,pad,sx,sy).slice(7,-1).split(',').map(Number);
  for(const [x,y] of [[0,0],[c.w,c.h],[267,483]]){
    const [u,v]=position(m,x,y),p=position(css,(x+pad)/sx,(y+pad)/sy);
    eq(p[0]-pad,u,.002);eq(p[1]-pad,v,.002);
  }
});
