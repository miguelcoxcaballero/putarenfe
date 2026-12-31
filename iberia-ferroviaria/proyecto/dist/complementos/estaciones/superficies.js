// Ayudas de modelado para los edificios singulares. Complementan el Batch de
// estaciones/geometry.js: superficies curvas con normales suaves, muros con huecos
// reales, arcos con dovelas, cerchas, cornisas, tejados, letras corpóreas… Todo va a
// parar a las mismas mallas por material del Batch, sin llamadas de dibujo de más.
//
// Convenio: metros, Y arriba. En una fachada, x a lo largo, y en altura y +z hacia
// fuera, con el muro centrado en x = 0 y apoyado en y = 0. Úsalo con porCaras(…).
// `b` es siempre un Batch (base o cover). `mat` es un nombre de Look.mat o un material
// de acabado(look,…). La guía está en tools/complementos/GUIA.md.
import * as T from '../../estaciones/vendor/three.js';
import {colour,tone,blend,TAU} from '../../estaciones/geometry.js';
import {canvasOf} from '../../estaciones/materials.js';
import {seeded} from '../../estaciones/layout.js';
export {acabado,materialPropio,nombresAcabados,matiz} from './acabados.js';
export {T,colour,tone,blend,TAU};

const PI=Math.PI,BLANCO=0xffffff;
const v1=new T.Vector3(),v2=new T.Vector3(),v3=new T.Vector3(),nm=new T.Matrix4(),nm2=new T.Matrix4();
export const mezcla=(a,b,t)=>a+(b-a)*t;
export const acotar=(x,a,b)=>Math.max(a,Math.min(b,x));
// Reparte n tramos iguales entre a y b y llama a fn(centro, ancho, i, n).
export function tramos(a,b,n,fn){const w=(b-a)/n;for(let i=0;i<n;i++)fn(a+w*(i+.5),w,i,n)}
export function repartir(a,b,paso,fn,minimo=1){tramos(a,b,Math.max(minimo,Math.round((b-a)/paso)),fn)}

// ---------------------------------------------------------------- Mallas propias
// Sustituye en batch.surfaces la entrada de un material por otra que acepta además
// vértices con normal propia. Batch.finish() la recoge como si fuera suya.
class Malla{
  constructor(b,material,plano){this.b=b;this.material=material;this.plano=plano||null;this.p=[];this.n=[];this.u=[];this.c=[];this.i=[]}
  polygon(puntos,color,uv){
    if(!this.plano){
      // La clase original no se exporta: se obtiene la primera vez a través del propio Batch.
      const {b,material}=this,t=b.transform;
      b.surfaces.delete(material);b.transform=new T.Matrix4();
      try{b.panel(puntos,color,material,uv)}finally{b.transform=t}
      this.plano=b.surfaces.get(material);b.surfaces.set(material,this);
      return;
    }
    this.plano.polygon(puntos,color,uv);
  }
  get triangulos(){return this.i.length/3+(this.plano?.indices?.length||0)/3}
  build(){
    const g=new T.BufferGeometry(),q=this.plano?.build(),n0=this.p.length/3;
    const une=(propio,nombre,k)=>{
      const o=q?.attributes[nombre],a=new Float32Array(propio.length+(o?o.count*k:0));
      a.set(propio);if(o)for(let i=0;i<o.count*k;i++)a[propio.length+i]=o.array[i];
      g.setAttribute(nombre,new T.Float32BufferAttribute(a,k));
    };
    une(this.p,'position',3);une(this.n,'normal',3);une(this.u,'uv',2);une(this.c,'color',3);
    const idx=this.i.slice();
    if(q){const m=q.attributes.position.count,ix=q.index;for(let i=0,l=ix?ix.count:m;i<l;i++)idx.push(n0+(ix?ix.getX(i):i));q.dispose()}
    g.setIndex(idx);g.computeBoundingSphere();
    return g;
  }
}
export function mallaDe(b,mat='paint'){
  const m=b.look.mat(mat),s=b.surfaces.get(m);
  if(s instanceof Malla)return s;
  const n=new Malla(b,m,s);b.surfaces.set(m,n);
  return n;
}
// Triángulos pendientes de un Batch, para el presupuesto del banco.
export function contar(b){
  let t=0;
  for(const s of b.surfaces.values())t+=s instanceof Malla?s.triangulos:(s.indices?.length||0)/3;
  for(const {shape,data} of b.instances.values()){const g=b.look.geo(shape);t+=data.length/19*(g.index?g.index.count:g.attributes.position.count)/3}
  return t;
}
// Vuelca triángulos con normales en coordenadas locales del Batch.
function volcar(b,mat,P,N,U,C,I){
  const s=mallaDe(b,mat),k=s.p.length/3,m=b.transform,giro=m.determinant()<0;
  nm.copy(m).invert().transpose();
  for(let i=0;i<P.length;i++){
    v1.set(...P[i]).applyMatrix4(m);s.p.push(v1.x,v1.y,v1.z);
    v1.set(...N[i]).transformDirection(nm2.copy(nm).setPosition(0,0,0));s.n.push(v1.x,v1.y,v1.z);
    s.u.push(U[i][0],U[i][1]);
    const c=colour(Array.isArray(C)?C[i]:C);s.c.push(c.r,c.g,c.b);
  }
  for(let i=0;i<I.length;i+=3)giro?s.i.push(k+I[i],k+I[i+2],k+I[i+1]):s.i.push(k+I[i],k+I[i+1],k+I[i+2]);
}
const resta=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],suma=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k];
const vec=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const mod=a=>Math.hypot(...a),uni=a=>{const l=mod(a)||1;return [a[0]/l,a[1]/l,a[2]/l]};
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);

// Superficie a partir de una rejilla de puntos P[i][j]. Las normales se promedian entre
// caras vecinas salvo donde el quiebro pasa de `arista` grados: una sola función sirve
// para bóvedas suaves (180) y para molduras con cantos vivos (30). La cara buena mira
// hacia (P[i+1]-P[i]) × (P[i][j+1]-P[i][j]); `voltear` la invierte.
export function rejilla(b,P,{color=BLANCO,mat='paint',arista=180,cerradaU=false,cerradaV=false,voltear=false,uv=null,saltar=null}={}){
  const n=P.length,m=P[0].length,nu=cerradaU?n:n-1,nv=cerradaV?m:m-1;
  if(nu<1||nv<1)return;
  const at=(i,j)=>P[(i+n)%n][(j+m)%m];
  const cara=[];                       // normal de cada celda, ponderada por área
  for(let i=0;i<nu;i++){cara.push([]);for(let j=0;j<nv;j++)cara[i].push(vec(resta(at(i+1,j+1),at(i,j)),resta(at(i,j+1),at(i+1,j))).map(x=>voltear?-x:x))}
  // Longitudes acumuladas: UV en metros sin estirar.
  let S=uv?null:[0],V=uv?null:[0];
  if(!uv){
    for(let i=1;i<=nu;i++){let s=0;for(let j=0;j<m;j++)s+=dist(at(i,j),at(i-1,j));S.push(S[i-1]+s/m)}
    for(let j=1;j<=nv;j++){let s=0;for(let i=0;i<n;i++)s+=dist(at(i,j),at(i,j-1));V.push(V[j-1]+s/n)}
  }
  const UV=(i,j)=>uv?uv(i/nu,j/nv,at(i,j),i,j):[S[i],V[j]];
  const col=typeof color==='function'?(i,j)=>color(i/nu,j/nv,at(i,j),i,j):()=>color;
  const vecinas=(i,j)=>{const r=[];for(const a of [i-1,i])for(const c of [j-1,j]){
    const p=cerradaU?(a+nu)%nu:a,q=cerradaV?(c+nv)%nv:c;if(p>=0&&p<nu&&q>=0&&q<nv)r.push(cara[p][q])}return r};
  const PP=[],N=[],U=[],C=[],I=[];
  if(arista>=180&&!saltar){
    for(let i=0;i<=nu;i++)for(let j=0;j<=nv;j++){
      let s=[0,0,0];for(const c of vecinas(i,j))s=suma(s,c);
      PP.push(at(i,j));N.push(uni(s));U.push(UV(i,j));C.push(col(i,j));
    }
    const w=nv+1;
    for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){
      const a=i*w+j,k=[a,a+w,a+w+1,a+1];
      if(voltear)k.reverse();
      I.push(k[0],k[1],k[2],k[0],k[2],k[3]);
    }
  }else{
    const lim=Math.cos(Math.min(arista,179.9)*PI/180);
    for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){
      if(saltar?.(i,j))continue;
      const f=uni(cara[i][j]),k=PP.length;
      if(!mod(cara[i][j]))continue;
      for(const [x,y] of [[i,j],[i+1,j],[i+1,j+1],[i,j+1]]){
        let s=[0,0,0];for(const c of vecinas(x,y)){const u=uni(c);if(u[0]*f[0]+u[1]*f[1]+u[2]*f[2]>=lim-1e-6)s=suma(s,c)}
        PP.push(at(x,y));N.push(uni(s));U.push(UV(x,y));C.push(col(x,y));
      }
      voltear?I.push(k,k+2,k+1,k,k+3,k+2):I.push(k,k+1,k+2,k,k+2,k+3);
    }
  }
  volcar(b,mat,PP,N,U,C,I);
}
// Superficie paramétrica f(u,v) → [x,y,z]. Con `grosor` se cierra como una lámina.
export function superficie(b,f,{nu=24,nv=12,u=[0,1],v=[0,1],grosor=0,colorInt,...o}={}){
  const P=[];
  for(let i=0;i<=nu;i++){P.push([]);for(let j=0;j<=nv;j++)P[i].push(f(mezcla(...u,i/nu),mezcla(...v,j/nv)))}
  rejilla(b,P,o);
  if(!grosor)return P;
  const Q=P.map((fila,i)=>fila.map((p,j)=>{
    const a=resta(P[Math.min(i+1,nu)][j],P[Math.max(i-1,0)][j]),c=resta(P[i][Math.min(j+1,nv)],P[i][Math.max(j-1,0)]);
    return suma(p,uni(vec(a,c)),(o.voltear?1:-1)*grosor);
  }));
  rejilla(b,Q,{...o,color:colorInt??o.color,voltear:!o.voltear});
  const canto=[[P[0],Q[0]],[Q[nu],P[nu]],[Q.map(r=>r[0]),P.map(r=>r[0])],[P.map(r=>r[nv]),Q.map(r=>r[nv])]];
  for(const c of canto)rejilla(b,c,{...o,uv:null,voltear:!!o.voltear});
  return P;
}
// Entre dos curvas con los mismos puntos: generatrices rectas (paraboloides, conoides, alabeos).
export function reglada(b,A,B,{n=8,...o}={}){
  rejilla(b,Array.from({length:n+1},(_,k)=>A.map((p,i)=>[0,1,2].map(q=>mezcla(p[q],B[i][q],k/n)))),o);
}
// Poliedro con caras planas: vertices [[x,y,z]…], caras [[i,j,k,…]…], color único, por cara o función(i).
export function facetada(b,vertices,caras,color=BLANCO,mat='paint'){
  caras.forEach((c,i)=>{
    const p=c.map(k=>vertices[k]),n=uni(vec(resta(p[1],p[0]),resta(p.at(-1),p[0])));
    const e=uni(resta(p[1],p[0])),t=vec(n,e);
    b.panel(p,typeof color==='function'?color(i):Array.isArray(color)?color[i%color.length]:color,mat,
      p.map(q=>{const d=resta(q,p[0]);return [d[0]*e[0]+d[1]*e[1]+d[2]*e[2],d[0]*t[0]+d[1]*t[1]+d[2]*t[2]]}));
  });
}
// Cuerpo de revolución: perfil [[radio, y]…] de abajo arriba, alrededor de (x,z).
export function revolucion(b,perfil,{x=0,y=0,z=0,n=24,desde=0,hasta=TAU,arista=32,...o}={}){
  const lleno=Math.abs(hasta-desde-TAU)<1e-6;
  const P=Array.from({length:lleno?n:n+1},(_,i)=>{const a=mezcla(desde,hasta,i/n);return perfil.map(([r,h])=>[x+r*Math.sin(a),y+h,z+r*Math.cos(a)])});
  rejilla(b,P,{arista,cerradaU:lleno,...o});
}

