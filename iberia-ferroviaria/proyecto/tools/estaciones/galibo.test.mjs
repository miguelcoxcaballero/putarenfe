// Nada ocupa el hueco por el que pasa el tren: ni accesos, ni postes de catenaria, ni el techo del vestíbulo de abajo.
// Comprueba los planos; la geometría montada se mira en el navegador.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync,existsSync} from 'node:fs';
import {normalise,propios} from '../../dist/estaciones/layout.js';
import {pisaVia} from '../../dist/complementos/personas/guion.js';

const D=new URL('../../dist/estaciones/',import.meta.url),lee=p=>JSON.parse(readFileSync(new URL(p,D)));
const planos=readdirSync(new URL('planos/',D)).filter(f=>/^(\d{5}|sagrera)\.json$/.test(f)).map(f=>f.slice(0,-5)).filter(id=>!propios.has(id));
const caja=q=>{const a=(q.angle||0)*Math.PI/180,c=Math.abs(Math.cos(a)),s=Math.abs(Math.sin(a));return [(c*q.w+s*q.d)/2,(s*q.w+c*q.d)/2]};

test('accesos y muebles dejan libre la vía',()=>{
  const malos=[];
  for(const id of planos){
    const l=normalise(lee('planos/'+id+'.json'));
    for(const q of l.features){const [w,d]=caja(q);
      for(const t of l.tracks)if([q.level,q.to].includes(t.level)&&Math.abs(q.x-t.x)<w+1.3&&q.z+d>t.z0&&q.z-d<t.z1)malos.push(`${id} ${q.kind} ${q.name} en vía ${t.n}`);
    }
  }
  assert.deepEqual(malos,[]);
});
test('el techo de un vestíbulo a pie de calle no alcanza las vías de encima',()=>{
  const malos=[];
  for(const id of planos){
    const p=lee('planos/'+id+'.json'),Y=Object.fromEntries(p.levels.map(l=>[l.id,l.y]));
    for(const h of p.halls){if(Y[h.level]<-.5||h.style==='classic')continue;
      for(const t of p.tracks)if(Y[t.level]>Y[h.level]+.5&&Math.abs(t.x-h.x)<h.w/2+1.2&&t.z1>h.z-h.d/2&&t.z0<h.z+h.d/2&&Y[h.level]+h.h>Y[t.level]-1.5&&id!=='79300')malos.push(`${id} ${h.name} bajo vía ${t.n}`);
    }
  }
  assert.deepEqual(malos,[]);
});
test('los postes de la catenaria quedan entre las vías, no encima',()=>{
  const malos=[];
  for(const id of planos){
    if(!existsSync(new URL('playas/'+id+'.json',D)))continue;
    const p=lee('planos/'+id+'.json'),v=lee('playas/'+id+'.json');
    for(const [a,b,z] of v.c||[])for(const x of [a,b]){
      let m=Math.min(99,...p.tracks.filter(t=>z>t.z0&&z<t.z1).map(t=>Math.abs(t.x-x)));
      for(const {p:q} of v.v)for(let i=2;i<q.length;i+=2){
        const ax=q[i-2]/10,az=q[i-1]/10,dx=q[i]/10-ax,dz=q[i+1]/10-az;if(Math.min(az,az+dz)-3>z||Math.max(az,az+dz)+3<z)continue;
        const u=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1)));m=Math.min(m,Math.hypot(x-ax-u*dx,z-az-u*dz));
      }
      if(m<1.6)malos.push(`${id} ${x},${z} a ${m.toFixed(2)} m`);
    }
  }
  assert.deepEqual(malos,[]);
});
test('un paseo que cruza la vía se descarta',()=>{
  const l={y:0,tracks:[{x:0,z0:-50,z1:50}]},g=P=>({t:[{q:1,c:{p:P}}]});
  assert.equal(pisaVia(l,g([[-4,0,0],[4,0,0]])),true);
  assert.equal(pisaVia(l,g([[-4,0,0],[-4,0,30]])),false);
  assert.equal(pisaVia(l,g([[-4,6,0],[4,6,0]])),false);
});
