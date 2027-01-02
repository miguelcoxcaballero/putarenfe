// node tools/estaciones/accesos.test.mjs [código…]
// A todos los andenes de la red se llega andando: se inunda cada planta por su suelo pisable y se unen
// las plantas por sus escaleras y ascensores. Solo mira suelos y controles; los obstáculos dependen de la malla.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {normalise,terminalAprons,propios} from '../../dist/estaciones/layout.js';
import {puertasDe} from '../../dist/estaciones/puertas.js';
import {fachadaPropia} from '../../dist/estaciones/fachadas.js';
import {Paths} from '../../dist/estaciones/paths.js';

const leer=p=>JSON.parse(readFileSync(new URL('../../dist/estaciones/planos/'+p+'.json',import.meta.url)));
const H=.6,pedidas=process.argv.slice(2).filter(a=>/^[\w-]+$/.test(a));
export function aislados(s){
  for(const l of s.levels){l.puertas=puertasDe(s,l,fachadaPropia);l.aprons=terminalAprons(l)}
  const P=new Paths(s,{levels:s.levels.map(level=>({level,lighting:{}}))}),U=[],C={};
  const f=i=>{while(U[i]!==i)i=U[i]=U[U[i]];return i},une=(a,b)=>{a=f(a);b=f(b);if(a!==b)U[a]=b};
  const pisa=(l,x,z)=>P.surface(l,x,z)||P.sill(l,x,z);
  for(const l of s.levels){
    let a=1e9,b=-1e9,c=1e9,d=-1e9;
    for(const r of [...l.halls,...l.platforms,...l.aprons]){
      const g=(r.angle||0)*Math.PI/180,C=Math.abs(Math.cos(g)),S=Math.abs(Math.sin(g)),w=(C*r.w+S*r.d)/2,h=(S*r.w+C*r.d)/2;
      a=Math.min(a,r.x-w);b=Math.max(b,r.x+w);c=Math.min(c,r.z-h);d=Math.max(d,r.z+h);
    }
    c=Math.max(c,-330);d=Math.min(d,330);
    const m=new Map(),q=C[l.id]={m,a,c};
    for(let i=0;a+i*H<=b;i++)for(let j=0;c+j*H<=d;j++){
      const x=a+i*H,z=c+j*H;if(!P.surface(l,x,z))continue;
      const k=U.length;U.push(k);m.set(i+','+j,k);
      for(const [u,v] of [[i-1,j],[i,j-1]]){
        const o=m.get(u+','+v);if(o==null)continue;
        const X=a+u*H-x,Z=c+v*H-z;
        if(P.allowed(l,{x:x+X,z:z+Z},{x,z})&&[.25,.5,.75].every(t=>pisa(l,x+X*t,z+Z*t)))une(o,k);
      }
    }
  }
  const celda=(l,x,z)=>{const q=C[l.id],i=Math.round((x-q.a)/H),j=Math.round((z-q.c)/H);
    for(let r=0;r<3;r++)for(let u=-r;u<=r;u++)for(let v=-r;v<=r;v++){const k=q.m.get((i+u)+','+(j+v));if(k!=null)return k}};
  for(const l of s.levels)for(const k of P.links(l)){
    const a=P.approachPoint(k),b=a&&P.landing(k,a);if(!b)continue;
    const u=celda(l,a.x,a.z),v=celda(s.byId.get(k.dest),b.x,b.z);if(u!=null&&v!=null)une(u,v);
  }
  const n=new Map();for(let i=0;i<U.length;i++){const r=f(i);n.set(r,(n.get(r)||0)+1)}
  const mayor=[...n].sort((a,b)=>b[1]-a[1])[0]?.[0],sueltos=[];
  for(const l of s.levels)for(const p of [...l.platforms,...l.halls.filter(h=>h.style!=='sants-hotel')]){
    let total=0,bien=0;const q=C[l.id];
    for(const [ij,k] of q.m){const [i,j]=ij.split(',').map(Number),x=q.a+i*H,z=q.c+j*H;if(Math.abs(x-p.x)<p.w/2&&Math.abs(z-p.z)<p.d/2){total++;bien+=f(k)===mayor}}
    if(total>25&&bien<total*(l.halls.includes(p)?.8:.9))sueltos.push(`${l.id} ${p.name&&l.halls.includes(p)?p.name+' ':''}x ${p.x.toFixed(1)} (${Math.round(bien/total*100)} %)`);
  }
  return sueltos;
}
let n=0;const mal=[];
for(const item of leer('index')){
  if(pedidas.length?!pedidas.includes(String(item.id)):propios.has(String(item.id))||item.id==='sagrera')continue;
  const r=aislados(normalise({...item,...leer(item.id)}));n++;if(r.length)mal.push(item.id+': '+r.join(', '));
}
assert.deepEqual(mal,[],'andenes o vestíbulos a los que no se llega andando');
console.log(n+' estaciones con todos sus andenes y vestíbulos unidos');