// ---------------------------------------------------------------- Curvas y bóvedas
// Perfil de un arco como [[x,y]…] de izquierda a derecha, con arranque en y = 0.
// tipo: medio | rebajado | eliptico | carpanel | parabolico | catenaria | apuntado |
//       herradura | herradura-apuntada | lobulado | conopial | recto
export function perfilArco(tipo='medio',luz=2,flecha=null,n=16,lobulos=5){
  const a=luz/2,r=[];
  const arco=(cx,cy,R,t0,t1,k,quitar)=>{for(let i=quitar?1:0;i<=k;i++){const t=mezcla(t0,t1,i/k);r.push([cx+R*Math.cos(t),cy+R*Math.sin(t)])}};
  switch(tipo){
    case 'recto':return [[-a,0],[a,0]];
    case 'rebajado':{const f=Math.min(flecha??luz*.18,a),R=(a*a+f*f)/(2*f),t=Math.asin(Math.min(1,a/R));arco(0,f-R,R,PI/2+t,PI/2-t,n);break}
    case 'eliptico':case 'medio':{const f=flecha??a;for(let i=0;i<=n;i++){const t=PI*(1-i/n);r.push([a*Math.cos(t),f*Math.sin(t)])}break}
    case 'carpanel':{ // tres centros
      const f=Math.min(flecha??luz*.3,a*.98),r1=Math.max(.12*luz,f*.62),R=((a-r1)**2+f*f-r1*r1)/(2*(f-r1)),t=Math.atan2(R-f,a-r1);
      const k=Math.max(2,Math.round(n*.3)),m=Math.max(2,n-2*k);
      arco(-a+r1,0,r1,PI,PI-t,k);arco(0,f-R,R,PI-t,t,m,true);arco(a-r1,0,r1,t,0,k,true);break}
    case 'parabolico':{const f=flecha??a;for(let i=0;i<=n;i++){const x=mezcla(-1,1,i/n);r.push([a*x,f*(1-x*x)])}break}
    case 'catenaria':{const f=flecha??a,k=1.9,c=Math.cosh(k)-1;for(let i=0;i<=n;i++){const x=mezcla(-1,1,i/n);r.push([a*x,f*(1-(Math.cosh(k*x)-1)/c)])}break}
    case 'apuntado':{ // dos centros en la línea de imposta
      const f=Math.max(flecha??luz*.8,a*1.001),R=(a*a+f*f)/(2*a),k=Math.ceil(n/2);
      arco(R-a,0,R,PI,PI-Math.asin(Math.min(1,f/R)),k);arco(a-R,0,R,Math.asin(Math.min(1,f/R)),0,k,true);break}
    case 'herradura':{const p=.32,R=a/Math.cos(Math.asin(p));arco(0,R*p,R,PI+Math.asin(p),-Math.asin(p),n);break}
    case 'herradura-apuntada':{
      const p=.3,R=a*1.24,cx=R*Math.cos(Math.asin(p))-a,t=Math.asin(p),alto=Math.acos(Math.min(1,cx/R)),k=Math.ceil(n/2);
      arco(cx,R*p,R,PI+t,PI-alto,k);arco(-cx,R*p,R,alto,-t,k,true);break}
    case 'lobulado':{
      const m=lobulos,R=a,q=R*Math.sin(PI/(2*m)),D=R*Math.cos(PI/(2*m)),k=Math.max(4,Math.round(n/m)),esc=flecha==null?1:flecha/(D+q);
      for(let l=0;l<m;l++){const c=PI*(1-(l+.5)/m);for(let i=l?1:0;i<=k;i++){const t=c+PI/2-PI*i/k;r.push([D*Math.cos(c)+q*Math.cos(t),(D*Math.sin(c)+q*Math.sin(t))*esc])}}
      r[0]=[-a,0];r[r.length-1]=[a,0];break}
    case 'conopial':{const f=flecha??a*1.25;for(let i=0;i<=n;i++){const x=mezcla(-1,1,i/n),c=Math.sqrt(1-x*x);r.push([a*x,f*(.72*c+.28*Math.pow(1-Math.abs(x),3))])}break}
    default:throw Error('Arco desconocido: '+tipo);
  }
  return r;
}
// Bóveda a lo largo de z, con el arco en el plano xy y arranque en `y`. Con `grosor` tiene trasdós.
// cañón: tipo medio; elíptica: eliptico; rebajada: rebajado… Devuelve el perfil para colocar arcos encima.
export function boveda(b,{x=0,y=0,z=0,luz,flecha,largo,tipo='medio',n=28,tramosZ=1,grosor=0,color=BLANCO,mat='paint',colorInt,lunetos=null}={}){
  const p=perfilArco(tipo,luz,flecha,n);
  const cara=(q,volt,c)=>rejilla(b,Array.from({length:tramosZ+1},(_,i)=>q.map(([u,v])=>[x+u,y+v,z+largo*(i/tramosZ-.5)])),
    {color:c,mat,voltear:volt,arista:tipo==='lobulado'||tipo==='apuntado'?40:180,saltar:lunetos});
  cara(p,true,color);
  if(grosor){
    const q=desplazar(p,grosor);cara(q,false,colorInt??color);
    for(const s of [-1,1])b.at(0,0,z+s*largo/2,0,()=>banda2D(b,p,q,0,x,y,color,mat,s>0));
  }
  return p;
}
// Cúpula: radio, alto (por defecto, media esfera), nervios y linterna. `hasta` recorta un casquete superior abierto.
export function cupula(b,{x=0,y=0,z=0,radio,alto=radio,n=32,m=10,color=BLANCO,mat='paint',tipo='esfera',nervios=0,colorNervio=0x59636a,grueso=.18,ojo=0,arista=180}={}){
  const f=t=>tipo==='apuntada'?[Math.cos(t*PI/2)**.86,Math.sin(t*PI/2)]:tipo==='bulbo'?[Math.max(0,(1-t)**.55*(1+.42*Math.sin(t*PI)*(1-t))),t]:[Math.cos(t*PI/2),Math.sin(t*PI/2)];
  const perfil=Array.from({length:m+1},(_,i)=>{const [r,h]=f(i/m);return [Math.max(ojo,r*radio),h*alto]});
  revolucion(b,perfil,{x,y,z,n,color,mat,arista});
  for(let k=0;k<nervios;k++){
    const a=k/nervios*TAU;
    for(let i=1;i<perfil.length;i++){
      const [r0,h0]=perfil[i-1],[r1,h1]=perfil[i];
      viga(b,[x+r0*Math.sin(a),y+h0,z+r0*Math.cos(a)],[x+r1*Math.sin(a),y+h1,z+r1*Math.cos(a)],grueso,grueso*1.2,colorNervio,'steel',{arriba:[Math.sin(a),1,Math.cos(a)]});
    }
  }
  return perfil;
}
export function cono(b,{x=0,y=0,z=0,radio,radioAlto=0,alto,n=24,...o}){revolucion(b,[[radio,0],[radioAlto,alto]],{x,y,z,n,arista:70,...o})}
// Casquete esférico rebajado: `radio` en planta y `flecha`.
export function casquete(b,{x=0,y=0,z=0,radio,flecha,n=32,m=6,...o}){
  const R=(radio*radio+flecha*flecha)/(2*flecha),t=Math.asin(radio/R);
  revolucion(b,Array.from({length:m+1},(_,i)=>{const a=t*(1-i/m);return [R*Math.sin(a),R*Math.cos(a)-R+flecha]}),{x,y,z,n,arista:180,...o});
}

