// Geometría intermedia entre el mapa nacional y los detalles de la estación.
// Un vértice son x, y, z en metros del plano, un color sRGB y el orden de
// aparición. No se monta un motor de escenas o un material por edificio.
import {situarEnVia} from '../estaciones/playa.js';
import {stageTrains} from '../estaciones/fleet.js';
import {encaje} from '../estaciones/parejas.js';
import {railOffsets,rad,clamp} from '../estaciones/layout.js';
import {surfacePlan,streetLevel,portalClearance} from '../estaciones/subsuelo.js';
import {trazarCiudad,leerCiudad} from '../complementos/ciudad/index.js';
import {descomprime} from '../complementos/estaciones3d/lector.js';
import {file} from './geo.js';
import {reparte} from './turno-acceso.js';
import {atmosphere,solar} from '../estaciones/weather.js';

// Durante el vuelo el mapa adquiere la hora y la luz de la visita, incluso
// si la capa cartográfica del jugador está fijada en modo claro u oscuro.
export function sky(layout,board){
  const {daylight,gold,elevation,yaw}=solar(layout,board.minute,board.date,board.lighting);
  const {cloud,fog}=atmosphere(board),cover=clamp((cloud-.19)*1.13+fog*.32,0,1);
  const length=clamp(1/Math.tan(Math.max(elevation,.15)),.32,1.63)*daylight;
  return {night:1-daylight,warm:gold*(1-.76*cover),exposure:.803+.115*Math.sin(Math.max(0,elevation))-.034*cover,
    dx:-Math.sin(yaw)*length,dz:-Math.cos(yaw)*length};
}

const catalogs=new Map();
async function volume(id,signal,group='',phase){
  const root='red/atlas/volumenes/'+group;
  if(!catalogs.has(root))catalogs.set(root,fetch(file(root+'indice.json')).then(r=>{
    if(!r.ok)throw Error('No se pudo leer el índice de volúmenes');
    return r.json();
  }).catch(()=>{catalogs.delete(root);return {}}));
  const rows=await catalogs.get(root);
  if(phase&&rows[id+'-'+phase])id+='-'+phase;
  if(!rows[id]?.cara||signal.aborted)return;
  const r=await fetch(file(root+id+'.bin')+'?v='+rows[id].revision,{signal});
  if(!r.ok||signal.aborted)return;
  const datos=await descomprime(r);await reparte(signal);
  return outline(datos,rows[id].laminas);
}
// Hay edificios con sólo una planta de taller. La parte construida por el
// visor de forma procedural se superpone únicamente donde éste la utiliza.
export async function hull(id,signal,layout){
  const [main,extra]=await Promise.all([
    volume(layout?.modelo3d||id,signal).catch(()=>null),
    volume(id,signal,'fachadas/',layout?.fase).catch(()=>null)
  ]);
  if(signal.aborted)return;
  if(!extra)return main;
  if(!main)return extra;
  const vertices=new Float32Array(main.vertices.length+extra.vertices.length);
  const indices=new Uint32Array(main.indices.length+extra.indices.length);
  vertices.set(main.vertices);vertices.set(extra.vertices,main.vertices.length);
  indices.set(main.indices);
  const shift=main.vertices.length/5;
  for(let i=0;i<extra.indices.length;i++)indices[i+main.indices.length]=extra.indices[i]+shift;
  return {vertices,indices};
}
export const works=(layout,signal)=>layout.fase&&layout.piezas?.length?
  volume(layout.id+'-'+layout.fase,signal,'obras/'):Promise.resolve(null);

