// Jardín tropical de la nave histórica de Atocha: bancales de granito, tierra en montículo,
// riego, estanque y plantación por estratos. Mismo trazado de parterres que estaciones/garden.js.
import * as T from '../../estaciones/vendor/three.js';
import {footprint,centers} from '../../estaciones/geometry.js';
import {seeded} from '../../estaciones/layout.js';
import {bench,signBox} from '../../estaciones/infrastructure.js';
import {respira} from '../turno.js';
import {Campo} from './campo.js';
import {mantillo,agua} from './materiales.js';
import {tubo,Malla,geometria,tinta} from './malla.js';

const {sin,cos,PI,min,max,floor,hypot,sqrt}=Math;
const rango=(r,a,b)=>a+(b-a)*r();
const ALTO=.46,GRUESO=.36;                               // murete de granito, a altura de asiento
const granito=0xa3a6a6,cantera=0x84898a,hierro=0x2a3532;

// Murete con las UV en metros, coronación volada y junta en sombra.
function murete(b,x,z,w,d){
  const g=GRUESO,v=.035,y=ALTO,c=.09;
  const lado=(ax,az,bx,bz,nx,nz)=>{
    const px=nx*g*.5,pz=nz*g*.5,qx=nx*(g*.5+v),qz=nz*(g*.5+v),P=(X,Y,Z)=>[X,Y,Z];
    b.panel([P(ax+px,0,az+pz),P(bx+px,0,bz+pz),P(bx+px,y-c,bz+pz),P(ax+px,y-c,az+pz)],[0x6b7071,0x6b7071,cantera,cantera],'granite');
    b.panel([P(ax+px,y-c,az+pz),P(bx+px,y-c,bz+pz),P(bx+qx,y-c,bz+qz),P(ax+qx,y-c,az+qz)],0x4e5253,'granite');
    b.panel([P(ax+qx,y-c,az+qz),P(bx+qx,y-c,bz+qz),P(bx+qx,y-.012,bz+qz),P(ax+qx,y-.012,az+qz)],granito,'granite');
    b.panel([P(ax+qx,y-.012,az+qz),P(bx+qx,y-.012,bz+qz),P(bx+qx-nx*.014,y,bz+qz-nz*.014),P(ax+qx-nx*.014,y,az+qz-nz*.014)],0xb9bcbb,'granite');
  };
  const X=w*.5,Z=d*.5,e=g*.5+v;
  lado(x-X-e,z+Z,x+X+e,z+Z,0,1);lado(x+X+e,z-Z,x-X-e,z-Z,0,-1);
  lado(x+X,z+Z+e,x+X,z-Z-e,1,0);lado(x-X,z-Z-e,x-X,z+Z+e,-1,0);
  for(const s of [-1,1]){
    b.floor(x,y,z+s*Z,w+2*e,g+.04,granito,'granite');
    b.floor(x+s*X,y,z,g+.04,d-g-.04,granito,'granite');
  }
}
// Terreno del bancal: montículo suave con ondulación. Devuelve la función de cota.
function terreno(look,destino,x,z,w,d,ancla,r,hueco=null){
  const f1=r()*6,f2=r()*6,X=w*.5-GRUESO*.5+.02,Z=d*.5-GRUESO*.5+.02,cima=min(.62,w*.055);
  const cota=(px,pz)=>{
    const u=max(0,1-((px-x)/X)**2),v=max(0,1-((pz-z)/Z)**6),n=.5+.25*sin(px*1.3+f1)+.25*sin(pz*.9+f2)*cos(px*.7);
    let y=ALTO-.10+cima*u*v*(.45+.55*n)+.03*sin(px*5+f2)*sin(pz*4.3+f1)*u;
    if(hueco)y=min(y,ALTO-.10+max(0,hueco(px,pz)));
    return y;
  };
  const nx=max(2,Math.round(w/1.1)),nz=max(2,Math.round(d/1.4)),p=[],c=[],u=[],i=[];
  for(let j=0;j<=nz;j++)for(let k=0;k<=nx;k++){
    const px=x-X+2*X*k/nx,pz=z-Z+2*Z*j/nz,y=cota(px,pz),t=.62+.38*min(1,min(X-Math.abs(px-x),Z-Math.abs(pz-z))/.7);
    p.push(px,y,pz);c.push(t,t,t);u.push(px,pz);
    if(j&&k){const a=(j-1)*(nx+1)+k-1,b=a+nx+1;i.push(a,b,a+1,a+1,b,b+1)}
  }
  const g=new T.BufferGeometry();g.setIndex(i);
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.setAttribute('uv',new T.Float32BufferAttribute(u,2));
  g.computeVertexNormals();
  const m=new T.Mesh(g,mantillo(look));
  m.name='Tierra del jardín';m.receiveShadow=true;m.matrixAutoUpdate=false;m.matrix.copy(ancla);
  destino.add(m);
  return cota;
}
// Tubería de goteo, difusores y mástiles de nebulización.
function riego(b,x,z,w,d,cota,r){
  const n=max(1,Math.round(w/3.4));
  for(let k=0;k<n;k++){
    const px=x-w*.5+w*(k+.5)/n;let a=null;
    for(let q=z-d*.5+.5;q<z+d*.5-.4;q+=b.detailed?1.6:4){
      const c=[px+.16*sin(q*1.1+k),cota(px,q)+.018,q];
      if(a)b.tube(a,c,.011,0x2a201a,'paint');a=c;
    }
  }
  for(const s of [-1,1])centers(z-d*.5+1,z+d*.5-1,4.6,q=>{
    const px=x+s*(w*.5-.42),y=cota(px,q);
    b.column(px,y+.09,q,.013,.2,0x23282a,'paint','tube');b.column(px,y+.2,q,.022,.035,0x3d4446,'paint','tube');
  });
}
// Barandilla baja de hierro sobre el murete, como la que protege el jardín real.
function reja(b,x,z,w,d,lados){
  const y=ALTO,h=.34;
  const tramo=(ax,az,bx,bz)=>{
    const L=hypot(bx-ax,bz-az),n=max(1,Math.round(L/1.9));
    b.beam([ax,y+h,az],[bx,y+h,bz],.038,.018,hierro,'steel');b.beam([ax,y+h*.52,az],[bx,y+h*.52,bz],.012,.012,hierro,'steel');
    for(let i=0;i<=n;i++){const t=i/n;b.box(ax+(bx-ax)*t,y+h*.5,az+(bz-az)*t,.026,h,.026,hierro,'steel')}
  };
  const X=w*.5,Z=d*.5;
  if(lados.includes('x-'))tramo(x-X,z-Z,x-X,z+Z);if(lados.includes('x+'))tramo(x+X,z-Z,x+X,z+Z);
  if(lados.includes('z-'))tramo(x-X,z-Z,x+X,z-Z);if(lados.includes('z+'))tramo(x-X,z+Z,x+X,z+Z);
}