// ---------------------------------------------------------------- Contornos en 2D
const area2=p=>{let s=0;for(let i=0;i<p.length;i++){const [a,b]=p[i],[c,d]=p[(i+1)%p.length];s+=a*d-c*b}return s/2};
// Línea paralela a una polilínea abierta (o cerrada), con inglete. d > 0: hacia la izquierda del sentido de avance.
export function desplazar(p,d,cerrada=false){
  const n=p.length,r=[];
  for(let i=0;i<n;i++){
    const a=p[cerrada?(i+n-1)%n:Math.max(0,i-1)],c=p[i],e=p[cerrada?(i+1)%n:Math.min(n-1,i+1)];
    const u=[c[0]-a[0],c[1]-a[1]],w=[e[0]-c[0],e[1]-c[1]],lu=Math.hypot(...u),lw=Math.hypot(...w);
    const n1=lu>1e-9?[-u[1]/lu,u[0]/lu]:[-w[1]/lw,w[0]/lw],n2=lw>1e-9?[-w[1]/lw,w[0]/lw]:n1;
    const k=Math.max(.3,1+n1[0]*n2[0]+n1[1]*n2[1]);
    r.push([c[0]+d*(n1[0]+n2[0])/k,c[1]+d*(n1[1]+n2[1])/k]);
  }
  return r;
}
const V2=p=>new T.Vector2(p[0],p[1]);
// Cara plana en z con huecos de cualquier forma. Los UV son las coordenadas del plano, en metros.
export function caraConHuecos(b,contorno,huecos=[],{z=0,color=BLANCO,mat='paint',voltear=false,uv=null}={}){
  let c=contorno.slice();if(area2(c)<0)c.reverse();
  const hs=huecos.map(h=>area2(h)>0?h.slice().reverse():h.slice());
  const caras=T.ShapeUtils.triangulateShape(c.map(V2),hs.map(h=>h.map(V2)));
  const p=c.concat(...hs),I=[];
  for(const [i,j,k] of caras)voltear?I.push(i,k,j):I.push(i,j,k);
  volcar(b,mat,p.map(q=>[q[0],q[1],z]),p.map(()=>[0,0,voltear?-1:1]),p.map(q=>uv?uv(q):[q[0],q[1]]),typeof color==='function'?p.map(color):color,I);
}
// Banda entre dos líneas con el mismo número de puntos (rosca de un arco, recercado).
function banda2D(b,p,q,z,x,y,color,mat,voltear=false){
  rejilla(b,[p.map(a=>[x+a[0],y+a[1],z]),q.map(a=>[x+a[0],y+a[1],z])],{color,mat,voltear,uv:(u,v,a)=>[a[0],a[1]]});
}
// Prisma: contorno en xy con huecos, de z hasta z-fondo.
export function extruir(b,contorno,{huecos=[],z=0,fondo=.2,color=BLANCO,mat='paint',colorCanto=color,matCanto=mat,trasera=true,arista=32}={}){
  caraConHuecos(b,contorno,huecos,{z,color,mat});
  if(trasera)caraConHuecos(b,contorno,huecos,{z:z-fondo,color,mat,voltear:true});
  for(const [k,h] of [contorno,...huecos].entries()){
    const sentido=(area2(h)>0)===(k>0);
    rejilla(b,[h.map(a=>[a[0],a[1],z]),h.map(a=>[a[0],a[1],z-fondo])],{color:colorCanto,mat:matCanto,cerradaV:true,arista,voltear:sentido});
  }
}
export const rect2=(x,y,w,h)=>[[x-w/2,y],[x+w/2,y],[x+w/2,y+h],[x-w/2,y+h]];

// ---------------------------------------------------------------- Molduras por perfil
// `camino`: [[x,z]…] o [[x,y,z]…]. `perfil`: [[vuelo, y]…]; el vuelo positivo sale hacia
// la derecha del sentido de avance visto desde arriba (x a la derecha, z hacia abajo).
export function moldura(b,camino,perfil,{y=0,cerrada=false,color=BLANCO,mat='paint',arista=30,tapas=true}={}){
  const c=camino.map(p=>p.length===3?p:[p[0],0,p[1]]),n=c.length;
  const lado=desplazar(c.map(p=>[p[0],p[2]]),1,cerrada);
  const P=c.map((p,i)=>perfil.map(([d,h])=>[p[0]+(lado[i][0]-p[0])*d,p[1]+y+h,p[2]+(lado[i][1]-p[2])*d]));
  rejilla(b,P,{color,mat,arista,cerradaU:cerrada});
  if(!tapas||cerrada)return;
  const tri=T.ShapeUtils.triangulateShape(perfil.map(V2),[]);
  for(const f of [P[0],P[n-1]])for(const t of tri)b.panel(t.map(i=>f[i]),color,mat);
}
// Rectángulo en planta, recorrido para que el vuelo de `moldura` salga hacia fuera.
export const planta=(w,d)=>[[-w/2,d/2],[w/2,d/2],[w/2,-d/2],[-w/2,-d/2]];
const cuarto=(x,y,r,a,b,n=4)=>Array.from({length:n+1},(_,i)=>{const t=mezcla(a,b,i/n);return [x+r*Math.cos(t),y+r*Math.sin(t)]});
// Perfiles clásicos en una caja de 1 × 1 (vuelo × alto), con y = 0 abajo. Se escalan con `vuelo` y `alto`.
export const PERFILES={
  cornisa:[[0,0],[.1,0],[.1,.12],...cuarto(.1,.42,.24,-PI/2,0),[.4,.42],[.4,.5],[.82,.5],[.82,.74],...cuarto(.82,.92,.18,-PI/2,0,3),[1,1],[0,1]],
  imposta:[[0,0],[.45,0],...cuarto(.45,.42,.3,-PI/2,0,3),[1,.55],[1,1],[0,1]],
  zocalo:[[0,0],[1,0],[1,.8],...cuarto(.62,.8,.38,0,PI/2,3),[0,1]],
  toro:[[0,0],...cuarto(.5,.5,.5,-PI/2,PI/2,6),[0,1]],
  alero:[[0,0],[1,.34],[1,.62],[.94,.62],[.94,1],[0,1]],
  albardilla:[[0,0],[.8,0],[.8,.1],[1,.1],[1,.55],[0,1]],
  canalon:[[0,.1],...cuarto(.5,.55,.5,-PI/2-.6,.1,5),[1,1],[.9,1],[.9,.62],[0,.62]],
  recto:[[0,0],[1,0],[1,1],[0,1]]
};
export function cornisa(b,camino,{perfil='cornisa',vuelo=.5,alto=.5,y=0,...o}={}){
  moldura(b,camino,(typeof perfil==='string'?PERFILES[perfil]:perfil).map(([d,h])=>[d*vuelo,h*alto]),{y,...o});
}
// Dentículos o modillones a lo largo de una fachada recta centrada en x.
export function denticulos(b,{largo,y,z=0,paso=.32,w=.16,h=.18,d=.16,color=BLANCO,mat='paint'}){
  repartir(-largo/2,largo/2,paso,x=>b.box(x,y,z+d/2,w,h,d,color,mat));
}

// ---------------------------------------------------------------- Barras
// Viga orientada: `ancho` en horizontal y `canto` según `arriba`. forma: box | perfilI | barra | column…
export function viga(b,p,q,ancho,canto=ancho,color=0x59636a,mat='steel',{forma='box',arriba=[0,1,0]}={}){
  const d=resta(q,p),l=mod(d);if(l<1e-4)return;
  const y=uni(d);let z=resta(arriba,y.map(k=>k*(arriba[0]*y[0]+arriba[1]*y[1]+arriba[2]*y[2])));
  if(mod(z)<1e-3)z=Math.abs(y[1])>.9?[0,0,1]:[0,1,0];
  z=uni(z);const x=vec(y,z);
  v1.set(...x).multiplyScalar(ancho);v2.set(...y).multiplyScalar(l);v3.set(...z).multiplyScalar(canto);
  nm.makeBasis(v1,v2,v3).setPosition((p[0]+q[0])/2,(p[1]+q[1])/2,(p[2]+q[2])/2);
  if(forma==='perfilI'||forma==='barra')registrar(b.look,forma);
  b.put(forma,nm,color,mat);
}
// Tubo suave por una polilínea o una curva: barandillas, tirantes, tubos curvos.
export function tubo(b,puntos,radio,{color=0x8d959a,mat='steel',lados=8,cerrado=false}={}){
  const n=puntos.length,P=[];let ref=null;
  for(let i=0;i<n;i++){
    const t=uni(resta(puntos[cerrado?(i+1)%n:Math.min(n-1,i+1)],puntos[cerrado?(i+n-1)%n:Math.max(0,i-1)]));
    if(!ref)ref=Math.abs(t[1])>.9?[1,0,0]:[0,1,0];
    const a=uni(vec(t,ref)),c=vec(a,t);ref=c;
    const r=typeof radio==='function'?radio(i/(n-1)):radio;
    P.push(Array.from({length:lados},(_,k)=>{const w=k/lados*TAU;return suma(suma(puntos[i],a,r*Math.cos(w)),c,r*Math.sin(w))}));
  }
  rejilla(b,P,{color,mat,cerradaV:true,cerradaU:cerrado});
}
// Formas unitarias extra. Se dibujan instanciadas con b.solid(nombre, …), igual que 'box'.
const formas={
  barra:()=>new T.CylinderGeometry(.5,.5,1,5,1,true),
  perfilI:()=>{const g=new T.BufferGeometry(),a=.5,t=.11,w=.07,c=[[-a,-a],[a,-a],[a,-a+t],[w,-a+t],[w,a-t],[a,a-t],[a,a],[-a,a],[-a,a-t],[-w,a-t],[-w,-a+t],[-a,-a+t]];
    const p=[],n=[],u=[],ix=[];
    c.forEach(([x,z],i)=>{const [X,Z]=c[(i+1)%c.length],l=Math.hypot(X-x,Z-z),k=p.length/3,N=[(Z-z)/l,0,-(X-x)/l];
      p.push(x,-.5,z,X,-.5,Z,X,.5,Z,x,.5,z);for(let q=0;q<4;q++)n.push(...N);u.push(0,0,1,0,1,1,0,1);ix.push(k,k+2,k+1,k,k+3,k+2)});
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(n,3));g.setAttribute('uv',new T.Float32BufferAttribute(u,2));g.setIndex(ix);return g},
  balaustre:()=>torneado([[.36,0],[.36,.07],[.2,.09],[.2,.13],[.3,.2],[.42,.32],[.36,.46],[.17,.66],[.13,.8],[.22,.83],[.22,.87],[.34,.9],[.34,1]],8),
  esfera:()=>new T.SphereGeometry(.5,16,10),
  cono:()=>new T.ConeGeometry(.5,1,12)
};
function torneado(perfil,n){ // cabe en una caja de 1 × 1 × 1 centrada
  const p=[],u=[],ix=[];
  perfil.forEach(([r,h],j)=>{for(let i=0;i<=n;i++){const a=i/n*TAU;p.push(r*Math.sin(a),h-.5,r*Math.cos(a));u.push(i/n,h)}
    if(j)for(let i=0;i<n;i++){const a=(j-1)*(n+1)+i,c=a+n+1;ix.push(a,a+1,c+1,a,c+1,c)}});
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(u,2));g.setIndex(ix);g.computeVertexNormals();return g;
}
// registrar(look,'nombre',()=>geometría unitaria) la añade al Look; después b.solid('nombre',x,y,z,w,h,d,color,mat).
// registrar(look,'nombre',[[r,y]…]) crea un torneado de radio 0..0,5 y alto 0..1.
export function registrar(look,nombre,crear=formas[nombre],lados=12){
  if(look.geometry.has(nombre))return nombre;
  const g=Array.isArray(crear)?torneado(crear,lados):crear();
  if(!g.attributes.color)g.setAttribute('color',new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count*3).fill(1),3));
  look.geometry.set(nombre,g);
  return nombre;
}