const shade=(color,k)=>((color>>16)*k|0)<<16|((color>>8&255)*k|0)<<8|((color&255)*k|0);
class Mesh {
  constructor(count=2000){
    this.vertices=new Float32Array(count*5);this.indices=new Uint32Array(count*2);
    this.n=0;this.length=0;
  }
  vertex(x,y,z,color,group){
    let i=this.n*5,v=this.vertices;
    if(i===v.length){this.vertices=new Float32Array(i*2);this.vertices.set(v);v=this.vertices}
    v[i++]=x;v[i++]=y;v[i++]=z;v[i++]=color;v[i]=group;
    return this.n++;
  }
  triangle(i,j,k){
    if(this.length+3>this.indices.length){
      const a=new Uint32Array(this.indices.length*2);a.set(this.indices);this.indices=a;
    }
    const a=this.indices;a[this.length++]=i;a[this.length++]=j;a[this.length++]=k;
  }
  panel(a,b,c,d,color,group){
    const i=this.vertex(...a,color,group);
    this.vertex(...b,color,group);this.vertex(...c,color,group);this.vertex(...d,color,group);
    this.triangle(i,i+1,i+2);this.triangle(i,i+2,i+3);
  }
  box(x,y,z,w,h,d,angle,color,group,wall=color){
    const c=Math.cos(angle),s=Math.sin(angle);
    const xyz=(u,v,t)=>[x+u*c+t*s,y+v,z+t*c-u*s];
    const side=v=>[xyz(-w*.5,v,-d*.5),xyz(w*.5,v,-d*.5),xyz(w*.5,v,d*.5),xyz(-w*.5,v,d*.5)];
    const top=side(h);
    this.panel(...top,color,group);
    if(h<.27)return;
    const base=side(0);
    for(let i=0;i<4;i++){
      const j=(i+1)%4;
      this.panel(base[i],base[j],top[j],top[i],shade(wall,[.77,.94,.84,.68][i]),group);
    }
  }
  finish(){
    return {vertices:this.vertices.subarray(0,this.n*5),indices:this.indices.subarray(0,this.length)};
  }
}

// IFV1 conserva las caras del modelo completo en pasos de 5 cm.
export function outline(buf,laminas=0){
  const h=new DataView(buf),n=h.getUint32(4,true);
  if(h.getUint32(0)!==0x49465631||buf.byteLength!==8+n*20)throw Error('Volumen de estación incompleto');
  const g=new Mesh(n*3);
  for(let i=0;i<n;i++){
    let j=8+i*20;
    const v=h.getUint16(j,true),color=((v>>11)*255/31|0)<<16|((v>>5&63)*255/63|0)<<8|((v&31)*255/31|0);
    let z=0,y=-100;
    for(let k=0;k<3;k++){
      j+=6;z+=h.getInt16(j,true)/60;y=Math.max(y,h.getInt16(j-2,true)/20);
    }
    const order=4+clamp(.19+z/1600+y/75,0,.81);
    const start=10+i*20;
    // Reflejo del cielo en la chapa. Se interpola entre los
    // bordes medidos del paño, igual en las dos caras de cada rectángulo.
    let x0,x1,z0,z1,roll=0;
    if(i>=n-laminas){
      const x=[0,6,12].map(k=>h.getInt16(start+k,true));
      const z=[4,10,16].map(k=>h.getInt16(start+k,true));
      x0=Math.min(...x);x1=Math.max(...x);z0=Math.min(...z);z1=Math.max(...z);
      if(x0!==x1&&z1!==z0)roll=.89+.041*Math.cos((z0+z1)*.063+(x0+x1)*.22);
    }
    for(let k=0;k<3;k++){
      const t=start+k*6,x=h.getInt16(t,true),z=h.getInt16(t+4,true);
      const shine=roll&&roll+.46*(x-x0)/(x1-x0)+.073*(z-z0)/(z1-z0);
      const paint=roll?shade(color,Math.min(shine,255/Math.max(color>>16,color>>8&255,color&255,1))):color;
      g.vertex(x/20,h.getInt16(t+2,true)/20,z/20,paint,order);
    }
    g.triangle(i*3,i*3+1,i*3+2);
  }
  return g.finish();
}

