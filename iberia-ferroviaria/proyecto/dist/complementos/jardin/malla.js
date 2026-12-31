// Constructor de mallas vegetales. Todo en metros, Y arriba y con semilla.
// Cada vértice lleva posición, normal, color lineal, UV dentro del atlas y «viento»
// (x = cuánto se deja mover, y = fase propia, z = luz ambiente que le llega).
import * as T from '../../estaciones/vendor/three.js';

const {sin,cos,pow,min,max,PI,hypot}=Math;
export const TAU=PI*2;
export const mezcla=(a,b,t)=>a+(b-a)*t;
export const limita=(v,a=0,b=1)=>v<a?a:v>b?b:v;

// --- Atlas de 4 × 7 losetas. El dibujo de cada una está en texturas.js.
export const LOSETAS={ancha:0,platano:1,foliolo:2,pinna:3,monstera:4,calatea:5,tallo:6,anillado:7,
  fibra:8,corteza:9,camuflaje:10,petalo:11,ramaHoja:12,ramaAguja:13,ramaEscama:14,ramaMenuda:15,
  peine:16,peineHelecho:17,ramaTilo:18,ramaFicus:19,
  peineLejos:20,ramaNaranjo:21,peineAncho:22,yagua:23,
  ramaDesnuda:24,ramaPlatano:25};
export const COLUMNAS=4,FILAS=7;
const ORILLA=.012;
// [u0, v0, ancho, alto] de la loseta dentro del atlas.
export function loseta(nombre){
  const n=LOSETAS[nombre]??0;
  return [(n%COLUMNAS+ORILLA)/COLUMNAS,(Math.floor(n/COLUMNAS)+ORILLA)/FILAS,(1-2*ORILLA)/COLUMNAS,(1-2*ORILLA)/FILAS];
}

// --- Color: de sRGB a lineal una sola vez.
const tabla=new Map();
export function tinta(hex){
  let c=tabla.get(hex);
  if(!c){const q=new T.Color(hex);c=[q.r,q.g,q.b];tabla.set(hex,c)}
  return c;
}
export const funde=(a,b,t)=>{const p=Array.isArray(a)?a:tinta(a),q=Array.isArray(b)?b:tinta(b);return [mezcla(p[0],q[0],t),mezcla(p[1],q[1],t),mezcla(p[2],q[2],t)]};

