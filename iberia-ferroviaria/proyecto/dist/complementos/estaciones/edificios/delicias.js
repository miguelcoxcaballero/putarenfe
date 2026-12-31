// Zaragoza-Delicias (Carlos Ferrater y José María Valero, 2003).
// Cotas del plano de planta y la sección transversal publicados por el estudio y de la
// huella de OpenStreetMap: cinco módulos de 21,8 m corridos otros 21,8 m cada uno, retícula
// de triángulos a 45°, nueve arcos sobre las diagonales y ningún pilar en los andenes.
//   +x es el norte (Ebro), -x el sur (avenida de Navarra), +z el este (salidas), -z el oeste.
import * as S from '../superficies.js';
import {railGuard} from '../../../estaciones/structure.js';

export const codigos=['04040'];

const M=21.8,PASO=2*M;                                // módulo y distancia entre vértices
const L=k=>62.3-M*k;                                  // líneas de módulo, de norte a sur
const OESTE=k=>-237.9+M*k,ESTE=k=>k===4?250.2:159.4+M*k;
const V=(k,j)=>-211.2+M*k+PASO*j;                     // vértices sobre L(k): el último arco muere en la punta este
const VALLE=29.5,CIMA=36.6,TECHO=28.2;                // losa, cumbre de lucernario y falso techo
const SUR=-49.9,NORTE=77.4;                           // caras exteriores del doble muro sur y del bloque norte
const P1=8,VUELO=12.3,ALTO_E=30.6,ALTO_O=31.6;        // vestíbulos, vientre de los volúmenes y coronaciones
const BLANCO=0xffffff,ACERO=0xf1f2ef,GRIS=0x848a8b,LUZ=0xfff1d6;

function materiales(look){
  const horm=S.acabado(look,'hormigon',{color:'#e3dbcb',panel:[2.7,1.35],variacion:.03,berenjeno:.015,fuerza:1.6});
  return {
    horm,
    // Falso techo de paneles beis de 1,8 × 1,8 m con junta fina.
    techo:S.materialPropio(look,'delicias techo',{metros:[7.2,7.2],px:512,rugosidad:.86,fuerza:1,pinta(p){
      p.fondo('#cdbb9f',.7);
      for(let i=0;i<4;i++)for(let j=0;j<4;j++){p.rect(i*1.8+.012,j*1.8+.012,1.776,1.776,S.matiz('#d2c0a4',p.az(-.02,.02)),.75)}
      for(let i=0;i<4;i++){p.rect(i*1.8-.012,0,.024,7.2,'#a89478',.4);p.rect(0,i*1.8-.012,7.2,.024,'#a89478',.4)}
    }}),
    // Policarbonato celular de los lucernarios: traslúcido, con la retícula de carpintería.
    vidrio:S.materialPropio(look,'delicias lucernario',{metros:[5.4,5.4],px:512,rugosidad:.3,fuerza:0,transparente:.86,emite:look.night?.62:.5,pinta(p){
      p.fondo('#e6edf1');
      for(let i=0;i<90;i++)p.rect(i*.06,0,.018,5.4,'#dbe4ea');
      for(let i=0;i<4;i++)p.rect(0,i*1.35-.035,5.4,.07,'#a9b2b6');
      for(let i=0;i<2;i++)p.rect(i*2.7-.045,0,.09,5.4,'#9aa3a7');
    }}),
    // Bandas de lamas verdosas del frente de llegadas.
    lamas:S.materialPropio(look,'delicias lamas',{metros:[12,4.2],px:1024,rugosidad:.55,fuerza:3,pinta(p){
      p.fondo('#2c3534',.1);
      for(const [y,h] of [[.05,.5],[.62,.5],[1.32,.34],[2.15,.5],[2.72,.5],[3.4,.34]]){
        let x=-p.az(0,1.4);while(x<12){const w=p.az(1.3,2.6);p.bloque(x,y,w-.015,h,S.matiz('#8b9a92',p.az(-.13,.13),p.az(-.4,.4)),.9,.03);x+=w}
      }
      p.manchas(30,.8,.05);
    }}),
    // Vidrio de las logias del bloque norte, con montantes cada 1,36 m y algún estor.
    logia:S.materialPropio(look,'delicias logia '+(look.night?'noche':'día'),{metros:[21.8,2.6],px:1024,rugosidad:.2,metal:.1,fuerza:0,ambiente:1.25,emite:look.night?.5:0,pinta(p){
      p.fondo(look.night?'#1a2226':'#4a5c63');
      for(let i=0;i<16;i++){
        const x=i*1.3625,e=p.rand();
        if(look.night)p.rect(x,0,1.36,2.6,e<.5?'#f0c98d':e<.62?'#a9763e':'#0d1316');
        else if(e<.3){const h=p.az(.6,2.2);p.rect(x,2.6-h,1.36,h,'#c3ccc6')}
        else p.rect(x,0,1.36,2.6,S.matiz('#4a5c63',p.az(-.05,.06)));
        p.rect(x-.04,0,.08,2.6,'#23292c');
      }
      p.rect(0,1.84,21.8,.05,'#23292c');
    }}),
    madera:S.acabado(look,'madera',{color:'#d99c55'}),
    chapa:S.acabado(look,'chapa',{color:'#eceae4'})
  };
}
// Prisma con UV en coordenadas del edificio, para que las juntas corran de un muro a otro.
function prisma(b,x0,x1,y0,y1,z0,z1,color,mat,sin=''){
  if(x1-x0<.01||y1-y0<.01||z1-z0<.01)return;
  const q=(c,uv,k)=>sin.includes(k)||b.panel(c,color,mat,c.map(uv));
  const zy=p=>[p[2],p[1]],xy=p=>[p[0],p[1]],xz=p=>[p[0],p[2]];
  q([[x1,y0,z1],[x1,y0,z0],[x1,y1,z0],[x1,y1,z1]],zy,'n');
  q([[x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0]],zy,'s');
  q([[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]],xy,'e');
  q([[x1,y0,z0],[x0,y0,z0],[x0,y1,z0],[x1,y1,z0]],xy,'o');
  q([[x0,y1,z1],[x1,y1,z1],[x1,y1,z0],[x0,y1,z0]],xz,'t');
  q([[x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1]],xz,'b');
}
const modulo=r=>Math.max(0,Math.min(4,Math.round((51.4-r.x)/M)));
const enPlanta=(layout,id)=>layout.byId?.get(id)?.y??0;