export async function blocks(layout,relieve,compact,signal,share=false){
  const capa=await relieve||await leerCiudad(layout,signal);
  const buf=await trazarCiudad(capa,{layout,look:{software:compact},signal,compartir:true,excluir:portalClearance(layout),turno:reparte});
  if(!buf||signal.aborted)return;
  await reparte(signal);
  if(signal.aborted)return;
  const {p,color,bloque}=buf,floor=streetLevel(layout);
  const {x:ox,z:oz}=layout.bounds,vertices=new Float32Array(p.length/3*5);
  const radius=compact?438:790;
  const srgb=Uint8Array.from({length:256},(_,i)=>Math.round(255*Math.pow(i/255,.455)));
  for(let i=0,j=0,k=0;i<p.length;i+=3,j+=4,k+=5){
    const x=bloque[j]-ox,z=bloque[j+1]-oz;
    // Una misma manzana siempre asciende entera, incluidos sus patios.
    // El desfase se extingue en el borde, donde se funde con la planta.
    const d=Math.sqrt(x*x+z*z)/radius;
    const order=3+clamp(d+.126*(1-d)*Math.sin(.53*x+.6*z),.01,.999);
    vertices[k]=p[i];vertices[k+1]=floor+p[i+1];vertices[k+2]=p[i+2];
    vertices[k+3]=srgb[color[j]]<<16|srgb[color[j+1]]<<8|srgb[color[j+2]];
    vertices[k+4]=order;
  }
  const block={vertices,indices:buf.index,count:buf.contador};
  if(share)block.buf=buf;
  return block;
}

// La posición y el porte se calculan con el mismo código que usa la visita.
// Durante el vuelo basta una copa ligera, sin hojas, ramas ni texturas.
export async function grove(layout,relieve,compact,signal,date){
  const {situarArbolado,epocaDe}=await import('../complementos/jardin/calle.js');
  await reparte(signal);
  if(signal.aborted)return;
  const view=await situarArbolado({layout,look:{software:compact},relieve,compartir:true,excluir:portalClearance(layout),signal});
  if(!view||signal.aborted)return;
  const g=crowns(view.puntos,layout.bounds,streetLevel(layout),epocaDe(date));
  return {...g,count:view.puntos.length,measured:view.medidos};
}

export function crowns(points,bounds,ground,season){
  const g=new Mesh(Math.max(8,points.length*8)),sides=6;
  for(const {x,z,alto,especie} of points){
    const h=clamp(alto||7,1.4,22);
    const leaf=especie==='platano'||especie==='tilo';
    const bare=leaf&&season==='invierno',autumn=leaf&&season==='otono';
    const radius=especie==='cipres'?h*.105:especie==='datilera'?Math.min(3.1,h*.27):
      especie==='arbusto'?h*.63:clamp(h*(bare?.178:.326),.64,4.7);
    const base=especie==='cipres'||especie==='arbusto'?.08:especie==='datilera'?.73:.32;
    const k=7+clamp(.00102*Math.hypot(x-bounds.x,z-bounds.z)+.12*Math.sin(.53*x+.6*z),.01,.92);
    const tip=bare?0x8e836a:autumn?0xbd8b46:season==='primavera'?0x88aa65:0x68884e;
    const mid=bare?0x71664f:autumn?0x967243:0x54733f;
    const top=g.vertex(x,ground+h,z,tip,k),bottom=g.vertex(x,ground+h*base,z,0x35442d,k);
    for(let i=0;i<sides;i++){
      const a=i*Math.PI*2/sides+x+z;
      g.vertex(x+Math.cos(a)*radius,ground+h*(.5+.5*base),z+Math.sin(a)*radius,mid,k);
      const p=bottom+i+1,q=bottom+1+(i+1)%sides;
      g.triangle(top,p,q);g.triangle(bottom,q,p);
    }
  }
  return g.finish();
}