// ---------------------------------------------------------------- Cerchas y celosías
// Une dos cordones con la misma cantidad de nudos. tipo: warren | pratt | howe | cruz | montantes
export function celosia(b,inferior,superior,{tipo='warren',cordon=.16,alma=.09,color=0x59636a,mat='steel',forma='box',colorAlma=color}={}){
  const n=inferior.length,fa=forma==='box'?'barra':forma;
  for(let i=0;i<n;i++){
    const a=inferior[i],s=superior[i];
    if(i){viga(b,inferior[i-1],a,cordon,cordon,color,mat,{forma});viga(b,superior[i-1],s,cordon,cordon,color,mat,{forma})}
    if(tipo!=='warren'||i===0||i===n-1)viga(b,a,s,alma,alma,colorAlma,mat,{forma:fa});
    if(!i||tipo==='montantes')continue;
    const c=inferior[i-1],t=superior[i-1],mitad=i<=(n-1)/2;
    if(tipo==='cruz'||(tipo==='warren'?i%2:tipo==='pratt'?!mitad:mitad))viga(b,c,s,alma,alma,colorAlma,mat,{forma:fa});
    if(tipo==='cruz'||(tipo==='warren'?!(i%2):tipo==='pratt'?mitad:!mitad))viga(b,t,a,alma,alma,colorAlma,mat,{forma:fa});
  }
}
// Cercha recta en el plano xy, centrada en x, cordón inferior en y. `pendiente` levanta el superior hacia el centro.
export function cercha(b,{luz,canto=1.2,paneles=12,y=0,z=0,pendiente=0,...o}){
  const inf=[],sup=[];
  for(let i=0;i<=paneles;i++){const x=mezcla(-luz/2,luz/2,i/paneles);inf.push([x,y,z]);sup.push([x,y+canto+pendiente*(1-Math.abs(2*i/paneles-1)),z])}
  celosia(b,inf,sup,o);
}
// Cuchillo de cubierta a dos aguas: polonceau (con tirantes y bielas) | inglesa.
export function cuchillo(b,{luz,alto,y=0,z=0,tipo='polonceau',par=.18,tirante=.05,color=0x4d5a5c,mat='steel'}){
  const a=luz/2,A=[-a,y,z],B=[a,y,z],C=[0,y+alto,z];
  viga(b,A,C,par*.7,par,color,mat,{forma:'perfilI'});viga(b,C,B,par*.7,par,color,mat,{forma:'perfilI'});
  const t=(p,q,g=tirante)=>viga(b,p,q,g,g,color,mat,{forma:'barra'});
  if(tipo==='polonceau'){
    const l=Math.hypot(a,alto),nx=alto/l,ny=-a/l,h=l*.16;
    for(const s of [-1,1]){
      const M=[s*a/2,y+alto/2,z],K=[M[0]-s*nx*h,M[1]+ny*h,z];
      viga(b,M,K,tirante*2.2,tirante*2.2,color,mat,{forma:'barra'});
      t([s*a,y,z],K);t(K,C);if(s<0)t(K,[-K[0],K[1],z],tirante*1.1);
      b.ball(K[0],K[1],z,.16,.16,.1,color,mat);
    }
  }else{
    t(A,B,tirante*1.6);
    const n=Math.max(2,Math.round(a/2.4));
    for(const s of [-1,1])for(let i=0;i<n;i++){const x=s*a*i/n,Y=y+alto*(1-i/n);t([x,y,z],[x,Y,z]);t([x,Y,z],[s*a*(i+1)/n,y,z],tirante*1.3)}
  }
}
// Arco de celosía entre apoyos. Con `altoPilar` baja por las jambas hasta el suelo: es el arco De Dion.
export function arcoCelosia(b,{luz,flecha=luz/2,canto=1,cantoArranque=canto,tipoArco='medio',paneles=20,altoPilar=0,nudosPilar=4,y=0,z=0,...o}){
  const p=perfilArco(tipoArco,luz,flecha,paneles),q=desplazar(p,1);
  let ext=p.map(([u,v])=>[u,v]),int=p.map(([u,v],i)=>{const k=mezcla(cantoArranque,canto,Math.sin(PI*i/paneles));return [u-(q[i][0]-u)*k,v-(q[i][1]-v)*k]});
  if(altoPilar){
    const baja=(e,s)=>Array.from({length:nudosPilar},(_,i)=>[e[0],e[1]-altoPilar*(i+1)/nudosPilar]);
    const pe=[baja(ext[0]),baja(ext.at(-1))],pi=[baja(int[0]),baja(int.at(-1))];
    ext=[...pe[0].reverse(),...ext,...pe[1]];int=[...pi[0].reverse(),...int,...pi[1]];
  }
  const c=e=>e.map(([u,v])=>[u,y+v,z]);
  celosia(b,c(int),c(ext),o);
  return {exterior:ext,interior:int};
}
export const arcoDeDion=(b,o)=>arcoCelosia(b,{altoPilar:6,cantoArranque:(o.canto||1)*1.3,tipo:'cruz',...o});
// Malla espacial de doble capa: capa superior en y+canto. barra y nudo son diámetros.
export function mallaEspacial(b,{w,d,modulo=3,canto=modulo*.7,x=0,y=0,z=0,barra=.09,nudo=.2,color=0xc9cdce,mat='steel',dentro=null}){
  const n=Math.round(w/modulo),m=Math.round(d/modulo),dx=w/n,dz=d/m,op={forma:'barra'};
  const S=(i,j)=>[x-w/2+i*dx,y+canto,z-d/2+j*dz],I=(i,j)=>[x-w/2+(i+.5)*dx,y,z-d/2+(j+.5)*dz];
  const ok=p=>!dentro||dentro(p[0],p[2]),v=(p,q)=>{if(ok(p)&&ok(q))viga(b,p,q,barra,barra,color,mat,op)};
  registrar(b.look,'barra');
  for(let i=0;i<=n;i++)for(let j=0;j<=m;j++){
    const s=S(i,j);if(i<n)v(s,S(i+1,j));if(j<m)v(s,S(i,j+1));
    if(nudo&&b.detailed&&ok(s))b.ball(...s,nudo,nudo,nudo,color,mat,'leaf');
    if(i===n||j===m)continue;
    const q=I(i,j);if(i<n-1)v(q,I(i+1,j));if(j<m-1)v(q,I(i,j+1));
    for(const [k,l] of [[0,0],[1,0],[0,1],[1,1]])v(q,S(i+k,j+l));
    if(nudo&&b.detailed&&ok(q))b.ball(...q,nudo,nudo,nudo,color,mat,'leaf');
  }
}

// ---------------------------------------------------------------- Arcos de fábrica
// Rosca del arco con dovelas. La cara delantera queda en z y el arco se mete `fondo`.
// dovelas: número (alternan color y color2). clave: saliente de la dovela central.
export function arco(b,{x=0,y=0,z=0,luz,flecha,tipo='medio',lobulos=5,canto=.35,fondo=.3,vuelo=0,dovelas=0,color=BLANCO,color2=color,mat='paint',clave=0,colorClave=color,n=24,trasdos='paralelo',intrados=true}){
  const k=dovelas?Math.max(1,Math.round(n/dovelas)):1;if(dovelas)n=dovelas*k;
  if(tipo==='lobulado')n=Math.max(1,Math.round(n/lobulos))*lobulos;
  const p=perfilArco(tipo,luz,flecha,n,lobulos),N=p.length-1;
  let q;
  if(tipo==='lobulado'||trasdos==='medio'){const R=luz/2+canto;q=p.map((_,i)=>{const t=PI*(1-i/N);return [R*Math.cos(t),R*Math.sin(t)]})}
  else q=desplazar(p,canto);
  const zf=z+vuelo,c3=(r,Z)=>r.map(([u,v])=>[x+u,y+v,Z]);
  const grupos=dovelas||1,paso=N/grupos;
  for(let g=0;g<grupos;g++){
    const a=Math.round(g*paso),e=Math.round((g+1)*paso),c=g%2?color2:color,central=dovelas%2&&g===(dovelas-1)/2&&clave;
    const P=p.slice(a,e+1),Q=central?desplazar(q.slice(a,e+1),.12):q.slice(a,e+1),Z=central?zf+clave:zf,cc=central?colorClave:c;
    // Las caras se solapan 3 mm con la junta para que las dovelas se lean sin rendijas.
    rejilla(b,[c3(P,Z),c3(Q,Z)],{color:cc,mat,voltear:zf>=z-1e-6,uv:(u,v,r)=>[r[0],r[1]]});
    if(intrados)rejilla(b,[c3(P,z-fondo),c3(P,Z)],{color:tone(cc,.9),mat,voltear:true,arista:tipo==='lobulado'?40:180});
    if(vuelo||central)rejilla(b,[c3(Q,Z),c3(Q,z-.01)],{color:cc,mat,voltear:true});
    if(central)for(const i of [0,P.length-1])b.panel([[x+P[i][0],y+P[i][1],z],[x+P[i][0],y+P[i][1],Z],[x+Q[i][0],y+Q[i][1],Z],[x+Q[i][0],y+Q[i][1],z]],cc,mat);
  }
  if(vuelo)for(const i of [0,N])b.panel([[x+p[i][0],y+p[i][1],z],[x+p[i][0],y+p[i][1],zf],[x+q[i][0],y+q[i][1],zf],[x+q[i][0],y+q[i][1],z]],color,mat);
  return p;
}
// Contorno cerrado de un hueco {x, y, w, h, arco, flecha}: h es la altura hasta el arranque del arco.
export function contornoHueco({x=0,y=0,w,h,arco:tipo='recto',flecha,lobulos,n=14}){
  const p=tipo==='recto'?[[-w/2,0],[w/2,0]]:perfilArco(tipo,w,flecha,tipo==='lobulado'?(lobulos||5)*4:n,lobulos);
  return [[x-w/2,y],...p.map(([u,v])=>[x+u,y+h+v]),[x+w/2,y]];   // horario: empieza abajo a la izquierda y sube
}
const altoEn=(cont,x)=>{let m=-Infinity;for(let i=1;i<cont.length;i++){const [a,c]=cont[i-1],[e,f]=cont[i];if((a-x)*(e-x)<=0&&Math.abs(a-e)>1e-6)m=Math.max(m,mezcla(c,f,(x-a)/(e-a)))}return m};
const anchoEn=(cont,y)=>{let a=Infinity,c=-Infinity;for(let i=1;i<=cont.length;i++){const p=cont[i-1],q=cont[i%cont.length];if((p[1]-y)*(q[1]-y)<=0&&Math.abs(p[1]-q[1])>1e-6){const x=mezcla(p[0],q[0],(y-p[1])/(q[1]-p[1]));a=Math.min(a,x);c=Math.max(c,x)}}return [a,c]};