// ------------------------------------------------------------------ Cubierta
export function roof(base,cover,layout,r){
  const m=materiales(cover.look),y0=r.y;
  cover.at(0,y0,0,0,()=>{
    for(let k=0;k<5;k++)for(let j=0;j<=8;j++){
      const n=L(k),s=L(k+1),a=V(k,j),c=a+M;           // vértice norte y su vecino sur sobre el arco
      if(j<8)lucernario(cover,m,n,s,a);
      // Losa plana: el triángulo entre dos lucernarios y los remates de los extremos.
      const planta=j===0?[[n,OESTE(k)+1],[n,a],[s,c],[s,OESTE(k)+1]]:[[n,a],[s,c],[s,c-PASO]];
      losa(cover,m,planta);
      if(j===8)losa(cover,m,[[n,a],[n,ESTE(k)-1],[s,ESTE(k)-1]].concat(c<ESTE(k)-1?[[s,c]]:[]));
      // Vigas de las dos diagonales, vistas desde abajo como dos bandas oscuras.
      {const t=j<8?1:.79;S.viga(cover,[n,TECHO-.1,a],[S.mezcla(n,s,t),TECHO-.1,S.mezcla(a,c,t)],.95,.85,GRIS,'metal')}
      if(j<8)S.viga(cover,[n,TECHO-.06,a+PASO],[s,TECHO-.06,c],.8,.75,GRIS,'metal');
    }
    for(let k=0;k<=5;k++)S.viga(cover,[L(k),TECHO+.05,OESTE(Math.min(k,4))],[L(k),TECHO+.05,ESTE(Math.max(0,k-1))-(k?4:1)],.34,.6,GRIS,'metal');
    for(let j=0;j<=8;j++)arco(cover,j);
    // Canto blanco de la cubierta a lo largo del bloque norte.
    prisma(cover,L(0),L(0)+.5,TECHO-.6,VALLE+.25,OESTE(0),ESTE(0),ACERO,'paint');
    muroSur(cover,m);
  });
  return true;
}
// Pirámide tumbada: base sobre la línea norte, vértice en la sur y cumbre a media base.
function lucernario(b,m,n,s,a){
  const c=a+M,e=a+PASO,y=VALLE+.12,A=[n,y,a],B=[n,y,e],C=[s,y,c],P=[n,CIMA,c];
  const uv=p=>[p[2],Math.hypot(n-p[0],0)];
  b.panel([A,P,C],BLANCO,m.vidrio,[A,P,C].map(uv));b.panel([P,B,C],BLANCO,m.vidrio,[P,B,C].map(uv));
  // Hastial vertical al norte, con montantes y lamas.
  b.panel([A,B,P],0xc7d3d8,m.vidrio,[A,B,P].map(p=>[p[2],p[1]]));
  for(let i=1;i<16;i++){const z=S.mezcla(a,e,i/16),h=(CIMA-y)*(1-Math.abs(i/8-1));S.viga(b,[n+.06,y,z],[n+.06,y+h,z],.1,.16,0xe4e7e6,'metal',{forma:'barra',arriba:[1,0,0]})}
  for(let i=1;i<9;i++){const t=i/9,h=S.mezcla(y,CIMA,t);S.viga(b,[n+.12,h,S.mezcla(a,c,t)+.2],[n+.12,h,S.mezcla(e,c,t)-.2],.3,.05,0xaeb8ba,'metal',{forma:'barra'})}
  // Aristas de chapa blanca y nervio de cumbrera.
  for(const [p,q,w] of [[A,P,.42],[P,B,.42],[P,C,.5],[A,C,.55],[B,C,.55]])S.viga(b,p,q,w,.34,ACERO,'paint');
  // Correas inclinadas entre el nervio y cada diagonal: la espina de pez que se ve desde el andén.
  for(let i=1;i<=5;i++){
    const t=i/5.6,x=S.mezcla(n,s,t),h=S.mezcla(CIMA,y,t)-.25,u=Math.min(1,t+.17);
    for(const q of [-1,1])S.viga(b,[x,h,c],[S.mezcla(n,s,u),y-.2,c+q*M*(1-u)],.16,.28,0x8b9295,'metal',{forma:'barra'});
  }
  // Lamas verticales en el plano del techo: desde abajo dejan ver el cielo, al sesgo se cierran.
  const paso=b.detailed===false||b.look.detailed===false?1:.52,no=Math.round(M/paso);
  for(let i=0;i<no;i++){
    const t=(i+.5)/no,x=S.mezcla(n,s,t),l=M*(1-t)-.6;if(l<.4)continue;
    b.box(x,TECHO+.02,c,.035,.24,2*l,0xe9ebe8,'aluminium');
  }
}
function losa(b,m,p){
  const cara=(y,c,mat)=>{const q=p.map(([x,z])=>[x,y,z]);b.panel(q,c,mat,q.map(v=>[v[2],v[0]]))};
  cara(VALLE,BLANCO,m.chapa);cara(TECHO,BLANCO,m.techo);
  for(let i=0;i<p.length;i++){const [x,z]=p[i],[u,w]=p[(i+1)%p.length];b.panel([[x,TECHO,z],[u,TECHO,w],[u,VALLE,w],[x,VALLE,z]],0xcfcbbf,'paint')}
}
// Cada arco salta 154 m de un muro al otro siguiendo la diagonal, con 14 m de flecha.
function arco(b,j){
  const n=36,q=t=>[S.mezcla(L(0),L(5),t),VALLE+.9+14*(1-(2*t-1)**2),S.mezcla(V(0,j),V(5,j),t)],u=Math.SQRT1_2;
  const P=[];
  for(let i=0;i<=n;i++){
    const t=i/n,[x,y,z]=q(t),k=56*(1-2*t)/154.1,l=Math.hypot(1,k),A=.46,C=.72;
    // Sección en cajón, perpendicular a la directriz.
    P.push([[-A,-C],[A,-C],[A,C],[-A,C]].map(([a,c])=>[x+a*u+c*k/l*u,y+c/l,z+a*u-c*k/l*u]));
  }
  S.rejilla(b,P,{color:ACERO,mat:'paint',arista:40,cerradaV:true});
  for(let k=1;k<5;k++){const [x,y,z]=q(k/5);b.at(x,0,z,Math.PI/4,()=>b.box(0,(VALLE+y)/2,0,.72,y-VALLE,1.05,ACERO))}
  for(const t of [0,1]){const [x,y,z]=q(t);b.at(x,0,z,Math.PI/4,()=>b.box(0,y-.5,0,1.9,2.4,1.9,ACERO))}
}
// Doble muro sur: 400 m de hormigón claro con ventanas corridas a la altura de la galería.
function muroSur(b,m){
  const z0=OESTE(4)-.1,z1=ESTE(4),w=z1-z0,alto=30,suelo=-1;
  b.at(SUR,suelo,(z0+z1)/2,-Math.PI/2,()=>{
    const huecos=[];
    S.tramos(-w/2+26,w/2-22,16,(x,W,i)=>{
      if(i%8!==5)huecos.push({x,y:P1+1.1-suelo,w:12.4,h:2.7,vidrio:'glass',colorVidrio:0xb9d2d8,retranqueo:.5,carpinteria:{montantes:7,travesanos:0,color:0x3b4346}});
      if(i%5===2)huecos.push({x:x+3,y:19.5-suelo,w:1.5,h:3.2,vidrio:'glass',retranqueo:.5,carpinteria:{montantes:0,travesanos:1}});
    });
    S.muro(b,{largo:w,alto,grosor:3,huecos,mat:m.horm,matInt:m.horm,colorInt:0xf7efe0});
    // Marquesina corrida de la acera, con canto afilado.
    S.moldura(b,[[-w/2+70,0],[w/2-40,0]],[[0,14.2],[9,14.35],[9,14.6],[0,14.9]],{color:0xe6e0d2,mat:'paint'});
    S.letras(b,'ZARAGOZA DELICIAS',{x:w/2-24,y:24.8,alto:1.7,fondo:.22,color:0x4d5456});
  });
  // Galería sur, en voladizo desde el muro sobre el primer andén. Va con la cubierta para que
  // al cortar no tape la vía 1.
  const borde=-42.3,ancho=borde-SUR-3,fin=ESTE(4)-60;
  prisma(b,SUR+3,borde,P1-.55,P1-.01,z0+4,z1-4,BLANCO,m.horm,'t');
  S.repartir(z0+4,z1-4,10.9,(z,W)=>{
    b.floor(borde-ancho/2,P1,z,ancho,W,0xf5f2eb,'granite',[[0,-z-W/2],[ancho,-z-W/2],[ancho,W/2-z],[0,W/2-z]]);
    b.panel([[SUR+3,P1-.5,z-.2],[borde-.5,P1-.5,z-.2],[SUR+3,P1-1.7,z-.2]],0xe3dbcb,'paint');b.panel([[SUR+3,P1-.5,z+.2],[borde-.5,P1-.5,z+.2],[SUR+3,P1-1.7,z+.2]],0xe3dbcb,'paint');
    b.panel([[SUR+3,P1-1.7,z-.2],[SUR+3,P1-1.7,z+.2],[borde-.5,P1-.5,z+.2],[borde-.5,P1-.5,z-.2]],0xd6cebe,'paint');
  });
  prisma(b,borde-.2,borde,P1,P1+.86,z0+4,fin,0xf0efe9,'paint');
  b.box(borde-.1,P1+1.02,(z0+4+fin)/2,.1,.07,fin-z0-4,0xd3d7d8,'metal');
  S.repartir(z0+5,fin-1,2.2,z=>b.box(borde-.1,P1+.93,z,.05,.14,.05,0xb9bfc0,'metal'));
}