export class Malla{
  constructor(){this.p=[];this.n=[];this.c=[];this.u=[];this.v=[];this.i=[];this.nv=0}
  get triangulos(){return this.i.length/3}
  // color: siempre [r,g,b] lineal; ver tinta() y funde().
  vertice(x,y,z,u,v,color,luz=1,peso=0,fase=0,nx=0,ny=0,nz=0){
    this.p.push(x,y,z);this.n.push(nx,ny,nz);this.u.push(u,v);
    this.c.push(color[0],color[1],color[2]);this.v.push(peso,fase,luz);
    return this.nv++;
  }
  tri(a,b,c){this.i.push(a,b,c)}
  quad(a,b,c,d){this.i.push(a,b,c,a,c,d)}
  // Normales suaves del tramo que va del vértice y el índice dados hasta el final.
  suaviza(v0,i0){
    const {p,n,i}=this;
    for(let k=i0;k<i.length;k+=3){
      const a=i[k]*3,b=i[k+1]*3,c=i[k+2]*3;
      const ux=p[b]-p[a],uy=p[b+1]-p[a+1],uz=p[b+2]-p[a+2];
      const vx=p[c]-p[a],vy=p[c+1]-p[a+1],vz=p[c+2]-p[a+2];
      const x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx;
      for(const q of [a,b,c]){n[q]+=x;n[q+1]+=y;n[q+2]+=z}
    }
    for(let k=v0*3;k<n.length;k+=3){
      const l=hypot(n[k],n[k+1],n[k+2])||1;
      n[k]/=l;n[k+1]/=l;n[k+2]/=l;
    }
  }
  // Inclina las normales hacia fuera de un centro: las copas leen como un volumen.
  abomba(v0,cx,cy,cz,k){
    const {p,n}=this;
    for(let q=v0*3;q<n.length;q+=3){
      let x=p[q]-cx,y=p[q+1]-cy,z=p[q+2]-cz;const l=hypot(x,y,z)||1;
      x=n[q]*(1-k)+x/l*k;y=n[q+1]*(1-k)+y/l*k;z=n[q+2]*(1-k)+z/l*k;
      const m=hypot(x,y,z)||1;n[q]=x/m;n[q+1]=y/m;n[q+2]=z/m;
    }
  }
  // Incorpora otra malla girada, escalada y trasladada.
  suma(o,x=0,y=0,z=0,giro=0,s=1,luz=1){
    const c=cos(giro),q=sin(giro),b=this.nv;
    for(let k=0;k<o.nv;k++){
      const a=k*3,px=o.p[a]*s,pz=o.p[a+2]*s,nx=o.n[a],nz=o.n[a+2];
      this.p.push(c*px+q*pz+x,o.p[a+1]*s+y,-q*px+c*pz+z);
      this.n.push(c*nx+q*nz,o.n[a+1],-q*nx+c*nz);
      this.c.push(o.c[a],o.c[a+1],o.c[a+2]);
      this.v.push(o.v[a],o.v[a+1],o.v[a+2]*luz);
      this.u.push(o.u[k*2],o.u[k*2+1]);
    }
    for(const k of o.i)this.i.push(k+b);
    this.nv+=o.nv;
  }
  datos(){
    const d={p:new Float32Array(this.p),n:new Float32Array(this.n),c:new Float32Array(this.c),
      u:new Float32Array(this.u),v:new Float32Array(this.v),
      i:this.nv<65536?new Uint16Array(this.i):new Uint32Array(this.i)};
    let r=0,alto=0,h=0;
    for(let k=0;k<d.p.length;k+=3){r=max(r,hypot(d.p[k],d.p[k+2]));alto=max(alto,d.p[k+1]);h=min(h,d.p[k+1])}
    d.radio=r;d.alto=alto;d.bajo=h;d.triangulos=d.i.length/3;
    return d;
  }
}
export function geometria(d){
  const g=new T.BufferGeometry();
  g.setIndex(new T.BufferAttribute(d.i,1));
  g.setAttribute('position',new T.BufferAttribute(d.p,3));
  g.setAttribute('normal',new T.BufferAttribute(d.n,3));
  g.setAttribute('color',new T.BufferAttribute(d.c,3));
  g.setAttribute('uv',new T.BufferAttribute(d.u,2));
  g.setAttribute('viento',new T.BufferAttribute(d.v,3));
  return g;
}

// --- Formas -------------------------------------------------------------------

// Perfiles de anchura: t de 0 (base) a 1 (punta), valor de 0 a 1.
export const perfiles={
  lanza:t=>pow(sin(PI*pow(t,.72)),.82),
  huevo:t=>pow(sin(PI*pow(t,.62)),.72),
  remo:t=>pow(min(1,t*5.5),.55)*pow(max(0,1-pow(t,5.5)),.62)*(.86+.14*sin(PI*t)),
  corazon:t=>pow(min(1,t*7+.34),.6)*pow(max(0,1-pow(t,1.75)),.8),
  cinta:t=>pow(min(1,t*6+.25),.5)*pow(max(0,1-pow(t,3)),.75)
};

// Eje curvo que sale con un rumbo y un alza (radianes) y cae con la distancia.
export function eje({base,rumbo,alza,largo,caida=0,curva=1.4,desvio=0},n){
  const pts=[];let [x,y,z]=base;
  for(let i=0;i<=n;i++){
    const t=i/n,a=alza-caida*pow(t,curva),r=rumbo+desvio*t;
    const dx=cos(r)*cos(a),dy=sin(a),dz=sin(r)*cos(a);
    pts.push({x,y,z,t,dx,dy,dz,
      lx:-sin(r),ly:0,lz:cos(r),                                 // lateral, siempre horizontal
      ux:-cos(r)*sin(a),uy:cos(a),uz:-sin(r)*sin(a)});             // haz de la hoja
    const p=largo/n,t2=(i+.5)/n,b=alza-caida*pow(t2,curva),r2=rumbo+desvio*t2;
    x+=cos(r2)*cos(b)*p;y+=sin(b)*p;z+=sin(r2)*cos(b)*p;
  }
  return pts;
}

