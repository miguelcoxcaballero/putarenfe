// Coordenadas en metros. Se respeta el origen del plano incluso cuando todos
// los vestíbulos están bajo la calle (varias estaciones del centro de Barcelona).
const covered=new Set(['slab','sants','atocha-cercanias','oviedo','logrono']);
const link=new Set(['lift','stairs','escalator']);
export function streetLevel(layout){
  const g=layout.byId.get('P0');
  if(!g)return layout.bottom<0?0:layout.bottom-1.025;
  return g.y-(g.tracks.length||g.platforms.length?1.025:.12);
}
export function trench(level){
  return level.y<0&&level.tracks.length>0&&!level.roofs.some(r=>covered.has(r.style));
}
function box(r,pad){
  const a=(r.angle||0)*Math.PI/180,c=Math.abs(Math.cos(a)),s=Math.abs(Math.sin(a));
  const w=(c*r.w+s*r.d)*.5+pad,d=(s*r.w+c*r.d)*.5+pad;
  return [r.x-w,r.x+w,r.z-d,r.z+d];
}
function bed(l,pad){
  const all=l.platforms.map(r=>box(r,pad));
  for(const t of l.tracks)all.push([t.x-2-pad,t.x+2+pad,t.z0-pad,t.z1+pad]);
  if(!all.length)return;
  return [Math.min(...all.map(a=>a[0])),Math.max(...all.map(a=>a[1])),
    Math.min(...all.map(a=>a[2])),Math.max(...all.map(a=>a[3]))];
}
export function excavation(l){
  const out=[...l.halls,...l.rooms,...l.roofs].filter(r=>r.w&&r.d).map(r=>box(r,1.4));
  const track=bed(l,2.1);
  if(track)out.push(track);
  for(const a of l.features)if(link.has(a.kind))out.push(box(a,1));
  return out.length?out:[box(l.bounds,1.5)];
}
export function surfacePlan(layout){
  const street=streetLevel(layout),holes=[],cuts=[],portals=[];
  for(const f of layout.features){
    const to=link.has(f.kind)&&layout.byId.get(f.to);
    if(to&&Math.min(f.y,to.y)<street-.3&&Math.max(f.y,to.y)>street)holes.push(box(f,.19));
    if(f.kind!=='entry'||f.y>=street-.45||layout.byId.has('P0'))continue;
    const h=layout.byId.get(f.level).halls.reduce((best,r)=>{
      const d=Math.hypot(Math.max(0,Math.abs(r.x-f.x)-r.w/2),Math.max(0,Math.abs(r.z-f.z)-r.d/2));
      return d<best.d?{r,d}:best;
    },{d:Infinity}).r;
    const lateral=h&&Math.abs(f.x-h.x)/h.w>Math.abs(f.z-h.z)/h.d;
    const angle=lateral?(f.x<h.x?-90:90):(h&&f.z<h.z?180:0);
    const a=angle*Math.PI/180,lift=Number.isFinite(f.streetLift)&&f.streetLift>=2;
    const d=lift?f.streetLift:(street-f.y)*1.91+1.6;
    const p={entry:f.name||"",fid:f.fid,lift,x:f.x+Math.sin(a)*d/2,z:f.z+Math.cos(a)*d/2,
      y:street,d,w:lift?f.w:Math.min(5,Math.max(3.2,f.w)),angle,drop:street-f.y};
    portals.push(p);holes.push(box(p,0));
  }
  for(const l of layout.levels.filter(trench)){
    const [x0,x1,z0,z1]=bed(l,1.25);
    let spans=[[z0,z1]];
    for(const h of layout.halls.filter(h=>h.y>street-.5)){
      const [a,b,c,d]=box(h,0);
      if(b<=x0||a>=x1)continue;
      spans=spans.flatMap(([n,f])=>[[n,Math.min(f,c)],[Math.max(n,d),f]].filter(([u,v])=>v-u>3));
    }
    for(const [a,b] of spans)if(b-a>6)cuts.push([x0,x1,a,b,l.y-1.025]);
  }
  return {street,holes:[...holes,...cuts],cuts,portals};
}