// Reparte puntos sin que se pisen: se prueba al azar y se exige una distancia mínima.
function reparto(r,x,z,w,d,separa,cuantos,ocupado,margen=.3){
  const hechos=[];
  for(let k=0;k<cuantos*9&&hechos.length<cuantos;k++){
    const px=x+(r()-.5)*(w-2*margen),pz=z+(r()-.5)*(d-2*margen);
    if(ocupado.some(o=>hypot(o[0]-px,o[1]-pz)<(o[2]+separa)*.5))continue;
    const p=[px,pz,separa];hechos.push(p);ocupado.push(p);
  }
  return hechos;
}
const tono=(r,q=.16)=>{const f=1-q*.6+q*r(),k=(r()-.5)*q;const h=v=>Math.round(255*max(0,min(1,v)));return h(f*(1+k*.55))<<16|h(f)<<8|h(f*(1-k*.7))};

function plantacion(campo,b,r,{x,z,w,d,cota,dosel=1,orilla=1,borde}){
  const A=b.transform,k=b.detailed?1:.6,area=w*d,puesto=[],pon=(e,v,p,o={})=>campo.planta(e,v,p[0],cota(p[0],p[1])-.03,p[1],{giro:r()*7,tinte:tono(r),ladeo:.05*(r()-.5),ancla:A,...o});
  const ancho=w>4;
  // 1 · Piezas singulares: la palmera del viajero y el cocotero que se vuelca sobre el paseo.
  if(ancho){
    const n=Math.max(1,Math.round(d/21));
    for(let i=0;i<n;i++){
      const p=[x+(r()-.5)*w*.28,z+d*((i+.5)/n-.5)+rango(r,-2,2)];puesto.push([...p,2.6]);
      const e=rango(r,.95,1.18);pon('ravenala',1+i%2,p,{giro:rango(r,-.45,.45)+(r()<.5?PI:0),escala:e,alto:e*rango(r,1,1.22)});
    }
    for(let i=0;i<n;i++){
      const s=i%2?1:-1,p=[x+s*(w*.5-rango(r,1.7,2.3)),z+d*((i+.5+rango(r,-.22,.22)+.12*s)/n-.5)];puesto.push([...p,2.4]);
      const e=rango(r,.82,1.06);pon('cocotero',1+i%2,p,{escala:e,alto:e*rango(r,1,1.25)});
    }
  }
  // 2 · Palmeras altas: asoman sobre todo lo demás.
  const altas=reparto(r,x,z,w,d,2.9,Math.round(area/30*dosel*(k+.2)),puesto,ancho?1.1:.6);
  altas.forEach((p,i)=>{
    const q=r(),e=q<.44?'palmaReal':q<.80?'pindo':'livistona',s=rango(r,.66,1.38);
    pon(e,1+i%2,p,{escala:.55+.45*s,alto:s,ladeo:.09*(r()-.5)});p[2]=1.3;
  });
  // Dosel medio, de 3 a 8 m: strelitzias gigantes, plataneras, helechos arbóreos, ficus, kentias.
  const medias=reparto(r,x,z,w,d,ancho?2.0:1.6,Math.round(area/4.9*dosel*k),puesto,ancho?.85:.5);
  medias.forEach((p,i)=>{
    const q=r(),centro=1-Math.abs((p[0]-x)/(w*.5)),alto=.74+.62*centro;
    if(q<.34)pon('arbolillo',1+i%2,p,{escala:alto*rango(r,.72,1.12),alto:alto*rango(r,.72,1.35)});
    else if(q<.50)pon('strelitziaGrande',1+i%2,p,{escala:alto*rango(r,1.0,1.4),alto:alto*rango(r,1.15,1.8)});
    else if(q<.63)pon('platanera',1+i%2,p,{escala:alto*rango(r,.8,1.1),alto:alto*rango(r,.85,1.25)});
    else if(q<.76)pon('helechoArboreo',1,p,{escala:rango(r,.75,1.1),alto:rango(r,.7,1.35)*alto});
    else if(q<.86)pon('ficus',1+i%2,p,{escala:alto*rango(r,1.0,1.5),alto:alto*rango(r,1.0,1.7)});
    else pon('kentia',1+i%2,p,{escala:rango(r,.8,1.15),alto:rango(r,.85,1.5)});
    p[2]=.9;
  });
  // 3 · Sotobosque.
  const bajas=reparto(r,x,z,w,d,.92,Math.round(area/1.55*k),puesto,.62);
  bajas.forEach((p,i)=>{
    const q=r(),v=1+i%2,f=min(w*.5-Math.abs(p[0]-x),d*.5-Math.abs(p[1]-z)),e=rango(r,.8,1.25)*(f<1.1?.78:1);
    if(q<.26)pon('monstera',v,p,{escala:e*1.05,alto:e*rango(r,.95,1.35)});
    else if(q<.42)pon('alocasia',v,p,{escala:e,alto:e*rango(r,.9,1.3)});
    else if(q<.55)pon('dracena',v,p,{escala:e,alto:e*rango(r,.9,1.3)});
    else if(q<.72)pon('helecho',v,p,{escala:e*1.25});
    else if(q<.80)pon('cica',1,p,{escala:e});
    else if(q<.90)pon('avePaiso',v,p,{escala:e*1.05});
    else pon('aspidistra',v,p,{escala:e*1.4});
    p[2]=.7;
  });
  // 4 · Orla: matas bajas en grupos de la misma especie, volcadas sobre el murete.
  if(orilla){
    const grupos=['calatea','helecho','aspidistra','calatea','monstera','avePaiso','helecho','alocasia'];
    let g=floor(r()*8);
    const fila=(n,fn,lo)=>{for(let i=0;i<n;i++){if(i%lo===0)g=(g+1+floor(r()*3))%8;const e=grupos[g],p=fn((i+.5+(r()-.5)*.5)/n),q=e==='monstera'||e==='alocasia'?rango(r,.55,.72):e==='avePaiso'?rango(r,.7,.85):rango(r,.85,1.25);
      pon(e,1+i%2,p,{escala:q,alto:q*rango(r,.9,1.15),sombra:false})}};
    const paso=.62/k;
    for(const s of [-1,1]){
      fila(Math.round(d/paso),t=>[x+s*(w*.5-rango(r,.42,.72)),z-d*.5+.4+(d-.8)*t],5+floor(r()*5));
      fila(Math.round(w/paso),t=>[x-w*.5+.4+(w-.8)*t,z+s*(d*.5-rango(r,.42,.72))],4+floor(r()*3));
    }
  }
  // 5 · Tapizantes.
  const n=Math.round(area*1.25*k);
  for(let i=0;i<n;i++){
    const p=[x+(r()-.5)*(w-.8),z+(r()-.5)*(d-.8)],v=1+(floor((sin(p[0]*.6)+cos(p[1]*.45)+2)*1.4)%3);
    pon('tapiz',v,p,{escala:rango(r,.85,1.35),alto:rango(r,.7,1.6),sombra:false});
  }
}