// Hoja entera: tres vértices por sección (borde, nervio, borde).
export function hoja(m,o){
  const {ancho,perfil=perfiles.lanza,pliegue=.3,giro=0,n=5,color,punta=color,borde=null,
    tile='ancha',onda=0,peso=[0,1],luz=[1,1],fase=0,recorte=null,v0=0,v1=1}=o;
  const e=eje(o,n),[tu,tv,ts,tz]=loseta(tile),vi=m.nv,ii=m.i.length,cg=cos(giro),sg=sin(giro);
  let previo=null;
  for(let k=0;k<=n;k++){
    const q=e[k],t=q.t;
    // Se gira el marco lateral alrededor del eje.
    const lx=q.lx*cg+q.ux*sg,ly=q.ly*cg+q.uy*sg,lz=q.lz*cg+q.uz*sg;
    const ux=q.ux*cg-q.lx*sg,uy=q.uy*cg-q.ly*sg,uz=q.uz*cg-q.lz*sg;
    const w=k===n?0:ancho*.5*perfil(t)*(recorte?recorte(k,n):1);
    const col=funde(color,punta,t),lz2=mezcla(luz[0],luz[1],t),pe=mezcla(peso[0],peso[1],t*t);
    const v=tv+tz*mezcla(v0,v1,t);
    if(k===n){const a=m.vertice(q.x,q.y,q.z,tu+ts*.5,v,col,lz2,pe,fase);m.tri(previo[0],previo[1],a);m.tri(previo[1],previo[2],a);break}
    const c=cos(pliegue),s=sin(pliegue),o1=onda*sin(k*2.4+fase*9),o2=onda*sin(k*2.1+2+fase*7);
    const cb=borde?funde(col,borde,.6):col;
    const L=m.vertice(q.x-lx*w*c+ux*w*(s+o1),q.y-ly*w*c+uy*w*(s+o1),q.z-lz*w*c+uz*w*(s+o1),tu,v,cb,lz2,pe,fase);
    const C=m.vertice(q.x,q.y,q.z,tu+ts*.5,v,col,lz2*.94,pe,fase);
    const R=m.vertice(q.x+lx*w*c+ux*w*(s+o2),q.y+ly*w*c+uy*w*(s+o2),q.z+lz*w*c+uz*w*(s+o2),tu+ts,v,cb,lz2,pe,fase);
    if(previo){m.quad(previo[0],previo[1],C,L);m.quad(previo[1],previo[2],R,C)}
    previo=[L,C,R];
  }
  m.suaviza(vi,ii);
  return e[n];
}
// Hoja mínima: un rombo plegado de cuatro triángulos (dos si no se pliega).
export function rombo(m,o){
  const {ancho,pliegue=.25,color,punta=color,tile='ancha',peso=[0,1],luz=[1,1],fase=0,medio=.42,giro=0}=o;
  const e=eje(o,2),[tu,tv,ts,tz]=loseta(tile),vi=m.nv,ii=m.i.length,q=e[1],w=ancho*.5;
  const cg=cos(giro),sg=sin(giro),c=cos(pliegue)*w,s=sin(pliegue)*w;
  const lx=q.lx*cg+q.ux*sg,ly=q.uy*sg,lz=q.lz*cg+q.uz*sg,ux=q.ux*cg-q.lx*sg,uy=q.uy*cg,uz=q.uz*cg-q.lz*sg;
  const a=m.vertice(e[0].x,e[0].y,e[0].z,tu+ts*.5,tv,funde(color,color,0),luz[0],peso[0],fase);
  const bx=mezcla(e[0].x,q.x,medio*2),by=mezcla(e[0].y,q.y,medio*2),bz=mezcla(e[0].z,q.z,medio*2);
  const col=funde(color,punta,.5),l2=(luz[0]+luz[1])/2,p2=mezcla(peso[0],peso[1],.3);
  const L=m.vertice(bx-lx*c+ux*s,by-ly*c+uy*s,bz-lz*c+uz*s,tu+ts*.04,tv+tz*medio,col,l2,p2,fase);
  const R=m.vertice(bx+lx*c+ux*s,by+ly*c+uy*s,bz+lz*c+uz*s,tu+ts*.96,tv+tz*medio,col,l2,p2,fase);
  const b=m.vertice(e[2].x,e[2].y,e[2].z,tu+ts*.5,tv+tz,funde(punta,punta,0),luz[1],peso[1],fase);
  if(pliegue){const C=m.vertice(q.x,q.y,q.z,tu+ts*.5,tv+tz*.5,col,l2*.94,p2,fase);m.tri(a,C,L);m.tri(a,R,C);m.tri(L,C,b);m.tri(C,R,b)}
  else{m.tri(a,R,L);m.tri(L,R,b)}
  m.suaviza(vi,ii);
}

