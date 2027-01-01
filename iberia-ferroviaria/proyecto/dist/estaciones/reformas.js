import {previewSecurity} from './seguridad.js';
import {rad,clamp} from './layout.js';
import {PASO} from './salas.js';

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
  mural:['Tele de pared',.97,.08,2600,'#6fb3e0'],
  vertical:['Pantalla vertical',.95,.24,3900,'#6fb3e0'],
  monitor:['Tele colgada',1.26,.3,3100,'#6fb3e0'],
  banco:['Banco de andén',2.12,.58,980,'#c9a27c'],
  retardies:['Billetes Retardies',.9,.8,13900,'#e58a3c'],
  info:['Información',2.04,.77,9200,'#a3b7c9'],
  embarque:['Mostrador de embarque',2.04,.77,8600,'#a3b7c9'],
  bolardo:['Bolardo',.18,.18,160,'#9aa4a8'],
  panel:['Panel LED',2.34,.3,2400,'#e9912a'],
  check:['Escáner RX',3.2,5,129000,'#fcc96a'],
  exit:['Salida automática',3.2,1.05,29500,'#76edcf']
};
export const isZone=k=>k==='secure'||k==='public';
export const isGate=k=>k==='check'||k==='exit';
export const isFloor=k=>tools[k]?.[5]==='area'&&!isZone(k);
// Lo que cuelga del techo o de la pared no estorba al paso.
export const isHung=k=>k==='mural'||k==='monitor'||k==='panel';
export const empty=()=>({items:[],removed:[]});
export function local(r,p){
  const c=Math.cos(rad(r.angle||0)),s=Math.sin(rad(r.angle||0)),x=p.x-r.x,z=p.z-r.z;
  return {x:x*c-z*s,z:x*s+z*c};
}
export function hit(r,p,pad=0){
  const q=local(r,p);
  return Math.abs(q.x)<=r.w*.5+pad&&Math.abs(q.z)<=r.d*.5+pad;
}
const entero=v=>Number.isInteger(v)&&Math.abs(v)<4e5;
const sanas=new WeakSet();
// Celdas de una sala llena: cuatro enteros por rectángulo, en pasos de 25 cm.
function celdas(a){
  if(!Array.isArray(a)||a.length%4||a.length>9600)return false;
  if(!sanas.has(a)){if(!a.every(entero))return false;sanas.add(a)}
  return true;
}
const areaDe=c=>{let n=0;for(let i=0;i<c.length;i+=4)n+=c[i+2]*c[i+3];return n*PASO*PASO};
export const PINTAR=118,RESTAURAR=34;               // euros por metro cuadrado de pavimento
// Suelos pintados: [{level,suelo,ret:[x,z,ancho,fondo,giro],t:[columna,fila,cuántas…]}].
function pintados(layout,lista){
  const r=[];
  for(const p of Array.isArray(lista)?lista.slice(0,240):[]){
    if(!p||!layout.byId.has(p.level)||!/^[\w-]{2,48}$/.test(p.suelo||'')||!Array.isArray(p.ret)||p.ret.length!==5||!p.ret.every(Number.isFinite)||
      !(p.ret[2]>.1&&p.ret[2]<4&&p.ret[3]>.1&&p.ret[3]<4)||!Array.isArray(p.t)||!p.t.length||p.t.length%3||p.t.length>36000)continue;
    if(!sanas.has(p.t)){if(!p.t.every(entero))continue;sanas.add(p.t)}
    r.push({level:p.level,suelo:p.suelo,ret:p.ret,t:p.t});
  }
  return r;
}
export function clean(layout,save){
  const ans=empty(),seen=new Set();
  for(const a of Array.isArray(save?.items)?save.items.slice(0,320):[]){
    if(!a||!Object.hasOwn(tools,a.kind)||!layout.byId.has(a.level)||![a.x,a.z,a.w,a.d,a.angle].every(Number.isFinite)||
      !/^[a-z0-9_-]{1,40}$/i.test(a.id)||typeof a.id!=='string'||seen.has(a.id)||!hit(layout.bounds,a,12))continue;
    const {id,kind,level,x,z,angle}=a,[,w,d,,,form]=tools[kind];
    if(a.celdas){
      if(!isZone(kind)||!celdas(a.celdas)||!a.celdas.length||!celdas(a.abierto||[]))continue;
      ans.items.push({id,kind,level,x,z,w:a.w,d:a.d,angle:0,celdas:a.celdas,abierto:a.abierto||[]});seen.add(id);continue;
    }
    ans.items.push({id,kind,level,x,z,w:form?clamp(a.w,.4,180):w,d:form==='area'?clamp(a.d,.4,180):d,angle:angle%360});
    seen.add(id);
  }
  ans.removed=[...new Set(Array.isArray(save?.removed)?save.removed:[])].filter(x=>typeof x==='string'&&/^(check|exit|seat|dispenser|bin):[\w-]+:\d+$/.test(x)).slice(0,160);
  const suelos=pintados(layout,save?.suelos);if(suelos.length)ans.suelos=suelos;
  const pantallas=tipos(save?.pantallas);if(pantallas)ans.pantallas=pantallas;
  return ans;
}
// Cambio de pantallas de serie: {todas:'led'|'tele', una:{'x/y/z':'led'|'tele'}}.
const TIPO=new Set(['led','tele']);
function tipos(p){
  if(!p||typeof p!=='object')return null;
  const una={};let n=0;
  for(const [k,v] of Object.entries(p.una&&typeof p.una==='object'?p.una:{}))if(n<400&&TIPO.has(v)&&/^-?[\d.]{1,7}\/-?[\d.]{1,7}\/-?[\d.]{1,7}$/.test(k)){una[k]=v;n++}
  const todas=TIPO.has(p.todas)?p.todas:null;
  return todas||n?{...(todas?{todas}:{}),...(n?{una}:{})}:null;
}
export function securityEdits(data){
  const plan={removed:data.removed,zones:[],checks:[],exits:[],solids:[]};
  for(const r of builtPieces(data.items)){
    const k=r.kind;
    if(isZone(k))plan.zones.push({...r,secure:k==='secure'});
    else if(isGate(k))plan[k+'s'].push(r);
    else if(!isFloor(k)&&k!=='door'&&!isHung(k))plan.solids.push(r);
  }
  return plan;
}
export const preview=(layout,draft)=>previewSecurity(layout,securityEdits(draft));
export function cost(r){
  const [,,,price,,form]=tools[r.kind];
  return Math.round(price*(form==='area'?r.celdas?areaDe(r.celdas):r.w*r.d:form==='line'?r.w:1));
}
// Tramos de celdas ⇄ mapa de celdas pintadas.
export const celdasDe=suelos=>{
  const m=new Map();
  for(const p of suelos||[]){
    const k=p.level+'|'+p.ret.join();let q=m.get(k);if(!q)m.set(k,q={level:p.level,ret:p.ret,c:new Map()});
    for(let i=0;i<p.t.length;i+=3)for(let n=0;n<p.t[i+2];n++)q.c.set((p.t[i]+n)+'/'+p.t[i+1],p.suelo);
  }
  return m;
};
export function tramosDe(mapa){
  const r=[];
  for(const {level,ret,c} of mapa.values()){
    const por=new Map();
    for(const [k,s] of c){const [i,j]=k.split('/').map(Number);let f=por.get(s);if(!f)por.set(s,f=new Map());(f.get(j)||f.set(j,[]).get(j)).push(i)}
    for(const [suelo,filas] of por){
      const t=[];
      for(const [j,is] of [...filas].sort((a,b)=>a[0]-b[0])){is.sort((a,b)=>a-b);let a=is[0],n=1;for(let q=1;q<=is.length;q++)if(is[q]===a+n)n++;else{t.push(a,j,n);a=is[q];n=1}}
      r.push({level,suelo,ret,t});
    }
  }
  return r;
}
function pavimento(a,b){
  if(a===b)return 0;
  const x=celdasDe(a),y=celdasDe(b);let euros=0;
  for(const [k,q] of y){const o=x.get(k)?.c,m=q.ret[2]*q.ret[3];for(const [c,s] of q.c)if(o?.get(c)!==s)euros+=m*PINTAR}
  for(const [k,q] of x){const n=y.get(k)?.c,m=q.ret[2]*q.ret[3];for(const c of q.c.keys())if(!n?.has(c))euros+=m*RESTAURAR}
  return Math.round(euros);
}
export function bill(before,after){
  const original=new Map(before.items.map(a=>[a.id,a]));
  let price=pavimento(before.suelos,after.suelos);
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
  // La tele de pared se apoya en el muro, que puede quedar justo fuera de la losa.
  let uncovered=r.kind==='mural'?[]:[shape];
  if(r.kind==='mural'&&![...level.halls,...level.platforms].some(s=>hit(s,r,.9)))uncovered=[shape];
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
  if(isHung(r.kind))return '';
  for(const f of level.features||[]){
    if(['stairs','escalator','lift'].includes(f.kind)&&size(clip(shape,f,-.04))>.015)
      return 'Deja libre el acceso entre plantas.';
  }
  // Las paredes pueden unirse o cruzarse. Un asiento nunca comparte
  // espacio con otro mueble, un tabique o una cincha de fila.
  if(!isFloor(r.kind)&&!['wall','door','window'].includes(r.kind)){
    for(const obj of occupied){
      if((obj.id&&(obj.id===r.id||obj.id===skip))||obj.level!==r.level||isZone(obj.kind)||isFloor(obj.kind)||isHung(obj.kind))continue;
      if(r.kind==='rope'&&obj.kind==='rope')continue;
      if(size(clip(shape,obj,-.025))>.008)return 'Ya hay una pieza en este espacio.';
    }
  }
  return '';
}
