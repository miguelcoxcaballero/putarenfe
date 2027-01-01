// Por dónde llega y por dónde se va cada tren: el primer kilómetro de su recorrido real, en
// metros hacia el este y el norte. También los trenes que atraviesan la estación sin parar.
import {coordinates,distance} from './geo.js';
import {getGeometry} from './catalogo.js';
import {fromSchedule,productName,STOCK} from './material.js';

const LEJOS=1.1,RAD=Math.PI/180;
const metros=(a,b)=>[Math.round((b[0]-a[0])*111320*Math.cos(a[1]*RAD)),Math.round((b[1]-a[1])*111050)];
// Vector desde un punto de la traza hasta otro un kilómetro más allá.
function tira(pts,i,paso){
  const a=pts[i];let p=a,km=0;
  for(let k=i+paso;k>=0&&k<pts.length;k+=paso){km+=distance(p,pts[k]);p=pts[k];if(km>LEJOS)break}
  return p===a?null:metros(a,p);
}
// De la estación con índice a hacia la b. Las trazas se guardan del índice menor al mayor.
export function haciaDonde(cat,a,b,kind){
  if(a==null||b==null)return null;
  const e=cat.segment(a,b,kind),pts=e&&!e.sameSite?getGeometry(e):null;
  if(pts?.length>1)return a<b?tira(pts,0,1):tira(pts,pts.length-1,-1);
  return metros(coordinates(cat.byIndex[a]),coordinates(cat.byIndex[b]));
}
// Entrada y salida en la parada j de una expedición del horario.
export const sentidos=(cat,row,j)=>{
  const c=row.calls;
  return {desde:j>0?haciaDonde(cat,c[j],c[j-4],row.kind):null,hacia:j<c.length-4?haciaDonde(cat,c[j],c[j+4],row.kind):null};
};
// Un recorrido propio: los tramos van en el orden de la ida.
export function sentidosPropios(plan,i,total,back){
  const S=plan?.segments||[],stop=plan?.stops?.[back?total-1-i:i];if(!stop)return {};
  let atras=null,adelante=null;
  for(let k=0;k<S.length;k++){
    const z=S[k],pts=getGeometry(z.edge);if(pts.length<2)continue;
    const de=z.reverse?pts.length-1:0,a=z.reverse?pts.length-1-de:pts.length-1;
    if(Math.abs(z.depart-stop.departure)<.51&&!adelante)adelante=tira(pts,de,z.reverse?-1:1);
    if(Math.abs(z.arrive-stop.arrival)<.51)atras=tira(pts,a,z.reverse?1:-1);
  }
  return back?{desde:adelante,hacia:atras}:{desde:atras,hacia:adelante};
}

// Tramos sin parada que pasan junto a una estación, con el punto exacto del recorrido.
const cerca=new WeakMap();
function tramosDePaso(cat,id){
  let m=cerca.get(cat);if(!m)cerca.set(cat,m=new Map());
  if(m.has(id))return m.get(id);
  const st=cat.byId?.[id]||cat.byIndex.find(n=>n?.id===id),L=new Map();m.set(id,L);
  if(!st)return L;
  const s=coordinates(st),ids=new Set(cat.options(id));
  for(const [k,e] of cat.links){
    if(!e.gtfs||ids.has(e.a)||ids.has(e.b))continue;
    const a=cat.node(e.a),b=cat.node(e.b);if(!a||!b)continue;
    const ab=e.km||1;if(distance(coordinates(a),s)+distance(s,coordinates(b))>ab*1.06+3)continue;
    const pts=getGeometry(e);let km=0,mejor=Infinity,en=0,i0=0;
    for(let i=1;i<pts.length;i++){
      const p=pts[i-1],q=pts[i],d=distance(p,q),[ux,uy]=metros(p,q),[vx,vy]=metros(p,s),n=ux*ux+uy*uy||1,t=Math.max(0,Math.min(1,(ux*vx+uy*vy)/n)),r=Math.hypot(vx-ux*t,vy-uy*t);
      if(r<mejor){mejor=r;en=km+d*t;i0=t>.5?i:i-1}
      km+=d;
    }
    if(mejor<160&&en>1&&km-en>1)L.set(k,{f:en/km,mas:tira(pts,i0,1),menos:tira(pts,i0,-1),v:Math.min(300,e.v||160)});
  }
  return L;
}
const llave=(a,b,k)=>Math.min(a,b)+'|'+Math.max(a,b)+'|'+k;
export function trenesDePaso(cat,id,tabla,iso,rivales=[]){
  const T=tramosDePaso(cat,id);if(!T.size)return [];
  const por=new Map();
  for(const [k,q] of T){const e=cat.links.get(k),a=cat.node(e.a).index,b=cat.node(e.b).index;por.set(llave(a,b,e.k),q)}
  const L=[],mira=(row,model,product)=>{
    const c=row.calls;
    for(let j=0;j<c.length-4;j+=4){
      const q=por.get(llave(c[j],c[j+4],row.kind));if(!q)continue;
      const ida=c[j]<c[j+4],f=ida?q.f:1-q.f,min=Math.max(1,c[j+5]-c[j+2]),e=cat.segment(c[j],c[j+4],row.kind);
      const v=Math.max(50,Math.min(q.v,e.km*60/min*1.08));
      L.push({id:row.id+'.paso',paso:true,number:String(row.number||''),model,product,local:!!row.local,t:c[j+2]+f*min,v:v/3.6,
        desde:ida?q.menos:q.mas,hacia:ida?q.mas:q.menos,destination:row.to?.name||'',origin:row.from?.name||''});
    }
  };
  for(const row of cat.day(tabla).rows)if(!row.section&&!row.bus&&!row.rival){const m=fromSchedule(row,cat);mira(row,m,row.product)}
  for(const row of rivales)mira({...row,kind:row.kind??2},row.rival,row.product);
  return L.sort((a,b)=>a.t-b.t);
}