// Estanque: vaso oscuro, lámina de agua, bordillo, piedras y plantas de ribera.
function estanque(campo,b,r,x,z,w,d){
  const y=ALTO-.09,A=b.transform;
  murete(b,x,z,w,d);
  const n=new T.Mesh(new T.PlaneGeometry(w-GRUESO,d-GRUESO),agua(b.look));
  n.geometry.rotateX(-PI/2);n.name='Lámina de agua';n.receiveShadow=true;n.matrixAutoUpdate=false;
  n.matrix.makeTranslation(x,y,z).premultiply(A);b.group.add(n);
  const X=w*.5-GRUESO*.5,Z=d*.5-GRUESO*.5,m=new Malla();
  // El ciprés de los pantanos con sus losas alrededor, como en el estanque real.
  const ix=x+X*.12,iz=z-Z*.22;
  campo.planta('taxodio',1,ix,y,iz,{giro:r()*7,escala:1,alto:1.12,ancla:A});
  for(let i=0;i<9;i++){const a=i*.7+r()*.3,q=rango(r,.95,1.6);losa(m,r,ix+q*cos(a),y+.02+.03*(i%3),iz+q*sin(a)*1.15,rango(r,.36,.62))}
  for(let i=0;i<6;i++)losa(m,r,x-X+.45+1.1*r(),y+.02+.05*(i%2),z+Z*.55-i*.55,rango(r,.32,.6));
  // Rocas de ribera, en dos grupos de esquina.
  for(const [ox,oz,c] of [[-1,-1,15],[1,1,12]])for(let i=0;i<c*(b.detailed?1:.5);i++){
    const t=i/c,px=x+ox*(X-.2-t*X*.95*r()),pz=z+oz*(Z-.2-(1-t)*Z*.6*r()),s=rango(r,.12,.40)*(1-.5*hypot((px-x-ox*X)/w,(pz-z-oz*Z)/d));
    roca(m,r,px,y-.04,pz,s);
  }
  const g=new T.Mesh(geometria(m.datos()),b.look.mat('paint'));
  g.name='Piedras del estanque';g.castShadow=g.receiveShadow=true;g.matrixAutoUpdate=false;g.matrix.copy(A);b.group.add(g);
  const pon=(e,v,px,pz,o)=>campo.planta(e,v,px,y,pz,{giro:r()*7,tinte:tono(r),ancla:A,...o});
  for(let i=0;i<floor(w*d*.42);i++){
    const a=r()*7,q=sqrt(r());pon('nenufar',1+i%2,x+(X-.6)*q*cos(a),z+(Z-.6)*q*sin(a),{escala:rango(r,.8,1.35),alto:1,sombra:false});
  }
  for(const [ox,oz] of [[1,-1],[-1,1],[-1,-.2]])for(let i=0;i<4;i++)
    pon('papiro',1+i%2,x+ox*(X-.35-.5*r()),z+oz*(Z-.45)-oz*i*.42,{escala:rango(r,.8,1.1)});
  // Surtidor bajo: un hilo de agua y su aro.
  b.column(x,y+.05,z,.05,.16,0x4a4f4c,'metal','tube');
}
// Losa plana e irregular, con verdín en el canto.
function losa(m,r,x,y,z,s){
  const vi=m.nv,ii=m.i.length,n=6+floor(r()*2),g=.075,f=r()*7,c=rango(r,.13,.24),k=r(),col=[c*(1+.16*k),c,c*(.93-.10*k)],mus=[c*.62,c*.78,c*.34],p=[];
  for(let j=0;j<n;j++){const a=f+j/n*2*PI+.35*(r()-.5),q=s*rango(r,.8,1.12);p.push([x+q*cos(a),z+q*sin(a)*.86])}
  const inc=.05*(r()-.5),Y=(a,b)=>y+(a-x)*inc;
  const t=p.map(q=>m.vertice(q[0],Y(...q)+g,q[1],q[0],q[1],r()<.3?mus:col,1,0,0,0,1,0));
  const o=m.vertice(x,y+g+.006,z,x,z,col,1,0,0,0,1,0);
  for(let j=0;j<n;j++)m.tri(o,t[(j+1)%n],t[j]);
  for(let j=0;j<n;j++){
    const q=p[j],e=p[(j+1)%n],nx=e[1]-q[1],nz=q[0]-e[0],l=hypot(nx,nz)||1,N=[nx/l,0,nz/l],V=(a,h,cc)=>m.vertice(a[0],Y(...a)+h,a[1],a[0],h,cc,1,0,0,...N);
    m.quad(V(q,g,col),V(e,g,col),V(e,-.12,mus),V(q,-.12,mus));
  }
}
// Roca de ribera: canto anguloso con planos marcados y pie húmedo y verdoso.
function roca(m,r,x,y,z,s){
  const vi=m.nv,ii=m.i.length,a=9,h=[-.35,.12,.55,.86],rad=[1.02,1.12,.94,.52],c=rango(r,.075,.15),k=r(),f=r()*7,cuna=rango(r,-.35,.35),largo=rango(r,.68,.95),golpe=Array.from({length:a},()=>rango(r,.74,1.16));let prev=null;
  for(let q=0;q<4;q++){
    const fila=[];
    for(let j=0;j<a;j++){
      const g=j/a*2*PI,R=s*rad[q]*golpe[j]*(.93+.14*r()),X=R*cos(g),Z=R*sin(g)*largo,t=c*(.75+.42*q/3)*(.86+.28*r()),v=q<1?.55:q<2?.25:0;
      fila.push(m.vertice(x+X*cos(f)-Z*sin(f),y+s*.82*(h[q]+cuna*X/s*(q/3)+.10*(r()-.5)),z+X*sin(f)+Z*cos(f),0,0,[t*(1+.08*k)*(1-.35*v),t*(.98-.05*v),t*(.92-.06*k)*(1-.6*v)]));
    }
    if(prev)for(let j=0;j<a;j++){const e=(j+1)%a;m.tri(prev[j],fila[j],prev[e]);m.tri(prev[e],fila[j],fila[e])}prev=fila;
  }
  const t=m.vertice(x+s*.1,y+s*.76,z,0,0,[c*1.2,c*1.18,c*1.08]);for(let j=0;j<a;j++)m.tri(prev[j],t,prev[(j+1)%a]);
  m.suaviza(vi,ii);
}