// Unión ortogonal. En cada franja, los límites que coinciden con la siguiente
// desaparecen. Así no se forman tabiques entre la caja de vías y las galerías.
export function contour(rects){
  const zs=[...new Set(rects.flatMap(r=>r.slice(2,4)))].sort((a,b)=>a-b);
  const edges=[],floor=[];
  let prev=[];
  function diff(a,b,z,side){
    for(let [x,x1] of a){
      for(const [u,v] of b){
        if(u>x)edges.push([x,z,Math.min(u,x1),z,side]);
        x=Math.max(x,v);if(x>=x1)break;
      }
      if(x<x1)edges.push([x,z,x1,z,side]);
    }
  }
  for(let i=0;i<zs.length;i++){
    const z=zs[i],end=zs[i+1],now=[];
    for(const [a,b] of rects.filter(r=>r[2]<=z&&r[3]>z).sort((a,b)=>a[0]-b[0])){
      const last=now.at(-1);
      if(last&&a<=last[1])last[1]=Math.max(last[1],b);
      else now.push([a,b]);
    }
    diff(now,prev,z,1);diff(prev,now,z,-1);
    for(const [a,b] of now){
      floor.push([a,b,z,end]);edges.push([a,z,a,end,1],[b,z,b,end,-1]);
    }
    prev=now;
  }
  return {edges,floor};
}

// Distancia libre desde el punto de mira hasta el primer muro en la dirección
// del ojo. Los descansillos pueden solaparse con la caja de andenes.
export function sectionTilt({x,y,z,range,yaw,tilt},street,rects){
  const rise=street+.18-y;
  if(rise<=0||!range||!rects?.length)return tilt;
  const dx=Math.sin(yaw),dz=Math.cos(yaw),spans=[];
  for(const [a,b,c,d] of rects){
    if((Math.abs(dx)<1e-8&&(x<a||x>b))||(Math.abs(dz)<1e-8&&(z<c||z>d)))continue;
    const u=Math.abs(dx)<1e-8?1e-9:dx,v=Math.abs(dz)<1e-8?1e-9:dz;
    const x0=(a-x)/u,x1=(b-x)/u,z0=(c-z)/v,z1=(d-z)/v;
    const start=Math.max(0,Math.min(x0,x1),Math.min(z0,z1));
    const end=Math.min(Math.max(x0,x1),Math.max(z0,z1));
    if(end>start)spans.push([start,end]);
  }
  let length=0;
  for(const [start,end] of spans.sort((a,b)=>a[0]-b[0])){
    if(start>length+.0001)break;
    length=Math.max(length,end);
  }
  if(!length||range<length-.52)return tilt;
  // Deja un margen para el remate de los muros y la perspectiva oblicua.
  return Math.max(tilt,Math.min(1.551,Math.atan2(rise,Math.max(.02,length*.73-.43))));
}

// Reserva la boca y su aproximación en el relieve de manzanas. La planta
// de la calle conserva el trazado real. Los accesos se alinean con los ejes
// locales y el volumen más cercano puede envolver la cámara incluso si el
// centroide del edificio queda fuera de la zona de viajeros.
export function portalClearance(layout){
  if(layout.byId.has('P0'))return;
  const {portals}=surfacePlan(layout);
  if(!portals.length)return;
  const intervals=portals.map(p=>{
    const a=p.angle*Math.PI/180;
    return box({...p,x:p.x+11.5*Math.sin(a),z:p.z+11.5*Math.cos(a),d:p.d+25,w:p.w+12},0);
  });
  return (x,z,ring)=>{
    let x0=x,x1=x,z0=z,z1=z;
    if(ring)for(const p of ring){
      x0=Math.min(x0,p.x);x1=Math.max(x1,p.x);z0=Math.min(z0,p.y);z1=Math.max(z1,p.y);
    }
    return intervals.some(([a,b,c,d])=>x1>=a&&x0<=b&&z1>=c&&z0<=d);
  };
}

// El recorte de la calle es para la vista de maqueta. Al pie del andén
// también hace falta una caja real hasta donde desaparece cada vía.
// Retirar vanos por franjas evita una cuadrícula de todos los cruces.
export function perforate(rectangles,gaps){
  let out=rectangles;
  for(const [a,b,n,f] of gaps){
    const keep=[];
    for(const r of out){
      const [x0,x1,z0,z1]=r;
      if(a>=x1||b<=x0||n>=z1||f<=z0){keep.push(r);continue}
      const u=Math.max(x0,a),v=Math.min(x1,b);
      if(u>x0)keep.push([x0,u,z0,z1]);
      if(v<x1)keep.push([v,x1,z0,z1]);
      if(n>z0)keep.push([u,v,z0,n]);
      if(f<z1)keep.push([u,v,f,z1]);
    }
    out=keep;
  }
  return out;
}