// Los polígonos están en decímetros en playa.v y las vías del plano en
// metros. El ancho mixto conserva su tercer carril. Ningún túnel se extruye.
export function yard(layout,lines=layout.playa){
  const g=new Mesh(8500),floor=streetLevel(layout);
  const path=(p,track,y,old)=>{
    let a,b;
    const offsets=old?[]:railOffsets(track);
    for(let i=0;i<p.length;i+=2){
      const j=Math.max(0,i-2),k=Math.min(i+2,p.length-2);
      const dx=p[k]-p[j],dz=p[k+1]-p[j+1],len=Math.hypot(dx,dz)||1;
      a=b;
      b=(t,h)=>[p[i]+t*dz/len,y+h,p[i+1]-t*dx/len];
      if(!a)continue;
      const strip=(x,w,h,color)=>g.panel(a(x-w,h),a(x+w,h),b(x+w,h),b(x-w,h),color,1);
      const elevated=y-floor>2;
      if(elevated){
        for(const t of [-2.32,2.32])g.panel(a(t,-2),a(t,-.91),b(t,-.91),b(t,-2),0x837c70,1);
      }
      strip(0,old?2.32:1.88,-.925,old?0xb7af97:0x807d77);
      if(!old)strip(0,1.51,-.814,0x605e5a);
      for(const x of offsets)strip(x,.2,-.681,0x353639);
    }
  };
  const above=layout.tracks.filter(t=>t.y>=floor-.3);
  for(const v of lines?.v||[]){
    const y=layout.byId.get(v.l)?.y??floor+1.025;
    if(v.b||y<floor-.3)continue;
    path(v.p.map(n=>n*.1),{gauges:v.g},y,v.o);
  }
  for(const t of above)path([t.x,t.z0,t.x,t.z1],t,t.y,t.historical);
  const sy=above.find(t=>lines?.v?.some(v=>!v.b&&v.l===t.level))?.y??floor+1.025;
  for(const [x0,x1,z] of lines?.c||[]){
    for(const x of [x0,x1])g.box(x,sy-.9,z,.38,8,.38,0,0x828580,1);
    g.box((x0+x1)/2,sy+6.84,z,x1-x0,.5,.5,0,0x747873,1);
  }
  for(const [x,z,r,l] of lines?.t||[])if(!l)g.box(x,sy-.68,z,2.46,1.16,.32,rad(r),0xa54635,1);
  for(const [x,z,r,l] of lines?.s||[])if(!l){
    const yaw=rad(r),u=x+1.95*Math.cos(yaw),v=z-1.95*Math.sin(yaw);
    g.box(u,sy-.89,v,.27,3.54,.27,yaw,0x6d747a,1);
    g.box(u,sy+2.17,v,.48,1.15,.22,yaw,0x17191b,1);
    g.box(u-.17*Math.sin(yaw),sy+2.98,v-.17*Math.cos(yaw),.34,.34,.19,yaw,0xe0251b,6);
  }
  for(const a of layout.platforms){
    if(a.y<floor-.3)continue;
    const angle=rad(a.angle),c=Math.cos(angle),s=Math.sin(angle);
    g.box(a.x,a.y-.91,a.z,a.w,.91,a.d,angle,0xd1cabc,2,0xa69f94);
    for(const side of [-1,1]){
      const x=side*(a.w*.5-.52);
      g.box(a.x+x*c,a.y+.025,a.z-x*s,.33,.06,a.d,angle,0xecc270,2);
    }
  }
  return g.finish();
}

