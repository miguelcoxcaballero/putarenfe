// Arbolado de calle español para la maqueta de alrededor. Alturas reales, copas de ramilletes
// recortados y estación del año: en invierno, plátanos y tilos pierden la hoja.
import {despejado} from '../../estaciones/encuadre.js';
import * as T from '../../estaciones/vendor/three.js';
import {Malla,hoja,tubo,fronda,ramo,tinta,funde,mezcla,TAU} from './malla.js';
import {seeded,rad} from '../../estaciones/layout.js';
import {Campo} from './campo.js';

const {sin,cos,PI,pow,min,max,floor,hypot,sqrt}=Math;
const ORO=2.39996,rango=(r,a,b)=>a+(b-a)*r(),elige=(r,l)=>l[floor(r()*l.length)];

// Tronco con ramas que se abren hacia la copa. Devuelve las puntas de las ramas.
function armazon(m,r,{alto,radio,cruz,ramas,abre,sube,color,colorAlto,tile,d,lados=9}){
  const inc=rango(r,-.03,.03),pts=[[0,-.1,0,radio*1.5],[0,.35,0,radio*1.08]];
  for(let k=1;k<=3;k++)pts.push([inc*cruz*k/3+rango(r,-.03,.03),.35+(cruz-.35)*k/3,rango(r,-.05,.05),radio*(1.05-.12*k)]);
  tubo(m,pts,{lados:[lados,6,4][d],color:tinta(color),colorAlto:tinta(colorAlto),tile,luz:[.65,.6],vueltas:2});
  const c=pts.at(-1),puntas=[];
  for(let k=0;k<ramas;k++){
    const an=k*TAU/ramas+rango(r,-.3,.3),L=rango(r,.85,1.1),R=abre*L*(k%2?1:.7),h=sube*L*(k%2?.82:1);
    const p=[[c[0],c[1]-.1,c[2],radio*.62],[c[0]+cos(an)*R*.42,c[1]+h*.36,c[2]+sin(an)*R*.42,radio*.44],[c[0]+cos(an)*R*.76,c[1]+h*.70,c[2]+sin(an)*R*.76,radio*.27],[c[0]+cos(an)*R,c[1]+h,c[2]+sin(an)*R,radio*.10]];
    if(d<2||ramas<4)tubo(m,d===2?[p[0],p[3]]:p,{lados:[6,4,3][d],color:tinta(colorAlto),tile,luz:[.5,.7],peso:[0,.25]});
    puntas.push(p);
  }
  return {puntas,c};
}
// Copa: ramilletes repartidos por un elipsoide deformado, con más luz arriba y fuera.
function copa(m,r,{cx=0,cy,cz=0,rx,ry,n,lado,tile,colores,puntas,forma=()=>1,suelo=-1,plano=0,vuelo=.35,div=1,denso=.4}){
  const v0=m.nv;
  for(let k=0;k<n;k++){
    const f=(k+.5)/n,an=k*ORO,h=max(suelo,1-2*f),q=pow(r(),denso),rr=rx*sqrt(max(.02,1-h*h))*forma(h)*(.42+.58*q)*rango(r,.92,1.06),y=cy+h*ry*(.55+.45*q)*rango(r,.94,1.05);
    const l=min(1,max(.34,.30+.42*q+.34*(h+1)/2));
    ramo(m,{x:cx+rr*cos(an),y,z:cz+rr*sin(an),rumbo:an+(k%5<2?rango(r,-1.5,1.5):rango(r,-vuelo,vuelo)),alza:k%5<2?rango(r,-.5,.9):mezcla(mezcla(-.35,1.35,(h+1)/2),1.35,plano)+rango(r,-vuelo,vuelo),lado:lado*rango(r,.85,1.15),giro:r()*TAU,tile,
      color:elige(r,colores),punta:elige(r,puntas),luz:[l*.88,l],peso:[.2,.6],fase:r(),n:div});
  }
  m.abomba(v0,cx,cy-ry*.35,cz,.62);
}
const VERDES={plata:[[0x5f7a45,0x68834c,0x577140],[0x879e60,0x7d9558]],tilo:[[0x5f7d42,0x698848,0x57733c],[0x8fa65e,0x839b55]],
  naranjo:[[0x3f6231,0x486c36,0x385a2d],[0x6d8f46,0x628440]],pino:[[0x4d6b3c,0x567543,0x456236],[0x7d9857,0x71904f]],cipres:[[0x3e5836,0x47623c],[0x5f7c4a,0x567243]]};