export function throughOpenings(layout,y){
  const gaps=[];
  for(const a of layout.features){
    if(!link.has(a.kind))continue;
    const dest=layout.byId.get(a.to);
    if(dest&&Math.min(a.y,dest.y)<y&&Math.max(a.y,dest.y)>=y)gaps.push(box(a,.13));
  }
  if(!layout.byId.has('P0')){
    for(const entrance of surfacePlan(layout).portals)
      if(y<entrance.y&&y>entrance.y-entrance.drop)gaps.push(box(entrance,.095));
  }
  return gaps;
}

// Plantas que de verdad cubren un recinto soterrado. Si la de encima solo lo pisa en una esquina
// (la pieza de conexión de Chamartín), el techo sigue a su altura y ahí se abre un hueco.
const cruza=([a,b,n,f],[u,v,k,l])=>Math.max(0,Math.min(b,v)-Math.max(a,u))*Math.max(0,Math.min(f,l)-Math.max(n,k));
const suelos=l=>[...l.halls,...l.platforms,...l.rooms,...l.tracks.map(t=>({x:t.x,z:(t.z0+t.z1)/2,w:4,d:t.z1-t.z0}))].filter(r=>r.w&&r.d).map(r=>box(r,0));
export function encima(layout,y,zonas){
  const total=zonas.reduce((s,[a,b,n,f])=>s+(b-a)*(f-n),0),tapan=[],pisan=[];
  for(const l of layout.levels){
    if(l.y<=y+.1)continue;
    const r=suelos(l),s=r.reduce((m,q)=>m+zonas.reduce((t,z)=>t+cruza(q,z),0),0);
    if(!r.length||s>total*.35||s<=0&&l.tracks.length)tapan.push(l.y);
    else if(s>0)pisan.push(...r.filter(q=>zonas.some(z=>cruza(q,z)>0)));
  }
  return {y:Math.min(Infinity,...tapan),pisan};
}
// Un hastial con los tramos que caen dentro de un hueco quitados.
function recorta([x,z,u,v,lado],huecos){
  const largo=x===u;let t=[[largo?z:x,largo?v:u]];
  for(const [a,b,n,f] of huecos){
    if(largo?x<a||x>b:z<n||z>f)continue;
    const [p,q]=largo?[n,f]:[a,b];
    t=t.flatMap(([i,j])=>[[i,Math.min(j,p)],[Math.max(i,q),j]].filter(([k,l])=>l-k>.01));
  }
  return t.map(([i,j])=>largo?[x,i,u,j,lado]:[i,z,j,v,lado]);
}
export function undergroundPlan(layout,level){
  const street=streetLevel(layout);
  if((!level.tracks.length&&!level.halls.length)||level.y>=street-.3||trench(level))return null;
  const sobre=level.tracks.length?{y:Math.min(Infinity,...layout.levels.filter(l=>l.y>level.y+.1).map(l=>l.y)),pisan:[]}
    :encima(layout,level.y,level.halls.map(h=>box(h,0)));
  const upper=Math.min(street,sobre.y),huecos=sobre.pisan.map(([a,b,n,f])=>[a-1.5,b+1.5,n-1.5,f+1.5]);
  const top=upper-.104,bottom=level.y-1.071;
  const {floor,edges:todos}=contour(excavation(level));
  const edges=huecos.length?todos.flatMap(e=>recorta(e,huecos)):todos;
  const gaps=[...throughOpenings(layout,top),...huecos];
  const ceiling=perforate(floor,gaps);
  const tubes=[];
  for(const t of level.tracks)for(const side of [-1,1]){
    if(side<0&&!t.through)continue;
    const end=side<0?t.z0:t.z1;
    const faces=edges.filter(([a,z,c,f,s])=>z===f&&s===-side&&a<t.x&&t.x<c&&side*(z-end)>=0);
    faces.sort((u,v)=>side*(u[1]-v[1]));
    if(faces.length)tubes.push({x:t.x,z:faces[0][1],end,side,gauge:(t.gauge||1668)*.0005});
  }
  return {top,bottom,floor,edges,ceiling,gaps,tubes};
}
