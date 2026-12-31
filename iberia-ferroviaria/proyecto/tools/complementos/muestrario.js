// Muestrario: cada ayuda de superficies.js y cada acabado, para verlos con «node banco.mjs muestrario --vistas=…».
import * as S from '/dist/complementos/estaciones/superficies.js';
import {paired} from '/dist/estaciones/structure.js';
const {acabado}=S;

export const vistas=()=>({
  acabados:[[0,7,-66],[0,4,-38],44],'acabados-2':[[-24,3.4,-51],[-24,3.2,-38],48],
  huecos:[[-24,3.2,-29],[-24,3.6,-18],62],arcos:[[22,3.4,-29],[22,3.4,-18],62],
  bovedas:[[-26,6,-14],[-24,4,4],64],cerchas:[[24,5,-15],[24,4.5,4],66],
  cubiertas:[[-30,14,4],[-24,3,20],55],detalles:[[22,4.5,8],[22,3.4,20],62],
  conjunto:[[60,52,-78],[0,0,-4],44]
});
export function hall(base,b,layout,r,minuto){
  const L=b.look;
  // Con este nombre se rompe a medias, para comprobar que index.js deshace lo dibujado y cede a la reserva.
  if(r.name==='FALLO'){b.at(9,9,9,1,()=>{S.boveda(b,{luz:8,largo:9});b.box(0,0,0,9,9,9,0xff0000);b.floor(0,0,0,9,9,0xff0000);throw Error('fallo de prueba')})}
  paired(base,b,r,()=>{
    // Fila 1: acabados sobre paneles de 4 × 4 m.
    S.nombresAcabados.forEach((n,i)=>{
      const m=acabado(L,n),x=-48+(i%10)*10.6,y=i<10?2.4:7.4;
      b.at(x,y,-38,Math.PI,()=>{b.wall(0,0,0,4.6,4.6,0xffffff,m,0,[[0,0],[4.6,0],[4.6,4.6],[0,4.6]]);b.sign(0,-2.05,.05,3,.36,n)});
    });
    const extra=[['ladrillo',{aparejo:'soga',color:'#a5482f'}],['sillar',{relieve:'almohadillado'}],['sillar',{relieve:'rustico',color:'#b7a78c'}],['azulejo',{dibujo:'estrella'}],['azulejo',{dibujo:'talavera'}],['pizarra',{forma:'escama'}],['hormigon',{tabla:.12}],['chapa',{tipo:'casete'}],['chapa',{tipo:'ondulada'}]];
    extra.forEach(([n,o],i)=>b.at(-48+i*10.6,12.4,-38,Math.PI,()=>{b.wall(0,0,0,4.6,4.6,0xffffff,acabado(L,n,o),0,[[0,0],[4.6,0],[4.6,4.6],[0,4.6]]);b.sign(0,-2.05,.05,3.6,.36,n+' '+Object.values(o)[0])}));
    // Fila 2, izquierda: muro con todos los huecos.
    b.at(-24,0,-18,Math.PI,()=>{
      const ladr=acabado(L,'ladrillo'),piedra=0xd9cdb4;
      S.muro(b,{largo:36,alto:9,grosor:.7,mat:ladr,huecos:[
        {x:-15,y:0,w:2.4,h:2.8,arco:'medio',puerta:{hojas:2},recercado:{ancho:.35,vuelo:.08,color:piedra,clave:.1}},
        {x:-10.5,y:1.1,w:1.8,h:3,carpinteria:{montantes:1,travesanos:3},recercado:{ancho:.2,color:piedra},alfeizar:{}},
        {x:-6,y:1.1,w:2.6,h:2.6,arco:'medio',carpinteria:{montantes:2,travesanos:2,abanico:5},recercado:{ancho:.4,vuelo:.07,dovelas:11,color:piedra,color2:0xb4553b,clave:.1},alfeizar:{}},
        {x:-1.4,y:1.1,w:2.4,h:3,arco:'rebajado',flecha:.4,carpinteria:{color:0xe8e4da},reja:true,recercado:{color:piedra}},
        {x:3.2,y:1.1,w:2,h:2.8,arco:'apuntado',flecha:1.9,recercado:{ancho:.25,color:piedra}},
        {x:7.6,y:1.1,w:2,h:2.4,arco:'herradura',recercado:{ancho:.45,dovelas:13,color:0xf0e6cf,color2:0xb4553b,vuelo:.05,jambas:false}},
        {x:12,y:1.1,w:2.4,h:2.4,arco:'lobulado',lobulos:5,recercado:{ancho:.5,dovelas:15,color:0xf0e6cf,color2:0x9c4d3c,jambas:false}},
        {x:16,y:1.1,w:1.6,h:2.6,arco:'conopial',flecha:1.3,recercado:{ancho:.2,color:piedra}},
        ...S.fila(9,{largo:34,y:6.2,w:1.4,h:1.4,arco:'carpanel',flecha:.4,recercado:{ancho:.15,color:piedra},alfeizar:{}})]});
      S.cornisa(b,[[-18,0],[18,0]],{y:8.6,vuelo:.7,alto:.7,color:piedra});S.cornisa(b,[[-18,0],[18,0]],{y:5.2,vuelo:.25,alto:.3,perfil:'imposta',color:piedra});
      S.denticulos(b,{largo:36,y:8.55,color:piedra});S.cornisa(b,[[-18,0],[-16.3,0]],{y:0,vuelo:.12,alto:.8,perfil:'zocalo',color:piedra});
      S.balaustrada(b,[[-18,-.2],[0,-.2]],{y:9.3,color:piedra});S.balaustrada(b,[[0,-.2],[18,-.2]],{y:9.3,forma:'hierro',paso:.14,color:0x2c3a3c,mat:'metal'});
      b.at(0,0,0,0,()=>S.letras(b,'ESTACIÓN DEL NORTE',{y:5.62,alto:.42,fondo:.08,color:0x3a2c20}));
    });
    // Fila 2, derecha: arquerías, arcos, soportes, marquesinas.
    b.at(22,0,-18,Math.PI,()=>{
      const est=acabado(L,'estuco',{color:'#ead9b5'});
      ['medio','apuntado','herradura','lobulado'].forEach((t,i)=>b.at(-15+i*10,0,0,0,()=>S.arqueria(b,{largo:9,n:3,alto:5.6,imposta:2.7,tipo:t,mat:est,canto:.28,dovelas:9,colorArco:0xefe3c8,color2:0xb4553b,columna:{orden:['toscana','fundicion','octogonal','cilindrica'][i],color:0xdcd3c0}})));
      b.at(-10,0,-1,0,()=>S.marquesina(b,{largo:14,y:8.6,vuelo:3}));b.at(9,0,-1,0,()=>S.marquesina(b,{largo:14,y:8.6,vuelo:3,tipo:'tirantes'}));
      S.reloj(b,0,7.4,.3,1.8,minuto);b.box(0,7.4,-.4,40,3,.6,0xe5dccb);
    });
    // Fila 3: bóvedas y cúpulas a la izquierda, cerchas a la derecha.
    const pz=acabado(L,'pizarra'),zn=acabado(L,'zinc');
    [['medio',.3],['rebajado',.3],['eliptico',.3],['apuntado',.3]].forEach(([t,g],i)=>S.boveda(b,{x:-46+i*9,y:3,z:0,luz:7,flecha:t==='apuntado'?5:t==='medio'?null:2,largo:9,tipo:t,grosor:g,color:0xe4ddcf,colorInt:0xc9d0d2}));
    S.cupula(b,{x:-44,y:0,z:11,radio:3.4,nervios:12,mat:zn,color:0xffffff});S.cupula(b,{x:-35,y:0,z:11,radio:3,alto:5,tipo:'bulbo',mat:pz});
    S.casquete(b,{x:-27,y:2,z:11,radio:3.6,flecha:1.6,color:0x9dbcc4,mat:'skylight'});S.cono(b,{x:-19,z:11,radio:2.6,alto:5,mat:pz});
    S.reglada(b,[[-14,1,8],[-8,5,8]],[[-14,5,14],[-8,1,14]],{n:12,color:0xd9d3c6});
    for(const z of [-4,0,4]){S.cercha(b,{luz:0.001+14,y:7,z,tipo:'warren',color:0xc9cdce});}
    b.at(12,0,0,0,()=>{for(const z of [-3,0,3])S.arcoDeDion(b,{luz:14,flecha:4,canto:.9,y:4.5,altoPilar:4.5,z,paneles:16,color:0x3d5552})});
    b.at(28,0,0,0,()=>{for(const z of [-3,0,3])S.cuchillo(b,{luz:12,alto:2.6,y:4,z});S.cercha(b,{luz:12,y:8,z:0,tipo:'pratt',pendiente:.8});S.cercha(b,{luz:12,y:8,z:3,tipo:'cruz'})});
    S.mallaEspacial(b,{x:44,y:4,z:0,w:15,d:12,modulo:2.5});
    // Fila 4: tejados, lucernarios, relieves, vidriera, letras, cerramientos.
    const tj=acabado(L,'teja');
    [['cuatro',tj],['dos',tj],['mansarda',acabado(L,'pizarra',{forma:'escama'})],['pabellon',zn]].forEach(([t,m],i)=>b.at(-46+i*13,0,24,0,()=>{b.box(0,2,0,8,4,6,0xe5dccb);S.tejado(b,{w:8,d:6,y:4,alto:2.8,tipo:t,mat:m,testero:1})}));
    ['dos','piramide','boveda','diente'].forEach((t,i)=>S.lucernario(b,{x:8+i*8,y:0,z:31,w:5,d:8,tipo:t}));
    b.at(22,0,20,Math.PI,()=>{
      b.at(-16,0,0,0,()=>S.muroCortina(b,{largo:9,alto:7}));b.at(-6,0,0,0,()=>{b.box(0,3.5,-.2,8,7,.2,0x53606a,'window');S.lamas(b,{largo:8,alto:7})});
      b.at(3.4,0,0,0,()=>S.relieve(b,{y:1,w:6,h:5,fondo:.35,nu:64,nv:64,color:0xd9cdb4,pinta(g,w,h){g.fillStyle='#777';g.beginPath();g.arc(w/2,h/2,w*.42,0,7);g.fill();g.fillStyle='#fff';g.font='bold '+h*.5+'px serif';g.textAlign='center';g.textBaseline='middle';g.fillText('N',w/2,h*.54)}}));
      S.vidriera(b,'prueba',{x:12,y:.8,contorno:S.contornoHueco({x:12,y:.8,w:6,h:3,arco:'medio'}),pinta(g,w,h){const c=['#d9512c','#e8b23a','#2f7fb0','#3d9a63','#efe6c8'];const n=9;for(let i=0;i<n;i++)for(let j=0;j<n;j++){g.fillStyle=c[(i*3+j*2)%5];g.fillRect(i*w/n,j*h/n,w/n+1,h/n+1)}S.emplomado(g,Array.from({length:n+1},(_,i)=>[[i*w/n,0],[i*w/n,h]]).concat(Array.from({length:n+1},(_,i)=>[[0,i*h/n],[w,i*h/n]])),6)}});
      S.letras(b,'ten fe Zaragoza & Ñandú 2027',{x:-2,y:7.6,z:0,alto:1.1,fondo:.25,color:0x6b1f52});
    });
  });
  return true;
}