// Tubo por una lista de puntos [x,y,z,radio]. La loseta se repite por tramos, en espejo.
export function tubo(m,pts,{lados=8,color,colorAlto=color,tile='tallo',luz=[1,1],peso=[0,0],fase=0,tapa=false,vueltas=1,costilla=0}){
  const [tu,tv,ts,tz]=loseta(tile),n=pts.length-1,vi=m.nv,ii=m.i.length;let previo=null;
  for(let k=0;k<=n;k++){
    const a=pts[max(0,k-1)],b=pts[min(n,k+1)],p=pts[k],t=k/n;
    let dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2];const l=hypot(dx,dy,dz)||1;dx/=l;dy/=l;dz/=l;
    // Base ortonormal estable aunque el tubo sea vertical.
    let ax=abs1(dy)<.9?0:1,ay=abs1(dy)<.9?1:0;
    let sx=ay*dz,sy=-ax*dz,sz=ax*dy-ay*dx;const q=hypot(sx,sy,sz)||1;sx/=q;sy/=q;sz/=q;
    const wx=dy*sz-dz*sy,wy=dz*sx-dx*sz,wz=dx*sy-dy*sx;
    const fila=[],col=funde(color,colorAlto,t),lu=mezcla(luz[0],luz[1],t),pe=mezcla(peso[0],peso[1],t*t);
    for(let j=0;j<=lados;j++){
      const f=j/lados*TAU,r=p[3]*(1+(costilla?costilla*cos(f*3):0)),c=cos(f),s=sin(f);
      const u=(j/lados*vueltas)%2,nx=sx*c+wx*s,ny=sy*c+wy*s,nz=sz*c+wz*s;
      fila.push(m.vertice(p[0]+nx*r,p[1]+ny*r,p[2]+nz*r,tu+ts*(u>1?2-u:u),tv+tz*(k%2),col,lu,pe,fase,nx,ny,nz));
    }
    if(previo)for(let j=0;j<lados;j++)m.quad(previo[j],fila[j],fila[j+1],previo[j+1]);
    previo=fila;
  }
  if(tapa){
    const p=pts[n],c=m.vertice(p[0],p[1],p[2],tu+ts*.5,tv+tz*.5,funde(colorAlto,colorAlto,0),luz[1],peso[1],fase,0,1,0);
    for(let j=0;j<lados;j++)m.tri(previo[j],c,previo[j+1]);
  }
  for(let k=ii;k<m.i.length;k+=3){const a=m.i[k+1];m.i[k+1]=m.i[k+2];m.i[k+2]=a}   // cara exterior al frente
}
const abs1=Math.abs;