// ------------------------------------------------------------------ Vestíbulos y bloque norte
export function hall(base,cover,layout,r){
  if(r.level!=='P1')return false;                     // la galería inferior la resuelve el visor
  const m=materiales(cover.look),y=r.y-P1;
  const pinta=fn=>base.at(0,y,0,0,()=>cover.at(0,y,0,0,fn));
  if(/norte/i.test(r.name)){pinta(()=>{bloqueNorte(base,cover,m,r);cabezaEste(base,cover,m,0,r);cabezaOeste(base,cover,m,0,r)});return true}
  const k=modulo(r);
  pinta(()=>/oeste/i.test(r.name)?cabezaOeste(base,cover,m,k,r):cabezaEste(base,cover,m,k,r));
  return true;
}
function suelo(b,m,x0,x1,z0,z1){
  if(x1-x0<.05||z1-z0<.05)return;
  prisma(b,x0,x1,P1-.62,P1-.02,z0,z1,0xf4eddf,m.horm,'t');
  b.floor((x0+x1)/2,P1-.02,(z0+z1)/2,x1-x0,z1-z0,0xf5f2eb,'granite',[[x0,z0],[x1,z0],[x1,z1],[x0,z1]].map(p=>[p[0],-p[1]]));
}
function pilas(b,m,x0,x1,z0,z1,layout){
  // Pantallas entre vías bajo los vestíbulos.
  for(const x of [-46.4,-33.75,-20.1,-7.2,2.35,11.6,20.8,31.7,43.4])if(x>x0&&x<x1)
    S.repartir(z0+3,z1-3,10.9,z=>prisma(b,x-.35,x+.35,-.05,P1-.62,z-1.1,z+1.1,BLANCO,m.horm,'tb'));
}
// Volumen de salidas: caja ciega con siete hileras de saeteras, volada sobre el acceso.
function cabezaEste(base,b,m,k,r){
  const z1=ESTE(k),x1=L(k),x0=L(k+1),c0=x0+3.4,w=x1-c0,zg=r.z+r.d/2,x=(c0+x1)/2;
  b.at(x,VUELO,z1,0,()=>{
    const huecos=[];
    for(let i=0;i<4;i++)for(let j=0;j<7;j++)huecos.push({x:-3.9+3.35*i,y:ALTO_E-VUELO-4.6-1.16*j,w:1.75,h:.52,retranqueo:.3,carpinteria:false,encendido:.35});
    S.muro(b,{largo:w,alto:ALTO_E-VUELO,grosor:.8,huecos,mat:m.horm,matInt:m.horm,colorInt:0xf7efe0});
    // Desde dentro, cada saetera es una ranura de cielo.
    for(const h of huecos)b.wall(h.x*1.12,h.y+h.h/2,-.82,2.5,.8,b.look.night?0x1c2636:0xf4f8fb,'light');
    if(k===4)S.letras(b,'ten fe',{x:-w/2+3.4,y:ALTO_E-VUELO-3,alto:1.35,fondo:.2,color:0x5b064b});
  });
  // Retranqueo entre volúmenes y muro lateral que asoma sobre el módulo vecino.
  prisma(b,x0,c0,VUELO,ALTO_E,z1-4.4,z1-3.6,BLANCO,m.horm,'sn');
  prisma(b,c0,c0+.7,VUELO,ALTO_E,z1-3.6,z1-.05,BLANCO,m.horm,'no');
  const atras=k?ESTE(k-1)-3.6:120.5;
  prisma(b,x1-.75,x1,k?P1-.6:P1,ALTO_E,atras,z1-.02,BLANCO,m.horm);
  // Vientre, luces empotradas, pantallas del porche y cierre acristalado.
  prisma(b,x0,x1-.7,VUELO-.5,VUELO,zg-.5,z1-.75,0xf4eddf,m.horm);
  for(let i=0;i<4;i++)S.repartir(zg+3,z1-3,6,z=>b.box(x0+3+i*(M-6)/3,VUELO-.51,z,1.4,.04,.22,LUZ,'light'));
  cierre(b,x0,x1,zg,r,1);
  prisma(b,c0+.4,c0+5.4,P1,VUELO-.5,z1-11,z1-4,BLANCO,m.horm,'tb');
  prisma(b,x1-6.2,x1-1.6,P1,VUELO-.5,z1-11,z1-4,BLANCO,m.horm,'tb');
  // Cuerpo bajo de acceso, con el rótulo en el más próximo a la avenida.
  prisma(b,x0+1.2,x1-1,VUELO-2,VUELO+.35,z1-1,z1+6.2,0xf6efe2,m.horm);
  b.floor((x0+x1)/2,VUELO-2.01,z1+2.6,M-3,6.6,0xcfd0cb,'paint');
  if(k===4)S.letras(b,'ZARAGOZA DELICIAS',{x:x0+M/2,y:VUELO-1.35,z:z1+6.2,alto:.95,fondo:.14,color:0x3e4648});
  // Suelo del porche y de la plaza, donde el plano no pone vestíbulo.
  const s0=r.z-r.d/2;
  if(k)suelo(base,m,x0,r.x-r.w/2,s0,zg);
  suelo(base,m,x0,x1,zg,z1+9);pilas(base,m,x0,x1,k?s0:s0+300,z1+9);
  prisma(base,x0,x1,P1-1.5,P1-.02,z1+8.6,z1+9,BLANCO,m.horm);
  if(k===4)prisma(base,SUR,SUR+.6,-1,P1-.02,z1-.5,z1+9,BLANCO,m.horm);
  bordes(base,k,r,s0,1);
}
// Volumen de llegadas: dos tercios de lamas verdosas y uno de hormigón, sobre el porche.
function cabezaOeste(base,b,m,k,r){
  const z0=OESTE(k),x0=L(k+1)-3.3,x1=L(k)-(k?3.3:0),w=x1-x0,corte=x0+w*.35,zg=z0+9;
  prisma(b,x0,corte,VUELO,ALTO_O,z0,z0+.8,BLANCO,m.horm);
  prisma(b,corte,x1,VUELO,ALTO_O,z0+.35,z0+.8,BLANCO,m.lamas,'e');
  for(let y=VUELO+1.05;y<ALTO_O;y+=2.1)b.box((corte+x1)/2,y,z0+.22,x1-corte,.07,.34,0x6f7d78,'metal');
  prisma(b,corte,x1,ALTO_O-.45,ALTO_O+.02,z0+.05,z0+.85,BLANCO,m.horm);
  // Cara interior, clara y con las ranuras de luz que dejan las lamas.
  b.wall((x0+x1)/2,(VUELO+ALTO_O)/2-1,z0+.84,w,ALTO_O-VUELO-2,0xf7efe0,m.horm,0,[[0,0],[w,0],[w,17],[0,17]]);
  for(let j=0;j<6;j++)b.box((corte+x1)/2,VUELO+3.2+j*2.1,z0+.86,(x1-corte)*.82,.5,.04,b.look.night?0xb98a52:0xf2f6f4,'light');
  // Costado sur, que asoma por delante del módulo siguiente.
  if(k<4)prisma(b,x0,x0+.75,P1-.6,ALTO_O,z0,OESTE(k+1)+1,BLANCO,m.horm);
  prisma(b,x1-.75,x1,VUELO,ALTO_O,z0+.02,z0+4,BLANCO,m.horm);
  prisma(b,x0,x1,VUELO-.5,VUELO,z0+.02,zg+.5,0xf4eddf,m.horm);
  for(let i=0;i<4;i++)b.box(x0+3+i*(w-6)/3,VUELO-.51,z0+4.5,1.4,.04,.22,LUZ,'light');
  cierre(b,x0,x1,zg,r,-1);
  const s1=k?r.z+r.d/2:zg;
  suelo(base,m,x0,x1,z0-7,k?Math.max(r.z-r.d/2,z0-7):r.z-r.d/2);
  if(k)suelo(base,m,x0,r.x-r.w/2,r.z-r.d/2,s1);
  pilas(base,m,x0,x1,z0-7,k?s1:z0+40);
  if(k)bordes(base,k,r,s1,-1);
}
// Frente de vidrio del vestíbulo, con el paño central libre para las puertas del plano.
function cierre(b,x0,x1,z,r,s){
  const h=VUELO-.5-P1,cx=S.acotar(r.x,x0+6,x1-6),p=5.6;
  for(const [a,c] of [[x0,cx-p],[cx+p,x1]])if(c-a>.6)b.at((a+c)/2,P1,z,s>0?0:Math.PI,()=>S.muroCortina(b,{largo:c-a,alto:h,modulo:1.6,altoModulo:2.1,marco:0x565e60,vidrio:0x9fc4c4}));
  b.box(cx,P1+3.7,z,2*p,h-3.4,.12,0x9fc4c4,'glass');b.box(cx,P1+3.02,z,2*p,.14,.2,0x565e60,'metal');
}
// Barandillas de vidrio hacia los andenes, donde el visor solo pone el forjado.
function bordes(b,k,r,z,s){
  b.at(0,P1,0,0,()=>{
    railGuard(b,r.x,z,r.w,0);
    // Kiosco oscuro y mampara verdosa del borde, como los que cierran cada módulo.
    const x=r.x+r.w/2-1.9,c=z+s*3;
    b.box(x,1.55,c,2,3.1,2.8,0x2f3638,'metal');b.box(x,3.16,c,2.16,.12,2.96,0x8f989b,'metal');b.box(x,.1,c,2.1,.2,2.9,0x8f989b,'metal');
    for(const e of [-1,1]){b.box(x,2.2,c+e*1.42,1.3,1.1,.04,0xe08a3c,'light');b.box(x+e*1.02,2.2,c,.04,1.1,1.9,0xe08a3c,'light')}
    b.box(r.x-1.6,1.35,z+s*5.2,r.w-7,2.7,.1,0x79b7ab,'glass');b.box(r.x-1.6,2.74,z+s*5.2,r.w-7,.09,.16,0xc9cfce,'metal');
  });
}