// Hoja según la época: verde tierno, verde, ocre o ninguna.
function vestido(epoca,base){
  if(epoca==='otono')return [[0xa8803c,0x9a7034,0xb18f45],[0xc8a354,0xb98f48]];
  if(epoca==='primavera')return [base[0].map(c=>funde(c,0x9ab84a,.42)),base[1].map(c=>funde(c,0xb7cf66,.42))];
  return base;
}
function caduco(nombre,o){
  return epoca=>(d,s=1)=>{
    const m=new Malla(),r=seeded(nombre+s),{alto,cruz,rx,ry,cy}=o,a=armazon(m,r,{...o.tronco,cruz,d,alto});
    if(epoca==='invierno'){
      // Solo ramillas: menos tarjetas, orientadas de canto y hacia arriba.
      const n=[46,26,12][d],v0=m.nv;
      for(let k=0;k<n;k++){
        const f=(k+.5)/n,an=k*ORO,h=1-1.75*f,q=pow(r(),.45),rr=rx*.92*sqrt(max(.02,1-h*h))*o.forma(h)*(.35+.65*q);
        ramo(m,{x:rr*cos(an),y:cy+h*ry*.95*(.5+.5*q),z:rr*sin(an),rumbo:an+rango(r,-1.2,1.2),alza:rango(r,-.3,.7),lado:o.lado*[1.15,1.5,2.1][d]*rango(r,.85,1.2),giro:r()*TAU,tile:'ramaDesnuda',color:elige(r,o.rama),punta:elige(r,o.rama),luz:[.7,.95],peso:[.2,.6],fase:r()});
      }
      m.abomba(v0,0,cy-ry*.4,0,.5);
      return m;
    }
    const [c,p]=vestido(epoca,VERDES[o.verde]);
    // Tarjetas grandes y escasas se leen como hojas gigantes: más y más pequeñas.
    copa(m,r,{cy,rx,ry,n:[210,128,56][d],lado:o.lado*[.76,.92,1.3][d],tile:o.tile,colores:c,puntas:p,forma:o.forma});
    return m;
  };
}
// Plátano de sombra: 14 m, corteza a placas claras, copa ancha y alta.
const platano=caduco('platano',{alto:14,cruz:3.7,rx:4.5,ry:4.7,cy:9.0,verde:'plata',lado:2.35,tile:'ramaPlatano',forma:h=>h<0?.94:1,rama:[0x8f8470,0xa0957e],
  tronco:{radio:.27,ramas:5,abre:2.6,sube:5.6,color:0xb9b49a,colorAlto:0xbdb79c,tile:'camuflaje'}});
// Tilo: copa ovalada, más regular y clara. 11 m.
const tilo=caduco('tilo',{alto:11,cruz:2.6,rx:2.9,ry:4.2,cy:6.9,verde:'tilo',lado:1.75,tile:'ramaTilo',forma:h=>h<0?1.02+.12*h:1-.30*h*h,rama:[0x75685a,0x857868],
  tronco:{radio:.17,ramas:4,abre:1.3,sube:4.4,color:0x7f7768,colorAlto:0x80786a,tile:'corteza'}});