// Muro con huecos de verdad. Cara exterior en z = 0, interior en z = -grosor.
// huecos: [{x, y, w, h, arco, flecha, lobulos,
//   retranqueo: fondo del vidrio, vidrio: 'window'|'glass'|material|null, colorVidrio,
//   carpinteria: {color, montantes, travesanos, grueso, abanico, marco} | null,
//   recercado: {ancho, vuelo, color, mat, dovelas, color2, clave} | null, alfeizar: {vuelo, alto, color} | null,
//   puerta: {hojas, color, mat, alto, cuarterones} | null, reja: {color, paso} | null }…]
export function muro(b,{largo,alto,grosor=.55,x=0,y=0,huecos=[],color=BLANCO,mat='paint',colorInt=0xece6da,matInt='paint',interior=true,colorJamba=null,contorno=null}){
  b.at(x,y,0,0,()=>{
    const ext=contorno||rect2(0,0,largo,alto);
    // Un hueco que llega al suelo se funde con el borde inferior del muro.
    const suelo=[],libres=[];
    for(const h of huecos)(h.y||0)<=.001?suelo.push(contornoHueco({...h,y:0})):libres.push(contornoHueco(h));
    let borde=ext;
    if(suelo.length){
      const base=[];suelo.sort((p,q)=>p[0][0]-q[0][0]);for(const s of suelo)base.push(...s);
      const izq=ext.filter(p=>p[1]<.001).sort((p,q)=>p[0]-q[0]),arr=(area2(ext)<0?ext.slice().reverse():ext).filter(p=>p[1]>=.001);
      const c=izq.at(-1);let k=arr.findIndex(p=>Math.abs(p[0]-c[0])<.01);if(k<0)k=0;
      borde=[izq[0],...base,c,...arr.slice(k),...arr.slice(0,k)];
    }
    caraConHuecos(b,borde,libres,{color,mat});
    if(interior)caraConHuecos(b,borde,libres,{z:-grosor,color:colorInt,mat:matInt,voltear:true});
    // Coronación y cantos del muro.
    for(let i=0;i<ext.length;i++){const p=ext[i],q=ext[(i+1)%ext.length];if(p[1]<.001&&q[1]<.001)continue;
      const l=Math.hypot(q[0]-p[0],q[1]-p[1]);b.panel([[...p,0],[...q,0],[...q,-grosor],[...p,-grosor]],color,mat,[[0,0],[l,0],[l,grosor],[0,grosor]])}
    for(const h of huecos)hueco(b,h,{grosor,color:colorJamba??color,mat});
  });
}
export function hueco(b,h,{grosor=.55,color=BLANCO,mat='paint'}={}){
  const c=contornoHueco(h),{x=0,y=0,w}=h,fondo=Math.min(h.retranqueo??grosor*.45,grosor),cima=Math.max(...c.map(p=>p[1])),H=cima-y,puerta=y<=.001;
  // Jambas y dintel; abajo, el vierteaguas.
  rejilla(b,[c.map(p=>[...p,0]),c.map(p=>[...p,-grosor])],{color:tone(color,.94),mat,arista:35,cerradaV:!puerta,voltear:false});
  const noche=b.look.night,z=-fondo;
  if(h.vidrio!==null){
    const luz=noche&&h.encendido!==false&&seeded(x.toFixed(2)+'/'+y.toFixed(2)+'/'+b.group.name)()<(h.encendido??.55);
    caraConHuecos(b,c,[],{z:z-.02,color:luz?blend(0xffd9a0,0xb98a52,.35):h.colorVidrio??0x3b4b52,mat:luz?'light':h.vidrio||'window'});
  }
  const k=h.carpinteria===undefined?{}:h.carpinteria;
  if(k){
    const g=k.grueso??.055,cc=k.color??0x3e464b,cm=k.mat??'metal',mg=k.marco??g*1.5,f=k.fondo??.07;
    // Marco perimetral.
    const d=desplazar(c,-mg,true);
    rejilla(b,[c.map(p=>[...p,z+f/2]),d.map(p=>[...p,z+f/2])],{color:cc,mat:cm,cerradaV:true});
    rejilla(b,[d.map(p=>[...p,z+f/2]),d.map(p=>[...p,z-.02])],{color:cc,mat:cm,cerradaV:true,arista:35});
    const arranque=y+h.h,conArco=(h.arco||'recto')!=='recto',tope=k.abanico&&conArco?arranque:null;
    const m=k.montantes??Math.max(0,Math.round(w/1.1)-1),t=k.travesanos??Math.max(0,Math.round(h.h/1.4)-1);
    for(let i=1;i<=m;i++){const X=x-w/2+w*i/(m+1),Y=tope??altoEn(c,X)-mg*.5;b.box(X,(y+Y)/2,z,g,Y-y,f,cc,cm)}
    for(let i=1;i<=t;i++){const Y=y+h.h*i/(t+(conArco?0:1));if(Y>cima-mg)continue;const [a,e]=anchoEn(c,Y-.001);b.box((a+e)/2,Y,z+.004,e-a,g,f,cc,cm)}
    if(tope){
      const rayos=k.abanico===true?4:k.abanico;b.box(x,arranque,z+.008,w,g*1.6,f*1.2,cc,cm);
      for(let i=1;i<rayos;i++){const a=PI*i/rayos,R=1.6*Math.max(w,cima-arranque);let q=null;
        for(let s=0;s<=60;s++){const r=R*s/60,px=x+r*Math.cos(a),py=arranque+r*Math.sin(a);if(Math.abs(px-x)>w/2||py>altoEn(c,px)){q=[px,py,z];break}}
        if(q)viga(b,[x,arranque,z],q,g*.8,f,cc,cm,{arriba:[0,0,1]})}
      if(k.semicirculo!==false){const s=(cima-arranque)*.45,pp=perfilArco('medio',s*2*Math.min(1,w/2/(cima-arranque)),s,8);for(let i=1;i<pp.length;i++)viga(b,[x+pp[i-1][0],arranque+pp[i-1][1],z],[x+pp[i][0],arranque+pp[i][1],z],g*.8,f,cc,cm,{arriba:[0,0,1]})}
    }
  }
  if(h.puerta){
    const p=h.puerta===true?{}:h.puerta,n=p.hojas??2,a=p.alto??Math.min(h.h,2.5),pc=p.color??0x5b4630;
    tramos(x-w/2+.06,x+w/2-.06,n,(X,W,i)=>{
      b.box(X,y+a/2,z+.05,W-.02,a,.07,pc,p.mat||'paint');
      const q=p.cuarterones??2;tramos(y+.15,y+a-.12,q,(Y,A)=>b.box(X,Y,z+.092,W-.26,A-.16,.02,tone(pc,p.vidriera?.5:1.16),p.vidriera?'window':p.mat||'paint'));
      b.box(X+(i<n/2?1:-1)*(W/2-.1),y+1.05,z+.12,.035,.28,.05,0xb09a62,'metal');
    });
    b.box(x,y+a+.06,z+.03,w-.05,.12,.12,pc,p.mat||'paint');
  }
  if(h.reja){const r=h.reja===true?{}:h.reja;repartir(x-w/2,x+w/2,r.paso||.14,X=>{const Y=altoEn(c,X)-.02;viga(b,[X,y,-.08],[X,Y,-.08],.022,.022,r.color??0x2c3133,'steel',{forma:'barra'})});
    for(const q of [.25,.75])b.box(x,y+h.h*q,-.08,w,.04,.03,r.color??0x2c3133,'steel')}
  const e=h.recercado;
  if(e){
    const a=e.ancho??.22,v=e.vuelo??.05,ec=e.color??BLANCO,em=e.mat||'paint',tipo=h.arco||'recto';
    if(e.dovelas&&tipo!=='recto'){
      arco(b,{x,y:y+h.h,luz:w,flecha:h.flecha,tipo,lobulos:h.lobulos,canto:a,fondo:.02,vuelo:v,dovelas:e.dovelas,color:ec,color2:e.color2??ec,mat:em,clave:e.clave||0,colorClave:e.colorClave??ec,intrados:false});
      if(e.jambas!==false)for(const s of [-1,1])b.box(x+s*(w/2+a/2),y+h.h/2,v/2,a,h.h,v,ec,em);
    }else{
      const o=desplazar(c,a);   // c sube por la izquierda: la izquierda del avance queda fuera
      rejilla(b,[c.map(p=>[...p,v]),o.map(p=>[...p,v])],{color:ec,mat:em,voltear:true,uv:(s,t,p)=>[p[0],p[1]]});
      rejilla(b,[o.map(p=>[...p,v]),o.map(p=>[...p,-.005])],{color:ec,mat:em,arista:35,voltear:true});
      rejilla(b,[c.map(p=>[...p,v]),c.map(p=>[...p,-.005])],{color:ec,mat:em,arista:35});
      if(e.clave)b.box(x,cima+a*.5,v/2+e.clave/2,a*.9,a*1.5,v+e.clave,e.colorClave??ec,em);
    }
  }
  const s=h.alfeizar;
  if(s&&!puerta)b.box(x,y-(s.alto??.12)/2,(s.vuelo??.16)/2-fondo/2,w+2*(s.lado??(e?.ancho??.1)),s.alto??.12,(s.vuelo??.16)+fondo,s.color??e?.color??BLANCO,s.mat||'paint');
}
// Fila de n huecos iguales: ...fila(5,{largo:20,…hueco})
export function fila(n,{largo,x=0,...h}){const r=[];tramos(x-largo/2,x+largo/2,n,(X,W,i)=>r.push({...h,x:X,indice:i}));return r}

