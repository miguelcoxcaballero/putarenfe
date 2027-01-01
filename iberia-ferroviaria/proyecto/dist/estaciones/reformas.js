import {previewSecurity} from './seguridad.js';
import {rad,clamp} from './layout.js';

// Medidas en metros, importes de juego en euros por módulo, metro o m².
export const tools={
  wall:['Tabique',4,.18,380,'#e1e5df','line'],
  window:['Ventanal',4,.14,910,'#9bdef4','line'],
  door:['Paso libre',2,.27,970,'#c7c9bd'],
  tile:['Terrazo',5,4,91,'#b8b8b3','area'],
  stone:['Pizarra',5,4,155,'#626f76','area'],
  wood:['Roble',5,4,125,'#bd9467','area'],
  seat:['Asientos',2.2,.72,1600,'#e99760'],
  planter:['Jardinera',1.8,.74,425,'#95c678'],
  board:['Salidas',3.24,.5,8400,'#5aabe8'],
  clock:['Reloj',.85,.4,750,'#e8dbc1'],
  dispenser:['Billetes',.9,.86,14800,'#b083ae'],
  bin:['Papelera',.47,.47,245,'#a2b3b0'],
  rope:['Cinta de fila',3,.34,92,'#de918c','line'],
  secure:['Zona segura',8,6,6,'#68dcc1','area'],
  public:['Zona pública',8,6,2,'#b9bec5','area'],
  check:['Escáner RX',3.2,5,129000,'#fcc96a'],
  exit:['Salida automática',3.2,1.05,29500,'#76edcf']
};
export const isZone=k=>k==='secure'||k==='public';
export const isGate=k=>k==='check'||k==='exit';
export const isFloor=k=>tools[k]?.[5]==='area'&&!isZone(k);
export const empty=()=>({items:[],removed:[]});
export function local(r,p){
  const c=Math.cos(rad(r.angle||0)),s=Math.sin(rad(r.angle||0)),x=p.x-r.x,z=p.z-r.z;
  return {x:x*c-z*s,z:x*s+z*c};
}
export function hit(r,p,pad=0){
  const q=local(r,p);
  return Math.abs(q.x)<=r.w*.5+pad&&Math.abs(q.z)<=r.d*.5+pad;
}
export function clean(layout,save){
  const ans=empty(),seen=new Set();
  for(const a of Array.isArray(save?.items)?save.items.slice(0,320):[]){
    if(!a||!Object.hasOwn(tools,a.kind)||!layout.byId.has(a.level)||![a.x,a.z,a.w,a.d,a.angle].every(Number.isFinite)||
      !/^[a-z0-9_-]{1,40}$/i.test(a.id)||typeof a.id!=='string'||seen.has(a.id)||!hit(layout.bounds,a,12))continue;
    const {id,kind,level,x,z,angle}=a,[,w,d,,,form]=tools[kind];
    ans.items.push({id,kind,level,x,z,w:form?clamp(a.w,.4,180):w,d:form==='area'?clamp(a.d,.4,180):d,angle:angle%360});
    seen.add(id);
  }
  ans.removed=[...new Set(Array.isArray(save?.removed)?save.removed:[])].filter(x=>typeof x==='string'&&/^(check|exit|seat|dispenser|bin):[\w-]+:\d+$/.test(x)).slice(0,160);
  return ans;
}
export function securityEdits(data){
  const plan={removed:data.removed,zones:[],checks:[],exits:[],solids:[]};
  for(const r of builtPieces(data.items)){
    const k=r.kind;
    if(isZone(k))plan.zones.push({...r,secure:k==='secure'});
    else if(isGate(k))plan[k+'s'].push(r);
    else if(!isFloor(k)&&k!=='door')plan.solids.push(r);
  }
  return plan;
}
export const preview=(layout,draft)=>previewSecurity(layout,securityEdits(draft));
export function cost(r){
  const [,,,price,,form]=tools[r.kind];
  return Math.round(price*(form==='area'?r.w*r.d:form==='line'?r.w:1));
}
export function bill(before,after){
  const original=new Map(before.items.map(a=>[a.id,a]));
  let price=0;
  for(const a of after.items){
    const b=original.get(a.id);
    price+=!b?cost(a):JSON.stringify(a)===JSON.stringify(b)?0:Math.round(.1*cost(a))+Math.max(0,cost(a)-cost(b));
    original.delete(a.id);
  }
  for(const a of original.values())price+=Math.round(.08*cost(a));
  for(const id of after.removed)if(!before.removed.includes(id)){
    const kind=id.split(':')[0];
    price+=isGate(kind)?650:Math.round(.08*tools[kind][3]);
  }
  return price;
}
export function fitGate(r,borders,canPlace=()=>true){
  let nearest=3.25,out=r;
  for(const e of borders){
    if(e.kind!=='glass'&&e.kind!=='wall')continue;
    const dx=e.b.x-e.a.x,dz=e.b.z-e.a.z,n=Math.hypot(dx,dz);
    if(n<r.w-.06)continue;
    const t=clamp(((r.x-e.a.x)*dx+(r.z-e.a.z)*dz)/(n*n),r.w*.5/n,1-r.w*.5/n);
    const x=e.a.x+t*dx,z=e.a.z+t*dz,d=Math.hypot(x-r.x,z-r.z);
    if(d>nearest)continue;
    for(const delta of [0,.5,-.5,1,-1,1.5,-1.5,2,-2,2.5,-2.5,3,-3]){
      const left=t*n+delta;
      if(left<r.w*.5-1e-4||n-left<r.w*.5-1e-4)continue;
      const q={...r,x:x+dx*delta/n,z:z+dz*delta/n,angle:(e.angle+(r.kind==='exit'?180:0))%360};
      const gap=Math.hypot(q.x-r.x,q.z-r.z);
      if(gap<nearest&&(e.kind==='wall'||canPlace(q))){nearest=gap;out=q}
    }
  }
  return out;
}