// Naranjo amargo: bola densa y oscura con fruta casi medio año.
const naranjo=epoca=>(d,s=1)=>{
  const m=new Malla(),r=seeded('naranjo'+s),fruta=epoca==='invierno'||epoca==='primavera'||epoca==='otono';
  armazon(m,r,{alto:4.6,cruz:1.65,radio:.085,ramas:4,abre:.9,sube:1.6,color:0x6f665a,colorAlto:0x6f675a,tile:'corteza',d});
  copa(m,r,{cy:3.05,rx:1.62,ry:1.45,n:[150,84,38][d],lado:[.86,1.06,1.42][d],tile:'ramaNaranjo',colores:VERDES.naranjo[0],puntas:VERDES.naranjo[1],denso:.3});
  const n=fruta?[44,24,9][d]:0,t=.052*[1,1.25,1.9][d];
  for(let k=0;k<n;k++){
    const an=k*ORO,h=1-1.7*(k+.5)/n,q=1.62*sqrt(1-h*h)*rango(r,.93,1.05);
    bola(m,q*cos(an),3.05+h*1.45,q*sin(an),t,elige(r,[0xe8831f,0xf09427,0xdc7418]));
  }
  return m;
};
function bola(m,x,y,z,t,color){                          // octaedro con normales de esfera
  const c=tinta(color),u=.5,p=[[1,0,0],[0,0,1],[-1,0,0],[0,0,-1],[0,1,0],[0,-1,0]].map(q=>m.vertice(x+q[0]*t,y+q[1]*t,z+q[2]*t,.86+.02*u,.36,c,1,.4,0,...q));
  for(let j=0;j<4;j++){const e=(j+1)%4;m.tri(p[j],p[4],p[e]);m.tri(p[e],p[5],p[j])}
}
// Pino piñonero: tronco desnudo y copa en parasol. 12 m.
const pino=()=>(d,s=1)=>{
  const m=new Malla(),r=seeded('pinea'+s);
  armazon(m,r,{alto:12,cruz:6.6,radio:.21,ramas:6,abre:3.1,sube:2.9,color:0x8d6b54,colorAlto:0x9a7156,tile:'corteza',d});
  copa(m,r,{cy:9.75,rx:4.6,ry:2.15,n:[230,190,96][d],lado:[1.25,1.28,1.8][d],tile:'ramaAguja',colores:VERDES.pino[0],puntas:VERDES.pino[1],suelo:-.22,plano:.5,denso:.35});
  return m;
};
// Ciprés: columna cerrada. 12 m.
const cipres=()=>(d,s=1)=>{
  const m=new Malla(),r=seeded('cipres'+s),R=[0,.42,.66,.74,.68,.52,.30,.03],H=[.5,1.2,2.6,4.6,6.8,8.9,10.7,12.1],q=.60;
  tubo(m,[[0,-.05,0,.14],[0,.9,0,.12]],{lados:[7,5,3][d],color:tinta(0x7a6a58),tile:'corteza',luz:[.6,.5]});
  tubo(m,H.map((h,k)=>[0,h,0,max(.02,R[k]*q)]),{lados:[9,7,5][d],color:tinta(0x24351f),colorAlto:tinta(0x2f4528),tile:'tallo',luz:[.45,.7],peso:[0,.3]});
  const n=[150,64,22][d],v0=m.nv;
  for(let k=0;k<n;k++){
    const t=(k+.5)/n,h=.75+10.9*t,i=max(0,H.findIndex(v=>v>h)-1),e=(h-H[i])/(H[i+1]-H[i]),rr=mezcla(R[i],R[i+1],e)*rango(r,.72,1.0),an=k*ORO;
    ramo(m,{x:rr*cos(an),y:h,z:rr*sin(an),rumbo:an+rango(r,-.7,.7),alza:rango(r,.02,.30),lado:[1.0,1.4,2.2][d]*mezcla(1,.60,t),giro:rango(r,-.22,.22),tile:'ramaEscama',color:elige(r,VERDES.cipres[0]),punta:elige(r,VERDES.cipres[1]),luz:[.72,1],peso:[.1,.5*t+.2],fase:r()});
  }
  m.abomba(v0,0,5,0,.25);
  return m;
};
// Palmera datilera: 11 m, estípite rugoso y hojas rígidas, algo glaucas.
const datilera=()=>(d,s=1)=>{
  const m=new Malla(),r=seeded('dactylifera'+s),h=8.4,inc=rango(r,-.5,.5),pts=[];
  for(let k=0;k<=[7,4,2][d];k++){const t=k/[7,4,2][d];pts.push([inc*t*t,h*t-.1,0,.22*(1.25-.35*min(1,t*4)+.14*pow(t,6))])}
  tubo(m,pts,{lados:[9,6,4][d],color:tinta(0x8d7d68),colorAlto:tinta(0x93805f),tile:'corteza',luz:[.7,.7],vueltas:2});
  const n=[36,26,18][d];
  for(let k=0;k<n;k++){
    const f=k/n,an=k*ORO,seca=f>.94;
    fronda(m,{r,base:[inc+.12*cos(an),h+.25-.4*f,.12*sin(an)],rumbo:an,alza:mezcla(1.35,-.55,pow(f,.92)),caida:.72,curva:1.7,largo:rango(r,2.7,3.3),pares:20,folio:{largo:d===2?.60:.50,ancho:.05,abre:[1.05,.5],V:.42,cae:.12},peine:d===2?'peineLejos':'peineAncho',
      color:seca?0x94794a:elige(r,[0x5d7749,0x66804f]),punta:seca?0xa88c5a:0x8a9f68,detalle:max(1,d),luz:[mezcla(.75,.5,f),mezcla(1,.75,f)],peso:[.1,.8],fase:r(),desde:.12,forma:t=>pow(sin(PI*pow(min(1,max(0,t)),.6)*.92+.2),.55)});
  }
  if(d<2)for(let k=0;k<5;k++){const an=k*1.3+.4;hoja(m,{base:[inc+.15*cos(an),h+.05,.15*sin(an)],rumbo:an,alza:.5,caida:2.1,largo:rango(r,.9,1.3),ancho:.20,n:d?2:4,pliegue:.7,tile:'yagua',color:tinta(0xc48d3c),punta:tinta(0xa8622c),luz:[.7,.85],peso:[.1,.4]})}
  return m;
};
const arbusto=()=>(d,s=1)=>{
  const m=new Malla(),r=seeded('arbusto'+s);
  copa(m,r,{cy:.55,rx:.85,ry:.62,n:[34,18,7][d],lado:[.75,1,1.6][d],tile:'ramaMenuda',colores:VERDES.plata[0],puntas:VERDES.plata[1],suelo:-.6,denso:.3});
  return m;
};
const FABRICA={platano,tilo,naranjo,pino,cipres,datilera,arbusto};
export const ALTURAS={platano:13.6,tilo:11,naranjo:4.6,pino:11.8,cipres:12.1,datilera:10.8,arbusto:1.2};
export const epocaDe=fecha=>{const m=+String(fecha||'').slice(5,7)||6;return m===12||m<=2?'invierno':m<=4?'primavera':m>=11?'otono':'verano'};
const catalogos=new Map();
export function catalogo(epoca){
  if(!catalogos.has(epoca))catalogos.set(epoca,Object.fromEntries(Object.entries(FABRICA).map(([k,f])=>[k+'-'+epoca,f(epoca)])));
  return catalogos.get(epoca);
}