// Edificios sin malla de taller. La huella, la altura y el giro proceden siempre
// del plano. Los accesos de las estaciones subterráneas quedan en la calle.
export function massing(layout){
  const g=new Mesh(),{street,portals}=surfacePlan(layout);
  for(const p of portals)g.box(p.x,street,p.z,p.w||5,2.7,p.d||3,rad(p.angle),0x59818c,4);
  for(const r of [...layout.halls,...layout.roofs]){
    if(r.y<street-.3)continue;
    const angle=rad(r.angle),historic=/historic|classic|brick|toledo/.test(r.style);
    const order=4+clamp(.24+r.z/1900+(r.y+r.h)/83,.01,.79);
    const roof=layout.roofs.includes(r),eave=r.y+r.h,glass=historic?0xbf9270:0x73949a;
    const panel=(z,w,d,y,h,color,wall=color,step=0)=>
      g.box(r.x+z*Math.sin(angle),y,r.z+z*Math.cos(angle),w,h,d,angle,color,order+step,wall);
    if(!roof){
      panel(0,r.w,r.d,r.y-.15,r.h,0xc0bbb0,glass);
      panel(0,r.w+.5,r.d+.5,r.y,.78,0xb4ada2,0xb4ada2);
      for(let y=r.y+3.9;y<eave-.1;y+=4.2)panel(0,r.w+.32,r.d+.32,y,.43,0xc4bfb4,0xc4bfb4);
    }
    panel(0,r.w+.82,r.d+.72,eave,.67,historic?0xab7255:roof?0xd4d3c8:0xbdb7a6,0x9b988f,.06);
    const n=clamp(Math.round(r.d/12),1,38);
    for(let i=0;i<n;i++){
      const z=r.d*((i+.5)/n-.5);
      if(roof){
        for(const x of [-1,1]){
          const u=x*r.w*.33;
          g.box(r.x+u*Math.cos(angle)+z*Math.sin(angle),r.y,r.z-u*Math.sin(angle)+z*Math.cos(angle),.47,r.h,.47,angle,0x858984,order);
        }
      }
      panel(z,r.w*.94,Math.min(2.45,r.d*.09),eave+.65,.28,0x829c9e,0x849090,.08);
    }
  }
  return g.finish();
}

// Cada extremo de un coche se proyecta sobre su ruta, también en las agujas.
// El material, longitud, vía y sentido salen de la misma escena que la visita.
export function stock(layout,rows,minute,date,limit){
  const g=new Mesh(),street=streetLevel(layout);
  for(const item of stageTrains(layout,rows,minute,date,limit)){
    if(item.track.y<street-.3)continue;
    const {v,count}=item.stock,{track,y}=item;
    let at=item.z;
    const body=parseInt(v.enamel.slice(1),16),band=parseInt(v.band.slice(1),16);
    for(let i=0;i<count;i++){
      const cab=i===0||i===count-1&&!v.single,d=cab?v.head:v.car;
      const a=situarEnVia(track,at,{}),b=situarEnVia(track,at+d,{});
      const angle=Math.atan2(b.x-a.x,b.z-a.z);
      const x=(a.x+b.x)*.5+(item.x-track.x),z=(a.z+b.z)*.5;
      const l=Math.max(2,Math.hypot(b.x-a.x,b.z-a.z)-.23);
      const h=v.height,w=v.width;
      const box=(dy,width,H,length,tint,shift=0)=>g.box(x+shift*Math.sin(angle),y+dy,z+shift*Math.cos(angle),width,H,length,angle,tint,tint===0x31434b?5.5:5);
      box(.02,w-.27,.59,l-.6,0x343437);
      box(.55,w,h-.95,l,body);
      box(.97,w+.06,.47,l,band);
      box(h*.5,w+.08,.82,l-.6,0x31434b);
      box(h-.42,w-.39,.4,l-.55,body);
      box(h-.02,w*.59,.23,l*.45,0x7d8489);
      if(cab)box(h-.37,w*.8,.4,1.32,0x2d3e48,(i===0?-1:1)*(l*.5-1.6));
      at+=d+.32;
    }
  }
  return g.finish();
}

export function paired(layout,other,model,works){
  const q=encaje(layout,other);
  // El conjunto comparte las vías de escape. De la segunda ficha se
  // añaden únicamente los ejes interiores, las plataformas y su edificio.
  const pieces=[model||massing(other),yard(other,null)];
  if(works)pieces.push(works);
  const data=new Mesh(pieces.reduce((n,p)=>n+p.vertices.length/5,1));
  for(const {vertices,indices} of pieces){
    const base=data.n;
    for(let i=0;i<vertices.length;i+=5){
      const [x,z]=q.pasa(vertices[i],vertices[i+2]);
      data.vertex(x,vertices[i+1]+q.y,z,vertices[i+3],vertices[i+4]);
    }
    for(let i=0;i<indices.length;i+=3)data.triangle(base+indices[i],base+indices[i+1],base+indices[i+2]);
  }
  return data.finish();
}
