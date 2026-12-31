// Geometría de la visita a bordo en el mismo sentido, con los mismos PK y
// paradas que el reloj de la red. Los portales de obra nueva vienen del
// perfil proyectado. En vía existente se cruzan los ejes con las estructuras
// de la cartografía OSM ya descargada para el mapa.
import {lengths,pointAt,project,clamp,mix,indexAt} from './geo.js';
import {getGeometry} from './catalogo.js';

const key=(x,y)=>Math.floor(x)*20000+Math.floor(y);
const index=new WeakMap();
function structures(rails){
  if(!rails)return null;
  if(index.has(rails))return index.get(rails);
  const found=new Set(),cells=new Map();
  for(const list of rails.values())for(const way of list){
    if(!way.type||found.has(way))continue;
    found.add(way);
    let [x,y]=project(way.pts[0]);
    for(let i=1;i<way.pts.length;i++){
      const [a,b]=project(way.pts[i]);
      const u=a-x,v=b-y,len=Math.hypot(u,v);
      if(!len)continue;
      const link={x,y,a,b,u,v,len,type:way.type,g:way.g};
      // Una cuadrícula en Mercator mantiene acotado el cruce espacial.
      const n=Math.max(1,Math.ceil(len*2));
      for(let j=0;j<=n;j++){
        const cx=mix(x,a,j/n),cy=mix(y,b,j/n);
        for(let l=Math.floor(cx-.31);l<=Math.floor(cx+.31);l++)
          for(let k=Math.floor(cy-.31);k<=Math.floor(cy+.31);k++){
            const id=key(l,k);
            if(!cells.has(id))cells.set(id,new Set());
            cells.get(id).add(link);
          }
      }
      x=a;y=b;
    }
  }
  index.set(rails,cells);
  return cells;
}
function typeAt(cells,point,unit,mask){
  if(!cells)return 0;
  const [x,y]=project(point),near=cells.get(key(x,y));
  if(!near)return 0;
  let gap=.037,kind=0;
  for(const p of near){
    if(mask&&p.g&&!(mask&p.g))continue;
    // Evita confundir el paso de una perpendicular con un viaducto en la vía.
    if(Math.abs(p.u*unit[0]+p.v*unit[1])<.90*p.len)continue;
    const t=((x-p.x)*p.u+(y-p.y)*p.v)/p.len**2;
    if(t<-.006/p.len||t>1+.006/p.len)continue;
    const d=Math.hypot(x-p.x-t*p.u,y-p.y-t*p.v);
    if(d<gap){gap=d;kind=p.type}
  }
  return kind;
}
const gauge={std:1435,ib:1668,met:1000,mixto:1668};
const mask={std:2,ib:1,met:4,mixto:3};
const voltage={'3kv':3000,'25kv':25000,no:0,other:1500};
function pieces(a){
  if(a.own){
    const outbound=a.own.out;
    const plan=a.own.service.plan;
    return (outbound?plan.segments:plan.segments.slice().reverse()).map(z=>({
      e:z.edge,reverse:outbound?z.reverse:!z.reverse,mode:z.mode,
      first:outbound?z.depart:plan.minutes-z.arrive,
      last:outbound?z.arrive:plan.minutes-z.depart
    }));
  }
  return a.calls.slice(0,-1).map((call,i)=>({e:call.edge,reverse:call.id===call.edge?.b,
    first:call.departure-a.start,last:a.calls[i+1].arrival-a.start}));
}
function modelProfile(route){
  const pk=route.profile.map(q=>q[0]);
  return x=>{
    const i=indexAt(pk,x),f=clamp((x-pk[i])/(pk[i+1]-pk[i]||1),0,1);
    return mix(route.profile[i][2],route.profile[i+1][2],f);
  };
}
export function normalizedProfile(rows,designed){
  // El MDT da el terreno, no la cota del carril. Entre las bocas o los
  // estribos se interpola la rasante y se limita el gradiente de las
  // aproximaciones. El proyecto del jugador ya contiene la cota del carril.
  for(let i=0;i<rows.length-1;i++){
    const type=rows[i][4];
    if(!type||designed.has(i))continue;
    let j=i+1;
    while(j<rows.length-1&&rows[j][4]===type&&!designed.has(j))j++;
    const a=rows[i],b=rows[j];
    for(let k=i+1;k<j;k++)rows[k][2]=mix(a[2],b[2],(rows[k][3]-a[3])/(b[3]-a[3]||1));
    i=j-1;
  }
  for(const dir of [1,-1]){
    for(let i=dir===1?1:rows.length-2;i>=0&&i<rows.length;i+=dir){
      if(designed.has(i))continue;
      const a=rows[i-dir],b=rows[i],dz=Math.abs(a[3]-b[3])*32;
      b[2]=clamp(b[2],a[2]-dz,a[2]+dz);
    }
  }
}
export async function itinerary(g,a,minute){
  if(!a?.calls?.length)return null;
  const list=pieces(a);
  if(!list.length||list.some(z=>!z.e||getGeometry(z.e).length<2))return null;
  const km=list.reduce((n,z)=>n+z.e.km,0);
  if(km<=0)return null;
  await g.atlas.painter.railDetails();
  const cells=structures(g.atlas.painter.rails);
  const byJob=new Map(g.s.jobs.filter(j=>j.route).map(j=>[j.id,j.route]));
  const puntos=[],designed=new Set(),tramos=[],pks=[0];
  const elapsed=minute-a.start-(a.delay||0);
  let from=0,pk=0;
  const previous=elapsed<0||elapsed>a.end-a.start;
  const step=Math.max(.033,km/46000);
  for(const {e,reverse,mode,first,last} of list){
    if(e.sameSite){pks.push(from);continue}
    const pts=getGeometry(e),cum=lengths(pts),geoKm=cum.at(-1),to=from+e.km;
    const job=byJob.get(e.custom)||g.cat.proposals?.[e.id];
    const known=job?.profile?.length>1?modelProfile(job):null;
    const at=n=>(e.offset||0)+(reverse?e.km-n:n);
    const position=n=>pointAt(pts,cum,(reverse?1-n/e.km:n/e.km)*geoKm);
    const n=Math.ceil(e.km/step),actions=new Set(Array.from({length:n+1},(_,i)=>e.km*i/n));
    for(const z of job?.structures||[]){
      for(const k of [z.from,z.to]){
        const d=reverse?e.km-k+(e.offset||0):k-(e.offset||0);
        if(d>0&&d<e.km)actions.add(d);
      }
    }
    const marks=[...actions].sort((a,b)=>a-b);
    if(puntos.length)puntos.pop();
    for(let i=0;i<marks.length;i++){
      const d=marks[i],next=marks[i+1]??d,mid=(next+d)*.5;
      if(next>d&&next-d<.000001&&i>0)continue;
      const p=position(d),xy=project(p);
      const h=known?known(at(d)):g.atlas.surface.raw(...xy);
      let type=0;
      if(known){
        designed.add(puntos.length);
        type=job.structures?.find(q=>at(mid)>=q.from&&at(mid)<q.to)?.type||0;
      }else if(d!==next){
        const [u,v]=project(position(next)),length=Math.hypot(u-xy[0],v-xy[1])||1;
        type=typeAt(cells,position(mid),[(u-xy[0])/length,(v-xy[1])/length],mask[e.g]);
      }
      puntos.push([p[0],p[1],Number.isFinite(h)?h:0,from+d,type]);
    }
    if(!previous&&elapsed>=first)pk=from+e.km*clamp((elapsed-first)/Math.max(.0001,last-first),0,1);
    tramos.push({desde:from,hasta:to,vias:e.tracks||(e.v>=200?2:1),ancho:gauge[mode]||gauge[e.g],tension:voltage[e.e],velocidad:e.v});
    pks.push(to);from=to;
  }
  normalizedProfile(puntos,designed);
  const paradas=a.calls.map((c,i)=>{
    const plan=g.cat.plan(c.id,g.s);
    return {pk:a.own?c.km:pks[i],nombre:g.cat.name(c.id,g.s),id:c.id,visitable:!!plan,
      plan:plan?.id||null,lon:plan?.lon,lat:plan?.lat,arrival:c.arrival,dep:c.departure};
  });
  const current=tramos.find(q=>q.hasta>pk)||tramos.at(-1);
  return {km,pk,puntos,paradas,tramos,vias:current.vias,ancho:current.ancho,tension:current.tension};
}