export function jardin(b,r0){
  const r=seeded('atocha'+Math.round(r0.x)),{w,d}=r0,look=b.look;
  const campo=new Campo(look,{nombre:'Jardín tropical'});
  // Los muretes, la tierra y el estanque entran con el edificio; las plantas, en cuanto se ve la estación.
  const luego=look.software||look.abierto||!look.alAbrir?null:[];
  footprint(b,r0,()=>{
    const bancal=(x,z,bw,bd,o={})=>{
      murete(b,x,z,bw,bd);
      const cota=terreno(look,b.group,x,z,bw,bd,b.transform,r);
      if(look.detailed)riego(b,x,z,bw,bd,cota,r);
      const ancla={transform:b.transform,detailed:b.detailed},planta=()=>plantacion(campo,ancla,r,{x,z,w:bw,d:bd,cota,...o});
      if(luego)luego.push(planta);else planta();
      if(o.reja)reja(b,x,z,bw,bd,o.reja);
    };
    if(w<16||d<35){bancal(0,0,w,d);return}
    const a=d*.5-2.21,k=w*.391;
    for(const s of [-1,1]){
      const x=s*(w*.5-k*.5),plot=(lo,hi,o)=>bancal(x,(hi+lo)/2,k,hi-lo,o),fuera=s>0?['x+']:['x-'];
      plot(-a,-d*.113,{reja:[...fuera,'z-']});
      plot(-d*.061,d*.176,{reja:fuera});
      if(s>0)plot(d*.214,a,{reja:[...fuera,'z+']});
      else{
        const lo=d*.224,hi=a,fondo=hi-lo,z=(hi+lo)*.5,vaso=k*.697;
        bancal(x-k*.378,z,k*.228,fondo,{dosel:1.5});
        estanque(campo,b,r,x+k*.132,z,vaso,fondo);
      }
      centers(-d*.417,d*.417,13.43,z=>{
        bench(b,s*(w*.5+1.414),0,z,s*PI*.5,5,0x455b51,true);
        b.column(s*(w*.5+.664),.614,z+2.924,.045,1.224,0x3b4340,'metal');
        b.column(s*(w*.5+.664),1.248,z+2.924,.085,.172,0xf4dfa3,'light');
      });
    }
    b.floor(0,.012,0,w*.155,d-.82,0xdbcfb9,'concrete');
    for(const side of [-1,1])b.floor(side*w*.082,.025,0,.137,d-.824,0xb8945f,'floor');
    for(const s of [-1,1]){
      const z=s*(d*.5-1.213);
      signBox(b,0,1.063,z,3.456,.618,'Jardín tropical',0,{bg:'#23433d',band:'#af984d',fg:'#f0ebdc',fontSize:.629});
      for(const q of [-1,1])b.box(q*1.344,.47,z,.087,.943,.086,0x29443c,'metal');
    }
  });
  b.group.add(campo.grupo);
  if(!luego)campo.termina();
  else look.alAbrir.push(async ()=>{
    for(const planta of luego){await respira();planta()}
    await respira();campo.termina();look.invalidate?.();
  });
  return campo;
}