// Fronda pinnada: raquis arqueado y folíolos a los dos lados.
//   pares, folio {largo, ancho, abre:[base,punta], V, cae}. Detalle 0: cada folíolo es una malla;
//   1 y 2: dos tiras con la textura «peine», que se dibujan con el material de recorte.
export function fronda(m,o){
  const {r,largo,pares,folio,color,punta=color,raquis=0x8a8f4a,grosor=.018,fase=0,desde=.12,
    luz=[.6,1],peso=[0,1],detalle=0,giro=0,plumosa=0,tile='foliolo',forma=t=>pow(sin(PI*pow(limita(t),.78)*.94+.12),.62)}=o;
  const nr=detalle===0?9:detalle===1?6:3,e=eje(o,nr);
  const en=t=>{const f=limita(t)*nr,k=min(nr-1,Math.floor(f)),q=f-k,a=e[k],b=e[k+1],s={};for(const g of ['x','y','z','dx','dy','dz','lx','ly','lz','ux','uy','uz'])s[g]=mezcla(a[g],b[g],q);return s};
  // Raquis: tubo de tres caras cerca, cinta a distancia media, nada lejos.
  if(detalle===0)tubo(m,e.map(q=>[q.x,q.y,q.z,grosor*(1.1-.92*q.t)]),{lados:3,color:tinta(raquis),colorAlto:funde(raquis,color,.7),luz,peso,fase,tile:'tallo'});
  const cg=cos(giro),sg=sin(giro);
  // Dirección de los folíolos de un lado en el punto t del raquis (tt = 0 en el primero, 1 en la punta).
  const rumboFolio=(q,tt,lado,V,az)=>{
    const abre=mezcla(folio.abre[0],folio.abre[1],pow(tt,1.15))+az,ca=cos(abre),sa=sin(abre),cv=cos(V),sv=sin(V);
    const lx=q.lx*cg+q.ux*sg,ly=q.uy*sg,lz=q.lz*cg+q.uz*sg,ux=q.ux*cg-q.lx*sg,uy=q.uy*cg,uz=q.uz*cg-q.lz*sg;
    const dx=q.dx*ca+(lx*lado*cv+ux*sv)*sa,dy=q.dy*ca+(ly*lado*cv+uy*sv)*sa,dz=q.dz*ca+(lz*lado*cv+uz*sv)*sa,h=hypot(dx,dy,dz)||1;
    return [dx/h,dy/h,dz/h];
  };
  if(detalle>0){
    // A media distancia y lejos: dos tiras por fronda con los folíolos recortados en la textura.
    const ns=detalle===1?6:3,cortes=detalle===1?[0,.5,1]:[0,1],[tu,tv,ts,tz]=loseta(o.peine||(detalle===1?'peine':'peineLejos'));
    for(const lado of [-1,1]){
      const vi=m.nv,ii=m.i.length,az=r?(r()-.5)*.16:0;let previo=null;
      for(let k=0;k<=ns;k++){
        const tt=k/ns,t=desde+(1-desde)*tt,q=en(t),L=folio.largo*max(.10,forma(tt))*(k===ns?.8:1),V=folio.V*(1-.35*tt)+az+(plumosa?plumosa*.5*sin(k*2.6+fase*9):0);
        const [dx,dy,dz]=rumboFolio(q,min(.94,tt),lado,V,az*.6),col=funde(color,punta,tt*.6+.18),fila=[];
        for(const u of cortes){
          const g=folio.cae*L*u*u,c=1-.18*folio.cae*u*u;
          fila.push(m.vertice(q.x+dx*L*u*c,q.y+dy*L*u*c-g,q.z+dz*L*u*c,tu+ts*u,tv+tz*tt,col,mezcla(luz[0],luz[1],t)*(1-.1*(1-u)),mezcla(peso[0],peso[1],t*t)+.3*u*t,fase));
        }
        if(previo)for(let j=1;j<fila.length;j++)if(lado>0)m.quad(previo[j-1],previo[j],fila[j],fila[j-1]);else m.quad(previo[j],previo[j-1],fila[j-1],fila[j]);
        previo=fila;
      }
      m.suaviza(vi,ii);
    }
    return e[nr];
  }
  for(let k=0;k<pares;k++){
    const t=desde+(1-desde)*(k+.5)/pares,q=en(t),F=forma((t-desde)/(1-desde)),tt=(k+.5)/pares;
    for(const lado of [-1,1]){
      const az=r?r():.5,L=folio.largo*F*(.93+.14*az),W=folio.ancho*(.7+.3*F);
      const V=folio.V*(1-.35*tt)+(plumosa?((k%3)-1)*plumosa:0)+(az-.5)*.12;
      const [dx,dy,dz]=rumboFolio(q,tt,lado,V,(az-.5)*.16);
      // El ancho del folíolo va según el raquis.
      const pe=q.dx*dx+q.dy*dy+q.dz*dz;
      let wx=q.dx-dx*pe,wy=q.dy-dy*pe,wz=q.dz-dz*pe;
      const wl=hypot(wx,wy,wz)||1;wx=wx/wl*W*.5;wy=wy/wl*W*.5;wz=wz/wl*W*.5;
      folioloA(m,q,dx,dy,dz,wx,wy,wz,L,folio.cae*(.7+.6*az),{color:funde(color,punta,tt*.6+az*.35),luz:mezcla(luz[0],luz[1],t),
        peso:mezcla(peso[0],peso[1],t*t),fase:fase+tt*.4,detalle:o.simple?1:0,lado,tile});
    }
  }
  return e[nr];
}
function folioloA(m,q,dx,dy,dz,wx,wy,wz,L,cae,{color,luz,peso,fase,detalle,lado,tile}){
  const [tu,tv,ts,tz]=loseta(tile),vi=m.nv,ii=m.i.length;
  const P=(t,w,v)=>{
    const g=cae*L*t*t,s=1-.18*cae*t*t;
    return m.vertice(q.x+dx*L*t*s+wx*w,q.y+dy*L*t*s-g+wy*w,q.z+dz*L*t*s+wz*w,tu+ts*(.5+w*.46),tv+tz*t,color,luz*(1-.1*(1-t)),peso+.35*peso*t,fase);
  };
  if(detalle===0){
    const a=P(0,-.35),b=P(0,.35),c=P(.36,-1),d=P(.36,1),e=P(.72,-.78),f=P(.72,.78),g=P(1,0);
    if(lado>0){m.quad(a,b,d,c);m.quad(c,d,f,e);m.tri(e,f,g)}else{m.quad(b,a,c,d);m.quad(d,c,e,f);m.tri(f,e,g)}
  }else{
    const a=P(0,0),c=P(.45,-1),d=P(.45,1),g=P(1,0);
    if(lado>0){m.tri(a,d,c);m.tri(c,d,g)}else{m.tri(a,c,d);m.tri(d,c,g)}
  }
  m.suaviza(vi,ii);
}