// Planta una lista de árboles: puntos = [{x,z,especie,alto,giro?}] en metros del plano.
export function arboleda({look,y=0,puntos,fecha,nombre='Arbolado',interior=null,tinte=null}){
  const epoca=epocaDe(fecha),r=seeded(nombre+puntos.length),fino=look.detailed;
  const cortes={otras:[17,58]},campo=new Campo(look,{nombre,catalogo:catalogo(epoca),cortes,calle:true,recorte:true});
  for(const p of puntos){
    const e=FABRICA[p.especie]?p.especie:'platano',h=(p.alto||ALTURAS[e])/ALTURAS[e],f=.93+.14*r(),k=(r()-.5)*.10,v=q=>Math.round(255*min(1,max(0,q)));
    campo.planta(e+'-'+epoca,1+floor(r()*2),p.x,y,p.z,{giro:p.giro??r()*TAU,escala:mezcla(h,sqrt(h),.35)*rango(r,.92,1.08),alto:h,ladeo:.05*(r()-.5),recorte:true,
      tinte:tinte??(v(f*(1+k))<<16|v(f)<<8|v(f*(1-k*.6))),hasta:fino?1500:700+400*r()});
  }
  const g=campo.termina();
  // Sombra de contacto al pie, una sola llamada de dibujo.
  const sombra=new T.InstancedMesh(look.geo('plane'),look.mat('ao'),max(1,puntos.length)),M=new T.Matrix4(),Q=new T.Quaternion().setFromEuler(new T.Euler(-PI/2,0,0)),P=new T.Vector3(),S=new T.Vector3();
  puntos.forEach((p,i)=>{const q=(p.especie==='cipres'?2.4:p.especie==='naranjo'?3.4:p.especie==='datilera'?3.6:5.4)*(p.alto?p.alto/ALTURAS[p.especie]:1);sombra.setMatrixAt(i,M.compose(P.set(p.x,y+.035,p.z),Q,S.set(q,q,1)));sombra.setColorAt(i,new T.Color(1,1,1))});
  sombra.count=puntos.length;sombra.renderOrder=1;sombra.matrixAutoUpdate=false;sombra.computeBoundingSphere();sombra.name='Pie de los árboles';g.add(sombra);
  if(interior)campo.limite=interior;
  g.userData.campo=campo;
  return g;
}