// Bloque norte: hotel y oficinas. Logias hacia el Ebro y damero de cajas de madera hacia los andenes.
const PLANTAS=[13.4,17,20.6,24.1,27.7];
function bloqueNorte(base,b,m,r){
  const z0=OESTE(0),z1=120.7,zc=(z0+z1)/2,l=z1-z0,x0=L(0),x1=NORTE;
  // Forjados que asoman como bandas blancas.
  PLANTAS.forEach((y,i)=>prisma(b,i?x1-1.6:x0+.4,x1,y-(i===4?.5:.42),y+(i===4?.75:.72),z0,z1,0xf3eee3,'paint'));
  prisma(b,x0+.4,x1-1.5,PLANTAS[4]-.3,PLANTAS[4]+.12,z0,z1,0xd8d5cb,'paint');
  prisma(b,x0+.4,x1-1.5,PLANTAS[0]-.42,PLANTAS[0],z0,z1,0xf4eddf,m.horm);
  for(let i=0;i<4;i++){
    const y=PLANTAS[i]+.72,h=PLANTAS[i+1]-.42-y;
    b.wall(x1-1.5,y+h/2,zc,l,h,BLANCO,m.logia,Math.PI/2,[[0,0],[l,0],[l,2.6],[0,2.6]]);
    // Tramos ciegos y pantallas, al tresbolillo de una planta a otra.
    let z=z0+6;const azar=[[3,6,2,9,4,7,3,8],[7,2,9,3,6,4,8,2],[4,9,3,7,2,8,5,6],[8,3,6,2,9,3,7,4]][i];
    for(let q=0;z<z1-12;q++){
      const largo=5.45*azar[q%8];
      b.box(x1-.75,y+h/2,z,1.5,h,.32,0xf3eee3);
      if(q%2)prisma(b,x1-1.4,x1-.02,y-.02,y+h+.02,z,Math.min(z+5.45*(1+q%3),z1-3),BLANCO,m.horm,'tb');
      z+=largo;
    }
  }
  // Testeros: el de poniente lleva las cuatro logias de esquina.
  prisma(b,x0+.3,x1-9.4,P1,PLANTAS[4]+.75,z0-.4,z0+.4,BLANCO,m.horm);
  prisma(b,x0+.3,x1,P1,PLANTAS[4]+.75,z1-.4,z1+.4,BLANCO,m.horm);
  for(let i=0;i<4;i++){const y=PLANTAS[i]+.72,h=PLANTAS[i+1]-.42-y;b.wall(x1-4.7,y+h/2,z0+1.2,9.4,h,BLANCO,m.logia,Math.PI,[[0,0],[9.4,0],[9.4,2.6],[0,2.6]]);b.box(x1-.2,y+h/2,z0+.6,.4,h,1.2,0xf3eee3)}
  // Planta baja retranqueada, casetones oscuros de cubierta.
  b.wall(x1-4.5,(P1+PLANTAS[0])/2-.2,zc,l-1,PLANTAS[0]-P1-.4,BLANCO,m.logia,Math.PI/2,[[0,0],[l,0],[l,2.6],[0,2.6]]);
  S.repartir(z0+3,z1-3,10.9,z=>b.box(x1-1.3,(P1+PLANTAS[0])/2-.2,z,.5,PLANTAS[0]-P1-.4,1.5,0xded8ca));
  S.tramos(z0+20,z1-20,8,(z,W,i)=>b.box(x1-5-(i%2)*2,PLANTAS[4]+1.3,z,5.2,2.4,9+(i%3)*4,0x3b4245,'metal'));
  // Zócalo y plaza norte a la cota de los vestíbulos.
  prisma(base,L(1)+3.6,L(1)+4.2,-.05,P1-.5,z0+2,z1+30,BLANCO,m.horm,'tb');
  // Escaleras fijas embebidas en el muro de contención: huecos oscuros en diagonal.
  for(let j=0;j<8;j++){
    const x=L(1)+3.58,z=V(0,j)+9,sube=p=>[x,p[1],z+p[0]];
    base.panel([[0,-.05],[17,7],[17,-.05]].map(sube),0x23282a,'paint');
    S.viga(base,sube([-.6,.55]),sube([16.6,7.65]),.12,.85,BLANCO,m.horm);S.viga(base,[x-.1,1.1,z-.6],[x-.1,8.2,z+16.6],.06,.06,0x9aa1a4,'metal');
    for(let q=1;q<6;q++)base.box(x-.01,q*1.15-.1,z+17-(17-q*2.75)/2,.03,.05,17-q*2.75-1,0x4b5356,'metal');
  }
  suelo(base,m,r.x+r.w/2,x1+12,z0,z1);prisma(base,x1+11.4,x1+12,-1,P1-.02,z0,z1,BLANCO,m.horm);
  prisma(base,L(0),x1+12,-1,P1-.62,z1-.6,z1,BLANCO,m.horm);prisma(base,L(0),x1+12,-1,P1-.62,z0,z0+.6,BLANCO,m.horm);
  base.at(x1+11.7,P1,zc,Math.PI/2,()=>S.balaustrada(base,[[-l/2,0],[l/2,0]],{forma:'hierro',alto:1.05,paso:base.look.detailed===false?2:.9,color:0x4a5255,mat:'steel'}));
  interiorNorte(b,m,z0,z1);
  // Antepecho de la galería hacia los andenes.
  base.at(0,P1,0,0,()=>{for(let z=r.z-r.d/2;z<r.z+r.d/2-.1;z+=21.8){const e=Math.min(21.8,r.z+r.d/2-z);railGuard(base,r.x-r.w/2+.06,z+e/2,e,Math.PI/2)}});
}
// Cada letra es una celda de 5,45 × 3,55 m: m caja de madera volada, v hueco con paños rojos,
// b ventana corrida blanca, «.» muro de hormigón.
const DAMERO=[['.mmmmv.v','v.bbbb.m','.bbvmm..'],['mmv.bbm.','.v.mmmv.','v.mbbm.v'],['mmmmb.v.','vb.bbmmm','.vmmmv.b']];
function interiorNorte(b,m,z0,z1){
  const x=L(0)+.4,y0=PLANTAS[1]-.1,h=3.55,c=5.45;
  b.at(x,0,0,0,()=>{
    b.wall(0,(P1+TECHO)/2,(z0+z1)/2,z1-z0,TECHO-P1,0xf7efe0,m.horm,-Math.PI/2,[[z0,P1],[z1,P1],[z1,TECHO],[z0,TECHO]]);
    for(let j=0;j<8;j++)for(let f=0;f<3;f++){
      const fila=DAMERO[(j*2+f)%3][f],y=y0+(2-f)*h,zi=V(0,j);
      for(let i=0;i<8;){
        const t=fila[i];let n=1;while(i+n<8&&fila[i+n]===t)n++;
        const w=n*c-.25,z=zi+(i+n/2)*c;i+=n;
        if(z+w/2>z1-1||t==='.')continue;
        if(t==='m'){
          prisma(b,-1.7-(f===1?.9:0),0,y+.15,y+h-.35,z-w/2,z+w/2,BLANCO,m.madera,'n');
          continue;
        }
        b.box(-.03,y+h/2-.1,z,.1,h-.8,w,b.look.night?0xe7b877:0x46565b,b.look.night&&(j+f+i)%3?'light':'window');
        const q=Math.round(w/1.35);
        for(let u=0;u<=q;u++)b.box(-.12,y+h/2-.1,z-w/2+w*u/q,.16,h-.8,.09,t==='v'?0x30383a:0xf0efe9);
        for(const g of [.42,h-.62])b.box(-.16,y+g,z,.26,.16,w+.15,0xf0efe9);
        if(t==='v')for(let u=0;u<q;u++)if((u*3+j+f)%4<2)b.box(-.1,y+h/2-.1+((u+j)%2?.62:-.55),z-w/2+w*(u+.5)/q,.1,h*.32,w/q-.1,0xb3202a);
      }
    }
    // Pilar redondo bajo cada vértice de la cubierta y foseado de luz junto al techo.
    for(let j=0;j<=8;j++)if(V(0,j)<z1)b.column(-1.2,(P1+TECHO)/2,V(0,j),.62,TECHO-P1,0xf1ebdf,'paint');
    b.box(-.3,TECHO-.55,(z0+z1)/2,.3,.12,z1-z0-1,LUZ,'light');
    // Banda granate del hotel y escaparates de la galería.
    prisma(b,-.55,0,PLANTAS[0]-.2,PLANTAS[1]-.3,z0+10,z1-1,0x7c1620,'paint','n');
    S.repartir(z0+3,z1-3,10.9,(z,W,i)=>{
      if(i%4===3)prisma(b,-.11,.01,P1+.1,P1+3.9,z-W/2+1.1,z+W/2-1.1,BLANCO,m.madera,'n');else b.box(-.05,P1+2.1,z,.12,3.6,W-2.2,b.look.night?0xe9bd80:0x6f8a8e,b.look.night?'light':'window');b.box(-.14,P1+4.05,z,.3,.26,W-2,0xf0efe9);
      if(i%4!==3)b.box(-.2,P1+4.42,z,.12,.34,W*.45,LUZ,'light');
    });
    for(const j of [1,4,6])b.at(-.55,PLANTAS[0]+1.05,V(0,j)+M,-Math.PI/2,()=>S.letras(b,'HOTEL CIUDAD DE ZARAGOZA ★★★★',{alto:.95,fondo:.05,color:0xf7efe0,mat:'paint'}));
  });
}

// Encuadres de las fotografías de referencia, para compararlos en el banco.
export const vistas=()=>({
  salidas:[[-5,10,343],[-5,24.8,243],38],vestibulo:[[12,9.7,148],[5,11.5,215],65],llegadas:[[70,10.5,-330],[2,19,-190],42],
  nave:[[-43.6,10.4,-20],[2.4,28.5,69],51],techo:[[-7,1.7,-20],[-1,29,8],70],norte:[[-36,12.5,-10],[62,17,2],56],
  ebro:[[205,14,-150],[70,15,-60],50],sur:[[-150,12,250],[-50,17,110],50],arcos:[[190,95,250],[0,18,0],46]
});