// Arquería: n arcos sobre columnas o pilares, con su lienzo encima hasta `alto`.
export function arqueria(b,{largo,n,alto,imposta=3,luz=null,flecha,tipo='medio',lobulos,grosor=.5,canto=.3,vuelo=.03,dovelas=0,color=BLANCO,mat='paint',color2=color,colorArco=color,matArco=mat,columna={},z=0}){
  const paso=largo/n,w=luz??paso*.82;
  b.at(0,0,z,0,()=>{
    const hs=fila(n,{largo,y:0,w,h:imposta,arco:tipo,flecha,lobulos}),cs=hs.map(contornoHueco);
    // Solo el lienzo por encima de la imposta: debajo van los soportes.
    const abajo=[];for(const c of cs)abajo.push(...c.slice(1,-1));
    const borde=[[-largo/2,imposta],...abajo,[largo/2,imposta],[largo/2,alto],[-largo/2,alto]];
    for(const [Z,v] of [[0,false],[-grosor,true]])caraConHuecos(b,borde,[],{z:Z,color,mat,voltear:v});
    b.panel([[-largo/2,alto,0],[largo/2,alto,0],[largo/2,alto,-grosor],[-largo/2,alto,-grosor]],color,mat);
    for(const h of hs){
      arco(b,{x:h.x,y:imposta,luz:w,flecha,tipo,lobulos,canto,fondo:grosor,vuelo,dovelas,color:colorArco,color2,mat:matArco});
      arco(b,{x:h.x,y:imposta,z:-grosor,luz:w,flecha,tipo,lobulos,canto,fondo:-.001,vuelo:-vuelo,dovelas,color:colorArco,color2,mat:matArco,intrados:false});
    }
    if(!columna)return;
    for(let i=0;i<=n;i++){const X=-largo/2+paso*i;
      if(columna.tipo==='pilar')b.box(X,imposta/2,-grosor/2,paso-w,imposta,grosor,columna.color??color,columna.mat??mat);
      else soporte(b,{x:X,z:-grosor/2,alto:imposta,radio:Math.min(.24,(paso-w)*.4),color,...columna});}
  });
}
// Columna completa. orden: toscana | fundicion | cilindrica | octogonal
export function soporte(b,{x=0,y=0,z=0,alto,radio=.2,orden='toscana',color=BLANCO,mat='paint',basa=true}){
  const f={toscana:[[.5,0],[.5,.035],[.46,.05],[.4,.06],[.375,.08],[.36,.5],[.32,.9],[.36,.91],[.33,.925],[.42,.955],[.5,.965],[.5,1]],
    fundicion:[[.5,0],[.5,.05],[.36,.06],[.42,.09],[.3,.12],[.27,.2],[.22,.86],[.3,.87],[.3,.89],[.24,.9],[.46,.97],[.5,.98],[.5,1]],
    cilindrica:[[.5,0],[.5,1]],octogonal:[[.5,0],[.5,.06],[.4,.08],[.38,.9],[.5,.96],[.5,1]]}[orden];
  if(!f)throw Error('Orden desconocido: '+orden);
  registrar(b.look,'soporte-'+orden,f,orden==='octogonal'?8:b.detailed?16:8);
  const D=radio*2*(orden==='cilindrica'?1:1.36);
  b.solid('soporte-'+orden,x,y+alto/2,z,D,alto,D,color,mat);
  if(basa&&orden!=='cilindrica'){b.box(x,y+.06,z,D*1.06,.12,D*1.06,color,mat);b.box(x,y+alto-.05,z,D*1.06,.1,D*1.06,color,mat)}
}
export function balaustrada(b,camino,{y=0,alto=1,paso=.3,forma='balaustre',grosor=.24,color=BLANCO,mat='paint',pedestal=4,cerrada=false}={}){
  const c=camino.map(p=>p.length===3?p:[p[0],0,p[1]]);if(cerrada)c.push(c[0]);
  registrar(b.look,'balaustre');
  const hierro=forma==='hierro';
  for(let i=1;i<c.length;i++){
    const p=c[i-1],q=c[i],l=dist(p,q),yaw=-Math.atan2(q[2]-p[2],q[0]-p[0]);
    b.at((p[0]+q[0])/2,(p[1]+q[1])/2+y,(p[2]+q[2])/2,yaw,()=>{
      if(hierro){for(const h of [.08,.62,1])b.box(0,alto*h-.02,0,l,.035,.045,color,mat);repartir(-l/2,l/2,paso,X=>viga(b,[X,0,0],[X,alto,0],.022,.022,color,mat,{forma:'barra'}));return}
      b.box(0,alto*.06,0,l,alto*.12,grosor,color,mat);b.box(0,alto*.94,0,l,alto*.12,grosor*1.12,color,mat);
      repartir(-l/2,l/2,pedestal,(X,W,k,n)=>{
        repartir(X-W/2+.2,X+W/2-.2,paso,u=>b.solid('balaustre',u,alto*.5,0,grosor*.82,alto*.76,grosor*.82,color,mat));
        for(const e of k===n-1?[-1,1]:[-1])b.box(X+e*W/2,alto*.52,0,.34,alto*1.04,grosor*1.24,color,mat);
      });
    });
  }
}