// --- Dónde van -----------------------------------------------------------------
const ANCHOS={motorway:13,trunk:12,primary:10.5,secondary:8.5,tertiary:7.5,residential:5.7,unclassified:5.1,living_street:4.7,pedestrian:4,service:3.5};
// Mezcla de especies según el clima de la ciudad.
function especies({lat=40.4,lon=-3.7}){
  const sur=lat<38.9,levante=lon>-1.2&&lat<41.8,norte=lat>42.6&&lon<-1.4||lat>43;
  const canarias=lat<30;
  if(canarias)return {calle:['datilera','naranjo','datilera','tilo'],parque:['datilera','pino','arbusto'],bajo:'naranjo'};
  if(sur)return {calle:['naranjo','naranjo','naranjo','platano','datilera'],parque:['naranjo','datilera','pino','cipres','arbusto'],bajo:'naranjo'};
  if(levante)return {calle:['platano','platano','naranjo','datilera','tilo'],parque:['pino','datilera','platano','cipres','arbusto'],bajo:'naranjo'};
  if(norte)return {calle:['platano','tilo','platano','tilo'],parque:['tilo','platano','cipres','arbusto'],bajo:'tilo'};
  return {calle:['platano','platano','platano','tilo'],parque:['pino','pino','tilo','platano','cipres','arbusto'],bajo:'tilo'};
}
const puntosDe=a=>a?.points||a||[];
// Plano de ocupación a un metro por píxel: lo que está pintado no admite árboles.
function ocupacion(layout,R){
  const c=document.createElement('canvas');c.width=c.height=2*R;
  const g=c.getContext('2d',{willReadFrequently:true}),{x,z}=layout.bounds,u=layout.urban||{};
  g.translate(R-x,R-z);g.lineJoin=g.lineCap='round';
  const via=(p,cierra)=>{g.beginPath();p.forEach((q,i)=>g[i?'lineTo':'moveTo'](q[0],q[1]));if(cierra)g.closePath()};
  g.fillStyle=g.strokeStyle='#f00';                      // rojo: edificios, agua, vías y calzadas
  for(const a of [...(u.blocks||[]),...(u.water||[])]){const p=puntosDe(a);if(p.length<3)continue;via(p,true);g.fill();g.lineWidth=2.4;g.stroke()}
  for(const a of u.rails||[]){via(puntosDe(a));g.lineWidth=7;g.stroke()}
  for(const a of u.roads||[]){const w=ANCHOS[String(a.type).replace(/_link$/,'')];if(!w||w<4.5)continue;via(puntosDe(a));g.lineWidth=w+1;g.stroke()}
  g.fillStyle='#00f';                                    // azul: la propia estación
  for(const q of [...layout.halls,...layout.roofs,...layout.platforms,...layout.tracks.map(t=>({x:t.x,z:(t.z0+t.z1)/2,w:5,d:t.z1-t.z0}))]){
    g.save();g.translate(q.x,q.z);g.rotate(-rad(q.angle||0));g.fillRect(-q.w/2-3,-q.d/2-3,q.w+6,q.d+6);g.restore();
  }
  const d=g.getImageData(0,0,2*R,2*R).data;
  return (px,pz,soloEstacion)=>{const i=floor(px-x+R),j=floor(pz-z+R);if(i<0||j<0||i>=2*R||j>=2*R)return true;const k=(j*2*R+i)*4;return d[k+2]>90||!soloEstacion&&d[k]>90};
}
// Fichero de árboles de una estación según el índice de la maqueta; sin índice se prueba con su código.
let indice=null;
async function archivoDe(id){
  indice??=fetch(new URL('../ciudad/datos/indice.json',import.meta.url)).then(r=>r.ok?r.json():null).catch(()=>null);
  const q=await indice;
  return q?q.estaciones?.[id]?.archivo||null:id+'.bin';
}
// Árboles reales de OpenStreetMap, si la maqueta de la ciudad los trae.
async function reales(layout,signal){
  try{
    if(typeof DecompressionStream!=='function'||!layout.id)return null;
    const f=await archivoDe(layout.id);if(!f)return null;
    const r=await fetch(new URL('../ciudad/datos/'+f,import.meta.url),{signal});if(!r.ok)return null;
    const b=new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
    if(b[0]!==84||b[1]!==70||b[2]!==67||b[3]!==49)return null;
    const L=new DataView(b.buffer).getUint32(4,true),cab=JSON.parse(new TextDecoder().decode(b.subarray(8,8+L))),col=k=>{const [d,n]=cab.columnas[k]||[0,0];return b.subarray(8+L+d,8+L+d+n)};
    const forma=col('arb.forma'),xy=col('arb.xy'),o=layout.origin||cab.marco.origen,giro=rad(layout.bearing??cab.marco.rumbo),c=cos(giro),s=sin(giro);
    const e0=(o.lon-cab.ref.lon)*cab.kx,n0=(o.lat-cab.ref.lat)*cab.kz,res=[];let i=0,e=0,n=0;
    const lee=()=>{let v=0,q=0,y;do{y=xy[i++];v|=(y&127)<<q;q+=7}while(y&128);v>>>=0;return (v>>>1)^-(v&1)};
    for(let k=0;k<forma.length;k++){e+=lee();n+=lee();const E=e*cab.paso-e0,N=n*cab.paso-n0;res.push({x:-E*c+N*s,z:E*s+N*c,alto:(forma[k]&63)/2,porte:forma[k]>>6})}
    return res.length>40?res:null;
  }catch{return null}
}
function inventados(layout,libre,r,mezclaE,R,tope){
  const {x,z}=layout.bounds,u=layout.urban||{},res=[],ocupados=new Set(),clave=(a,b)=>floor(a/4)+','+floor(b/4);
  const pon=(px,pz,especie,alto)=>{const k=clave(px,pz);if(ocupados.has(k)||libre(px,pz))return;ocupados.add(k);res.push({x:px,z:pz,especie,alto,d:hypot(px-x,pz-z)})};
  // Alineaciones: la misma especie a lo largo de cada calle, a los dos lados.
  for(const a of u.roads||[]){
    const w=ANCHOS[String(a.type).replace(/_link$/,'')];if(!w||w<4||w>12.5)continue;
    const p=puntosDe(a),e=elige(r,mezclaE.calle),paso=e==='naranjo'?5.5:e==='datilera'?8:8.5,alto=ALTURAS[e]*rango(r,.72,.98);
    if(w<7&&r()<.45)continue;
    let resto=rango(r,0,paso);
    for(let i=1;i<p.length;i++){
      const dx=p[i][0]-p[i-1][0],dz=p[i][1]-p[i-1][1],l=hypot(dx,dz);if(l<.5)continue;
      let t=resto;for(;t<l;t+=paso)for(const s of [-1,1])if(r()<.86)pon(p[i-1][0]+dx/l*t-dz/l*s*(w/2+1.9),p[i-1][1]+dz/l*t+dx/l*s*(w/2+1.9),e,alto*rango(r,.88,1.1));
      resto=t-l;
    }
  }
  for(const a of u.parks||[]){
    const p=puntosDe(a);if(p.length<3)continue;
    let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9,ar=0;p.forEach((q,i)=>{const n=p[(i+1)%p.length];ar+=q[0]*n[1]-n[0]*q[1];x0=min(x0,q[0]);x1=max(x1,q[0]);z0=min(z0,q[1]);z1=max(z1,q[1])});
    const n=min(260,floor(Math.abs(ar)/2/85)),dentro=(X,Z)=>{let d=false;for(let i=0,j=p.length-1;i<p.length;j=i++)if((p[i][1]>Z)!==(p[j][1]>Z)&&X<(p[j][0]-p[i][0])*(Z-p[i][1])/(p[j][1]-p[i][1])+p[i][0])d=!d;return d};
    const e=elige(r,mezclaE.parque);
    for(let k=0,h=0;k<n*4&&h<n;k++){const X=x0+(x1-x0)*r(),Z=z0+(z1-z0)*r();if(!dentro(X,Z))continue;h++;const q=r()<.6?e:elige(r,mezclaE.parque);pon(X,Z,q,ALTURAS[q]*rango(r,.6,1.05))}
  }
  return res.filter(q=>q.d<R).sort((a,b)=>a.d-b.d).slice(0,tope);
}
// Arbolado alrededor de la estación. Devuelve un grupo o null si no hay calles ni parques en el plano.
const plantaciones=new WeakMap();
export async function situarArbolado({layout,look,tope,excluir,relieve,signal,compartir=false}={}){
  const capa=await relieve;
  if(signal?.aborted)return null;
  const R=look.detailed?620:340;
  tope??=look.software?260:look.detailed?2600:800;
  const prev=capa&&compartir&&plantaciones.get(capa);
  if(prev&&prev.layout===layout&&prev.R===R&&prev.tope===tope)return prev.result;
  const r=seeded('arbolado'+layout.id),m=especies(layout),libre=ocupacion(layout,R);
  let puntos=capa?.datos?.cab?capa.datos.arboles:await reales(layout,signal);
  if(signal?.aborted)return null;
  const medidos=!!puntos;
  if(puntos)puntos=puntos.filter(p=>!libre(p.x,p.z,true)).map(p=>{
    const e=p.porte===3?'arbusto':p.porte===2?'datilera':p.porte===1?'cipres':p.alto&&p.alto<6?m.bajo:elige(r,m.calle.filter(q=>q!=='datilera'));
    return {...p,especie:e,alto:p.alto>1?(e==='tilo'&&m.bajo==='tilo'&&p.alto<6?max(4.5,p.alto):p.alto):ALTURAS[e]*rango(r,.8,1),d:hypot(p.x-layout.bounds.x,p.z-layout.bounds.z)};
  }).sort((a,b)=>a.d-b.d).slice(0,tope);
  else puntos=inventados(layout,libre,r,m,R*.95,tope);
  if(excluir)puntos=puntos.filter(p=>!excluir(p.x,p.z));
  const vista=despejado(layout);puntos=puntos.filter(p=>vista(p.x,p.z));
  const result=puntos.length?{puntos,medidos}:null;
  if(capa&&compartir)plantaciones.set(capa,{layout,R,tope,result});
  return result;
}

export async function plantarArbolado(opts={}){
  const {layout,look,y=layout.bottom-1.025,date,signal}=opts;
  const vista=await situarArbolado(opts);
  if(!vista||signal?.aborted)return null;
  const {puntos,medidos}=vista;
  // Con la cámara bajo techo solo interesan los árboles que se ven por los cristales.
  const salas=layout.halls.map(h=>({...h,c:cos(rad(h.angle||0)),s:sin(rad(h.angle||0))}));
  const interior=c=>{for(const h of salas){const dx=c[0]-h.x,dz=c[2]-h.z;if(Math.abs(h.c*dx-h.s*dz)<h.w/2&&Math.abs(h.s*dx+h.c*dz)<h.d/2&&c[1]<h.y+h.h&&c[1]>h.y-1)return 150}return Infinity};
  const g=arboleda({look,y,puntos,fecha:date,nombre:'Arbolado de '+layout.name,interior});
  g.userData.medidos=medidos;
  await look.jardinAtlas?.listo;
  return g;
}