// El dintel y las jambas se apoyan en el tabique. Se conserva la pieza entera
// en el guardado para recuperar el tramo si la puerta se traslada o retira.
export function fitDoor(r,items){
  let nearest=.85,out=r;
  for(const a of items){
    if(a.level!==r.level||!['wall','window'].includes(a.kind)||a.w<r.w)continue;
    const {x,z}=local(a,r);
    if(Math.abs(x)>a.w*.5||Math.abs(z)>=nearest)continue;
    const t=clamp(x,(r.w-a.w)/2,(a.w-r.w)/2);
    nearest=Math.abs(z);
    out={...r,x:a.x+t*Math.cos(rad(a.angle)),z:a.z-t*Math.sin(rad(a.angle)),angle:a.angle};
  }
  return out;
}
export function builtPieces(items){
  const openings=items.filter(a=>a.kind==='door'||isGate(a.kind));
  if(!openings.length)return items;
  return items.flatMap(a=>{
    if(!['wall','window'].includes(a.kind))return a;
    let spans=[[-a.w/2,a.w/2]];
    for(const door of openings){
      if(a.level!==door.level||Math.abs(Math.sin(rad(door.angle-a.angle)))>.005)continue;
      const {x,z}=local(a,door);
      if(Math.abs(z)>.16)continue;
      spans=spans.flatMap(([l,r])=>[[l,Math.min(x-door.w/2,r)],[Math.max(l,x+door.w/2),r]].filter(([u,v])=>v-u>.015));
    }
    return spans.map(([l,r])=>({...a,w:r-l,x:a.x+(l+r)/2*Math.cos(rad(a.angle)),z:a.z-(l+r)/2*Math.sin(rad(a.angle))}));
  });
}

// Sustrae las losas de la huella de la pieza. Comprobar solo sus esquinas
// permitiría construir sobre las vías entre dos andenes o sobre un hueco.
function vertices(r){
  const c=Math.cos(rad(r.angle||0)),s=Math.sin(rad(r.angle||0));
  return [[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>({
    x:r.x+(c*u*r.w+s*v*r.d)/2,z:r.z+(c*v*r.d-s*u*r.w)/2
  }));
}
function splitPolygon(poly,plane){
  const inside=[],outside=[];
  let last=poly.at(-1),d=plane(last);
  for(const p of poly){
    const t=plane(p);
    if((d<=0)!==(t<=0)){
      const f=d/(d-t),cut={x:last.x+f*(p.x-last.x),z:last.z+f*(p.z-last.z)};
      inside.push(cut);outside.push(cut);
    }
    (t<=0?inside:outside).push(p);d=t;last=p;
  }
  return [inside,outside];
}
function size(poly){
  let a=0;
  for(let i=0;i<poly.length;i++){
    const p=poly[i],q=poly[(i+1)%poly.length];
    a+=p.x*q.z-p.z*q.x;
  }
  return Math.abs(a/2);
}
function clip(poly,r,pad,remaining){
  const c=Math.cos(rad(r.angle||0)),s=Math.sin(rad(r.angle||0));
  const planes=[[c,-s,r.w],[-c,s,r.w],[s,c,r.d],[-s,-c,r.d]];
  let section=poly;
  const parts=[];
  for(const [u,v,width] of planes){
    const [inside,outside]=splitPolygon(section,p=>(p.x-r.x)*u+(p.z-r.z)*v-width/2-pad);
    if(!inside.length){if(remaining)remaining.push(poly);return []}
    section=inside;
    if(outside.length&&remaining)parts.push(outside);
  }
  if(remaining)for(const part of parts)if(size(part)>1e-5)remaining.push(part);
  return section;
}
export function placementProblem(level,r,occupied=[],skip=null){
  if(!r||isZone(r.kind)||isGate(r.kind))return '';
  const shape=vertices(r);
  let uncovered=[shape];
  for(const slab of [...level.halls,...level.platforms,...level.aprons||[]]){
    if(slab.style==='sants-hotel')continue;
    const pending=[];
    for(const poly of uncovered){
      clip(poly,slab,.06,pending);
    }
    uncovered=pending;
    if(!pending.length)break;
  }
  if(uncovered.length)return 'La pieza debe quedar sobre el suelo de esta planta.';
  for(const f of level.features||[]){
    if(['stairs','escalator','lift'].includes(f.kind)&&size(clip(shape,f,-.04))>.015)
      return 'Deja libre el acceso entre plantas.';
  }
  // Las paredes pueden unirse o cruzarse. Un asiento nunca comparte
  // espacio con otro mueble, un tabique o una cincha de fila.
  if(!isFloor(r.kind)&&!['wall','door','window'].includes(r.kind)){
    for(const obj of occupied){
      if((obj.id&&(obj.id===r.id||obj.id===skip))||obj.level!==r.level||isZone(obj.kind)||isFloor(obj.kind))continue;
      if(r.kind==='rope'&&obj.kind==='rope')continue;
      if(size(clip(shape,obj,-.025))>.008)return 'Ya hay una pieza en este espacio.';
    }
  }
  return '';
}