// ---------------------------------------------------------------- Cubiertas
// Paño plano con UV en metros: u a lo largo del alero, v hacia la cumbrera. p0→p1 es el alero.
export function pano(b,puntos,color=BLANCO,mat='paint'){
  const [p,q]=puntos,e=uni(resta(q,p)),n=uni(vec(e,resta(puntos.at(-1),p))),t=vec(n,e);
  b.panel(puntos,color,mat,puntos.map(a=>{const d=resta(a,p);return [d[0]*e[0]+d[1]*e[1]+d[2]*e[2],d[0]*t[0]+d[1]*t[1]+d[2]*t[2]]}));
}
// Tejado sobre un rectángulo w (x) × d (z) centrado, alero en y. tipo: dos (cumbrera en x) | cuatro | mansarda | pabellon | una
export function tejado(b,{w,d,y=0,alto=2.4,vuelo=.5,tipo='cuatro',color=BLANCO,mat='paint',colorCumbrera=null,quiebro=.72,altoMansarda=null,testero=0,canalon=0x7b8386,matTestero='paint',colorTestero=0xe5dccb}){
  const W=w/2+vuelo,D=d/2+vuelo,caras=[];let lineas=[];
  const caida=alto*vuelo/((tipo==='dos'?d:Math.min(w,d))/2),y0=y-(tipo==='mansarda'?0:caida),Y=y+alto;
  if(tipo==='una')caras.push([[-W,y0,D],[W,y0,D],[W,Y,-D],[-W,Y,-D]]);
  else if(tipo==='dos'){
    caras.push([[-W,y0,D],[W,y0,D],[W,Y,0],[-W,Y,0]],[[W,y0,-D],[-W,y0,-D],[-W,Y,0],[W,Y,0]]);lineas=[[[-W,Y,0],[W,Y,0]]];
    if(testero)for(const s of [-1,1])b.panel([[s*w/2,y,-d/2],[s*w/2,y,d/2],[s*w/2,Y-.05,0]],colorTestero,matTestero);
  }else if(tipo==='pabellon'||Math.abs(W-D)<.02&&tipo==='cuatro'){
    const c=[0,Y,0];caras.push([[-W,y0,D],[W,y0,D],c],[[W,y0,D],[W,y0,-D],c],[[W,y0,-D],[-W,y0,-D],c],[[-W,y0,-D],[-W,y0,D],c]);
    lineas=[[-W,D],[W,D],[W,-D],[-W,-D]].map(([a,e])=>[[a,y0,e],c]);
  }else{
    let w2=W,d2=D,yb=y0,a2=Y;
    if(tipo==='mansarda'){
      const h=altoMansarda??alto*.68,r=h*(1-quiebro)+.35,A=W-r,E=D-r,q=y+h;
      caras.push([[-W,y,D],[W,y,D],[A,q,E],[-A,q,E]],[[W,y,D],[W,y,-D],[A,q,-E],[A,q,E]],[[W,y,-D],[-W,y,-D],[-A,q,-E],[A,q,-E]],[[-W,y,-D],[-W,y,D],[-A,q,E],[-A,q,-E]]);
      for(const [a,e] of [[-1,1],[1,1],[1,-1],[-1,-1]])lineas.push([[a*W,y,e*D],[a*A,q,e*E]]);
      cornisa(b,planta(2*A,2*E),{y:q-.08,vuelo:.12,alto:.2,cerrada:true,perfil:'imposta',color:canalon||0x7b8386,mat:'metal'});
      w2=A;d2=E;yb=q;
    }
    const largo=w2>=d2,c=Math.abs(w2-d2),L=largo?[[-c,a2,0],[c,a2,0]]:[[0,a2,c],[0,a2,-c]],[g,h]=L;
    if(largo)caras.push([[-w2,yb,d2],[w2,yb,d2],h,g],[[w2,yb,d2],[w2,yb,-d2],h],[[w2,yb,-d2],[-w2,yb,-d2],g,h],[[-w2,yb,-d2],[-w2,yb,d2],g]);
    else caras.push([[-w2,yb,d2],[w2,yb,d2],g],[[w2,yb,d2],[w2,yb,-d2],h,g],[[w2,yb,-d2],[-w2,yb,-d2],h],[[-w2,yb,-d2],[-w2,yb,d2],g,h]);
    lineas.push(L,...(largo?[[-w2,d2,g],[-w2,-d2,g],[w2,d2,h],[w2,-d2,h]]:[[-w2,d2,g],[w2,d2,g],[w2,-d2,h],[-w2,-d2,h]]).map(([a,e,t])=>[[a,yb,e],t]));
  }
  for(const c of caras)pano(b,c,color,mat);
  const nombre=typeof mat==='string'?'':mat.name||'';
  const cc=colorCumbrera??tone(nombre?/^(pizarra|zinc|chapa)/.test(nombre)?0x77807f:0xa9623f:color,.92);
  for(const [p,q] of lineas)if(dist(p,q)>.1)viga(b,p,q,.26,.2,cc,'paint',{forma:'column'});
  if(canalon!=null){
    const borde=tipo==='dos'||tipo==='una'?[[[-W,D],[W,D]],...(tipo==='dos'?[[[W,-D],[-W,-D]]]:[])]:[planta(2*W,2*D)];
    for(const e of borde)cornisa(b,e,{perfil:'canalon',y:y0-.1,vuelo:.16,alto:.15,color:canalon,mat:'metal',cerrada:e.length>2});
    if(vuelo>.15)b.box(0,y0-.05,0,2*W-.1,.06,2*D-.1,0xb9ac96,'paint');
  }
}
// Lucernario con carpintería sobre un rectángulo. tipo: dos | piramide | boveda | diente
export function lucernario(b,{x=0,y=0,z=0,w,d,alto=w*.25,tipo='dos',modulo=1.2,marco=0xd5d9da,vidrio=0x9dbcc4,mat='skylight',grueso=.07,zocalo=.35}){
  b.at(x,y,z,0,()=>{
    if(zocalo){for(const s of [-1,1]){b.box(s*w/2,zocalo/2,0,.14,zocalo,d+.14,marco,'metal');b.box(0,zocalo/2,s*d/2,w,zocalo,.14,marco,'metal')}}
    const Y=zocalo,noche=b.look.night,vm=noche?'light':mat,vc=noche?0xd8b987:vidrio;
    if(tipo==='piramide'){
      const c=[0,Y+alto,0],e=[[-w/2,d/2],[w/2,d/2],[w/2,-d/2],[-w/2,-d/2]].map(([a,q])=>[a,Y,q]);
      for(let i=0;i<4;i++){const p=e[i],q=e[(i+1)%4];pano(b,[p,q,c],vc,vm);viga(b,p,c,grueso*1.3,grueso*1.6,marco,'metal');
        const n=Math.max(1,Math.round(dist(p,q)/modulo));for(let k=1;k<n;k++){const t=k/n,m=1-Math.abs(2*t-1),a=[0,1,2].map(j=>mezcla(p[j],q[j],t)),dest=[0,1,2].map(j=>a[j]+(c[j]-(p[j]+q[j])/2)*m);viga(b,a,dest,grueso*.7,grueso,marco,'metal')}
        for(const h of [.33,.66])viga(b,[0,1,2].map(j=>mezcla(p[j],c[j],h)),[0,1,2].map(j=>mezcla(q[j],c[j],h)),grueso*.7,grueso,marco,'metal')}
      return;
    }
    const perfil=tipo==='boveda'?perfilArco('rebajado',w,alto,10):tipo==='diente'?[[-w/2,0],[-w/2+.1,alto],[w/2,0]]:[[-w/2,0],[0,alto],[w/2,0]];
    for(let i=1;i<perfil.length;i++){const [a,c]=perfil[i-1],[e,f]=perfil[i];pano(b,[[a,Y+c,-d/2],[a,Y+c,d/2],[e,Y+f,d/2],[e,Y+f,-d/2]],vc,vm)}
    const n=Math.max(1,Math.round(d/modulo));
    for(let k=0;k<=n;k++)for(let i=1;i<perfil.length;i++){const Z=-d/2+d*k/n;viga(b,[perfil[i-1][0],Y+perfil[i-1][1],Z],[perfil[i][0],Y+perfil[i][1],Z],grueso*.8,grueso*1.2,marco,'metal')}
    for(const [i,p] of perfil.entries())b.box(p[0],Y+p[1],0,i&&i<perfil.length-1?grueso*(tipo==='boveda'?.6:1.6):grueso,grueso*1.3,d,marco,'metal');
    for(const s of [-1,1])caraConHuecos(b,[...perfil],[],{z:s*d/2,color:vc,mat:vm,voltear:s<0});
  });
}
// Marquesina adosada a la fachada (z = 0), hacia +z. tipo: hierro (ménsulas y vidrio) | losa | tirantes
export function marquesina(b,{largo,vuelo=3,y=3.6,x=0,z=0,tipo='hierro',modulo=2.4,color=0x39474b,vidrio=0x9dbcc4,canto=.22,caida=.25}){
  b.at(x,0,z,0,()=>{
    if(tipo==='losa'){b.box(0,y+canto/2,vuelo/2,largo,canto,vuelo,color,'paint');b.box(0,y-.02,vuelo/2,largo-.3,.03,vuelo-.3,0xe9e4d8,'paint');b.box(0,y-.05,vuelo*.6,largo-1,.03,.12,0xffefd0,'light');return}
    const n=Math.max(1,Math.round(largo/modulo));
    pano(b,[[-largo/2,y-caida,vuelo],[largo/2,y-caida,vuelo],[largo/2,y,0],[-largo/2,y,0]],vidrio,'skylight');
    for(let i=0;i<=n;i++){
      const X=-largo/2+largo*i/n;viga(b,[X,y-.03,0],[X,y-caida-.03,vuelo],.07,.13,color,'metal');
      if(tipo==='tirantes')viga(b,[X,y+vuelo*.55,0],[X,y-caida*.75,vuelo*.8],.035,.035,color,'metal',{forma:'barra'});
      else{const m=perfilArco('medio',2,1,6).slice(3).map(([u,v])=>[X,y-1.05*vuelo*.45+v*vuelo*.42,vuelo*.55*(1-u)]);tubo(b,m.reverse(),.032,{color,mat:'metal',lados:5});viga(b,[X,y-vuelo*.5,.03],[X,y,.03],.07,.06,color,'metal')}
    }
    b.box(0,y-caida-.06,vuelo,largo+.1,.2,.09,color,'metal');b.box(0,y,.04,largo,.14,.08,color,'metal');b.box(0,y-caida*.5,vuelo/2,largo,.05,.05,color,'metal');
  });
}

// ---------------------------------------------------------------- Cerramientos ligeros
// Muro cortina en z = 0. paso(x,y,i,j) puede devolver {vidrio, color, mat} o null (hueco) para cada paño.
export function muroCortina(b,{largo,alto,modulo=1.5,altoModulo=1.6,y=0,marco=0x9aa1a4,matMarco='aluminium',vidrio=0x6d8f9b,mat='glass',grueso=.06,fondo=.14,variacion=.06,paso=null,montante=true,travesano=true}){
  const n=Math.max(1,Math.round(largo/modulo)),m=Math.max(1,Math.round(alto/altoModulo)),w=largo/n,h=alto/m,r=seeded('cortina '+largo+alto);
  for(let j=0;j<m;j++)for(let i=0;i<n;i++){
    const X=-largo/2+w*(i+.5),Y=y+h*(j+.5),p=paso?paso(X,Y,i,j):{};if(p===null)continue;
    b.wall(X,Y,0,w,h,p.color??tone(vidrio,1-variacion+r()*2*variacion),p.mat??mat);
  }
  if(montante)for(let i=0;i<=n;i++)b.box(-largo/2+w*i,y+alto/2,0,grueso,alto,fondo,marco,matMarco);
  if(travesano)for(let j=0;j<=m;j++)b.box(0,y+h*j,.004,largo,grueso,fondo*.8,marco,matMarco);
}
// Lamas paralelas delante de z = 0. eje 'x' (horizontales) o 'y' (verticales). giro en grados.
export function lamas(b,{largo,alto,y=0,z=.2,paso=.4,ancho=.3,grueso=.03,giro=35,eje='x',color=0xb9bfc0,mat='aluminium',montantes=3}){
  const a=giro*PI/180;
  if(eje==='x'){repartir(y,y+alto,paso,Y=>b.box(0,Y,z,largo,grueso,ancho,color,mat,0,a));if(montantes)repartir(-largo/2,largo/2,montantes,X=>b.box(X,y+alto/2,z-ancho*.45,.05,alto,.06,color,mat))}
  else repartir(-largo/2,largo/2,paso,X=>b.box(X,y+alto/2,z,grueso,alto,ancho,color,mat,a));
}
// Caja con UV en metros en las seis caras: para bloques con ladrillo, piedra, madera…
export function bloque(b,x,y,z,w,h,d,color=BLANCO,mat='paint',yaw=0){
  b.at(x,y,z,yaw,()=>{
    for(const [q,yw,W] of [[d/2,0,w],[d/2,PI,w],[w/2,PI/2,d],[w/2,-PI/2,d]])b.at(0,0,0,yw,()=>b.wall(0,0,q,W,h,color,mat,0,[[-W/2,-h/2],[W/2,-h/2],[W/2,h/2],[-W/2,h/2]]));
    b.floor(0,h/2,0,w,d,color,mat,[[0,0],[w,0],[w,d],[0,d]]);b.panel([[-w/2,-h/2,-d/2],[w/2,-h/2,-d/2],[w/2,-h/2,d/2],[-w/2,-h/2,d/2]],color,mat);
  });
}