// Hoja en abanico (livistona, washingtonia): segmentos plegados con las puntas colgando.
export function abanico(m,o){
  const {r,radio,rayos=26,apertura=5.1,color,punta=color,fase=0,detalle=0,luz=[.7,1],peso=[.1,1],cuelga=.5,hendido=.55}=o;
  const e=eje(o,1)[1],q={...eje({...o,largo:.01,caida:0,alza:o.alza-(o.caida||0)-(o.quiebro??.5)},1)[0]},[tu,tv,ts,tz]=loseta('foliolo');
  const vi=m.nv,ii=m.i.length,C=m.vertice(e.x,e.y,e.z,tu+ts*.5,tv,tinta(o.nudo??0x9aa05a),luz[0],peso[0],fase);
  const n=detalle===0?rayos:detalle===1?rayos*.6|0:rayos*.36|0;
  const punto=(a,d,h,col,u,v,l,pe)=>{
    const c=cos(a),s=sin(a),g=cuelga*radio*pow(d/radio,3.2)*(.6+.4*abs1(s));
    return m.vertice(e.x+(q.dx*c+q.lx*s)*d+q.ux*h,e.y+(q.dy*c+q.ly*s)*d+q.uy*h-g,e.z+(q.dz*c+q.lz*s)*d+q.uz*h,tu+ts*u,tv+tz*v,col,l,pe,fase);
  };
  const medio=funde(color,punta,.35),extremo=funde(punta,punta,0);let prev=null;
  for(let k=0;k<=n;k++){
    const a=(k/n-.5)*apertura,al=radio*(.86+.14*cos(a*.8))*(r?.93+.12*r():1);
    const valle=punto(a,al*hendido,0,medio,.02,hendido,mezcla(luz[0],luz[1],.6),mezcla(peso[0],peso[1],.35));
    if(prev!==null){
      const am=(k-.5)/n*apertura-.5*apertura;
      const cresta=punto(am,al*hendido,radio*.035,medio,.5,hendido,mezcla(luz[0],luz[1],.6),mezcla(peso[0],peso[1],.35));
      const p=punto(am+(r?(r()-.5)*.03:0),al,-radio*.02,extremo,.5,1,luz[1],peso[1]);
      m.tri(C,cresta,prev);m.tri(C,valle,cresta);m.tri(prev,cresta,p);m.tri(cresta,valle,p);
    }
    prev=valle;
  }
  m.suaviza(vi,ii);
}

// Tarjeta de ramillete: cuadrado abombado con hojas recortadas en la textura.
//   n = divisiones por lado (1 = dos triángulos, 2 = ocho con el centro levantado).
export function ramo(m,{x,y,z,rumbo,alza,lado,giro=0,tile='ramaHoja',color,punta=color,luz=[.8,1],peso=[.3,.8],fase=0,n=1,abomba=.22}){
  const [tu,tv,ts,tz]=loseta(tile),vi=m.nv,ii=m.i.length,cr=cos(rumbo),sr=sin(rumbo),ca=cos(alza),sa=sin(alza),cg=cos(giro),sg=sin(giro);
  // Normal de la tarjeta (nx,ny,nz) y sus dos ejes, girados en su plano.
  const nx=cr*ca,ny=sa,nz=sr*ca,ax=-sr,az=cr,bx=-cr*sa,by=ca,bz=-sr*sa,ids=[];
  for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
    const u=i/n,v=j/n,p=(u-.5)*lado,q=(v-.5)*lado,P=p*cg-q*sg,Q=p*sg+q*cg,h=n>1?abomba*lado*(1-2*((u-.5)**2+(v-.5)**2)*2):0;
    ids.push(m.vertice(x+ax*P+bx*Q+nx*h,y+by*Q+ny*h,z+az*P+bz*Q+nz*h,tu+ts*u,tv+tz*v,funde(color,punta,v),mezcla(luz[0],luz[1],v),mezcla(peso[0],peso[1],v),fase));
  }
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){const a=j*(n+1)+i;m.quad(ids[a],ids[a+1],ids[a+n+2],ids[a+n+1])}
  m.suaviza(vi,ii);
}