// ---------------------------------------------------------------- Detalles
// Reloj de estación con la hora del juego. Se pone en marcha solo con look.signs.refresh del visor.
export function reloj(b,x,y,z,diametro,minuto,yaw=0,{aro=0x2f3a3d,fondo=.18,doble=false,brazo=0}={}){
  const item=b.look.sign(1,1,String(Math.floor(minuto)),{style:'clock',bg:'#faf9f0',resolution:diametro>1.4?384:192}),R=diametro/2,[A,,C]=item.uv,n=40;
  b.at(x,y,z,yaw,()=>{
    for(const s of doble?[1,-1]:[1])b.at(0,0,0,s<0?PI:0,()=>{
      const p=[],uv=[];
      for(let i=0;i<n;i++){const a=i/n*TAU,c=Math.cos(a),e=Math.sin(a);p.push([R*c,R*e,fondo/2+.004]);uv.push([mezcla(A[0],C[0],.5+.46*c),mezcla(A[1],C[1],.5+.46*e)])}
      b.panel(p,BLANCO,item.material,uv);
    });
    b.transformed(new T.Matrix4().makeRotationX(PI/2),()=>revolucion(b,[[R*.985,-fondo/2-.02],[R*1.1,-fondo/2-.02],[R*1.12,0],[R*1.1,fondo/2+.03],[R*.985,fondo/2+.03],[R*.97,fondo/2]],{n,color:aro,mat:'metal'}));
    if(!doble)b.transformed(new T.Matrix4().makeRotationX(PI/2),()=>revolucion(b,[[0,-fondo/2],[R,-fondo/2]],{n,color:aro,mat:'metal'}));
    if(brazo)b.box(0,R*1.05+brazo/2,0,.09,brazo,.09,aro,'metal');
  });
}
// Letras corpóreas: contornos sacados del lienzo por marching squares y extruidos. Se cachean por texto y letra.
const cacheLetras=new Map();
function trazar(texto,fuente,peso){
  const clave=[texto,fuente,peso].join('|');if(cacheLetras.has(clave))return cacheLetras.get(clave);
  const px=96,c0=canvasOf(8,8).getContext('2d');c0.font=peso+' '+px+'px '+fuente;
  const w=Math.ceil(c0.measureText(texto).width)+24,h=Math.round(px*1.5),c=canvasOf(w,h),g=c.getContext('2d',{willReadFrequently:true});
  g.font=peso+' '+px+'px '+fuente;g.fillStyle='#fff';g.textBaseline='alphabetic';g.fillText(texto,12,px*1.1);
  const d=g.getImageData(0,0,w,h).data,A=(x,y)=>d[(y*w+x)*4+3]/255-.5,sig=new Map();
  // Cada celda aporta segmentos orientados con el interior a la izquierda.
  const cruce=(x0,y0,x1,y1)=>{const a=A(x0,y0),e=A(x1,y1),t=a/(a-e);return [x0+(x1-x0)*t,y0+(y1-y0)*t]};
  const k=p=>p[0].toFixed(4)+','+p[1].toFixed(4);
  for(let y=0;y<h-1;y++)for(let x=0;x<w-1;x++){
    const s=(A(x,y)>0?1:0)|(A(x+1,y)>0?2:0)|(A(x+1,y+1)>0?4:0)|(A(x,y+1)>0?8:0);if(!s||s===15)continue;
    const N=()=>cruce(x,y,x+1,y),E=()=>cruce(x+1,y,x+1,y+1),S=()=>cruce(x,y+1,x+1,y+1),O=()=>cruce(x,y,x,y+1);
    const seg={1:[[O,N]],2:[[N,E]],3:[[O,E]],4:[[E,S]],5:[[O,N],[E,S]],6:[[N,S]],7:[[O,S]],8:[[S,O]],9:[[S,N]],10:[[N,E],[S,O]],11:[[S,E]],12:[[E,O]],13:[[E,N]],14:[[N,O]]}[s];
    for(const [p,q] of seg){const a=p(),e=q();sig.set(k(a),{p:a,q:k(e)})}
  }
  const lazos=[];
  while(sig.size){
    const [ini]=sig.keys(),l=[];let q=ini;
    while(sig.has(q)){const e=sig.get(q);sig.delete(q);l.push([e.p[0]/px,(px*1.1-e.p[1])/px]);q=e.q}
    if(l.length>5)lazos.push(simplificar(l,.006));
  }
  const ext=lazos.filter(l=>area2(l)>0),hue=lazos.filter(l=>area2(l)<0);
  const dentro=(p,q)=>{let r=false;for(let i=0,j=q.length-1;i<q.length;j=i++)if(q[i][1]>p[1]!==q[j][1]>p[1]&&p[0]<(q[j][0]-q[i][0])*(p[1]-q[i][1])/(q[j][1]-q[i][1])+q[i][0])r=!r;return r};
  const xs=lazos.flat().map(p=>p[0]),r={piezas:ext.map(e=>({contorno:e,huecos:hue.filter(q=>dentro(q[0],e))})),x0:Math.min(...xs),x1:Math.max(...xs)};
  if(document.fonts?.status==='loaded')cacheLetras.set(clave,r);
  return r;
}
function simplificar(p,tol){ // Douglas-Peucker en lazo cerrado
  const m=Math.floor(p.length/2),f=(a,i,j)=>{
    let d=0,k=-1;const [x0,y0]=a[i],[x1,y1]=a[j],l=Math.hypot(x1-x0,y1-y0)||1e-9;
    for(let q=i+1;q<j;q++){const e=Math.abs((x1-x0)*(y0-a[q][1])-(x0-a[q][0])*(y1-y0))/l;if(e>d){d=e;k=q}}
    return d>tol?[...f(a,i,k),...f(a,k,j).slice(1)]:[a[i],a[j]]};
  const q=[...p,p[0]];return [...f(q,0,m),...f(q,m,p.length).slice(1,-1)];
}
// `alto` es la altura de la mayúscula. Centrado en x, base de la letra en y, cara delantera en z + fondo.
export function letras(b,texto,{x=0,y=0,z=0,alto=.6,fondo=.1,color=0x26323a,mat='metal',fuente='Manrope, Inter, Arial, sans-serif',peso=700,anchoMax=Infinity,espacio=0,colorCanto=null}={}){
  const t=trazar(espacio?[...texto].join(String.fromCharCode(8202).repeat(espacio)):texto,fuente,peso),e=alto/.72;let ex=e,w=(t.x1-t.x0)*e;
  if(w>anchoMax){ex=e*anchoMax/w;w=anchoMax}
  const m=p=>[x+(p[0]-(t.x0+t.x1)/2)*ex,y+p[1]*e];
  for(const p of t.piezas)extruir(b,p.contorno.map(m),{huecos:p.huecos.map(h=>h.map(m)),z:z+fondo,fondo,color,mat,colorCanto:colorCanto??tone(color,.8),trasera:false,arista:40});
  return w;
}
// Bajorrelieve: pinta(g,ancho,alto) dibuja en gris (negro = fondo) y se convierte en volumen.
export function relieve(b,{x=0,y=0,z=0,w,h,fondo=.12,nu=48,nv=48,color=BLANCO,mat='paint',suavizado=2,pinta}){
  const c=canvasOf(nu*4,nv*4),g=c.getContext('2d',{willReadFrequently:true});g.fillStyle='#000';g.fillRect(0,0,c.width,c.height);
  if('filter' in g&&suavizado)g.filter='blur('+suavizado+'px)';
  pinta(g,c.width,c.height);
  const d=g.getImageData(0,0,c.width,c.height).data,A=(u,v)=>d[(Math.min(c.height-1,Math.round((1-v)*(c.height-1)))*c.width+Math.min(c.width-1,Math.round(u*(c.width-1))))*4]/255;
  superficie(b,(u,v)=>{const a=u===0||v===0||u===1||v===1?0:A(u,v);return [x+w*(u-.5),y+h*v,z+fondo*a]},{nu,nv,color:typeof color==='function'?color:(u,v)=>tone(color,.78+.3*A(u,v)),mat});
}
// Vidriera: pinta(g,ancho,alto,noche) dibuja en un lienzo propio; brilla con la luz de detrás.
// contorno: polígono [[x,y]…] (por ejemplo, contornoHueco) o w × h con base en y.
export function vidriera(b,nombre,{x=0,y=0,z=0,w,h,contorno=null,pinta,px=2048,brillo=.55,opaca=true}){
  const look=b.look,clave='vidriera:'+nombre,c0=contorno||rect2(x,y,w,h),xs=c0.map(p=>p[0]),ys=c0.map(p=>p[1]);
  const a=Math.min(...xs),e=Math.min(...ys),W=Math.max(...xs)-a,H=Math.max(...ys)-e;
  if(!look.materials.has(clave)){
    const l=(look.detailed?px:px/2)/Math.max(W,H),c=canvasOf(Math.round(W*l),Math.round(H*l)),g=c.getContext('2d');
    pinta(g,c.width,c.height,look.night);
    const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=look.detailed?8:2;
    const m=new T.MeshStandardMaterial({color:0xffffff,map:t,emissive:0xffffff,emissiveMap:t,emissiveIntensity:look.night?brillo*1.5:brillo,roughness:.22,metalness:.05,side:T.DoubleSide,vertexColors:true});
    m.name='Vidriera '+nombre;m.userData.noCast=!opaca;look.materials.set(clave,m);
  }
  caraConHuecos(b,c0,[],{z,mat:look.materials.get(clave),uv:p=>[(p[0]-a)/W,(p[1]-e)/H]});
}
// Trazos de plomo sobre una vidriera ya coloreada.
export function emplomado(g,lineas,grosor=3,color='#1b1c1e'){g.strokeStyle=color;g.lineWidth=grosor;g.lineJoin=g.lineCap='round';for(const l of lineas){g.beginPath();l.forEach((p,i)=>g[i?'lineTo':'moveTo'](...p));g.stroke()}}

// ---------------------------------------------------------------- Colocación
// Recorre las cuatro caras de un rectángulo ya situado (dentro de paired o footprint) con z hacia fuera.
// fn(ancho, cara) con cara: 'frente' (-z, la principal del plano), 'dorso', 'derecha' (+x), 'izquierda'.
export function porCaras(b,r,fn,caras=['frente','dorso','derecha','izquierda']){
  const c={frente:[0,-r.d/2,PI,r.w],dorso:[0,r.d/2,0,r.w],derecha:[r.w/2,0,PI/2,r.d],izquierda:[-r.w/2,0,-PI/2,r.d]};
  for(const k of caras){const [x,z,yaw,l]=c[k];b.at(x,0,z,yaw,()=>fn(l,k))}
}
