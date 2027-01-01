// El personal de cada tren: baja al llegar, revisa billetes en la puerta, atiende a los
// viajeros y sube el último, justo antes de que se cierren las puertas. Los uniformes son
// versiones propias de los de cada compañía, a juego con la pintura de sus trenes.
import {familyOf,newLook} from '../../estaciones/liveries.js';
import {Guion} from './guion.js';

const {PI,hypot,atan2,min,max,abs}=Math;
const u=(abrigo,pantalon,camisa,acento,gorra=null,zapato=0x1a1b1f)=>({abrigo,pantalon,camisa,acento,gorra,zapato});
const ANTES={
  ave:u(0x262d47,0x20263c,0xf0eff2,0x8c1f63,0x262d47),avant:u(0x262d47,0x20263c,0xf0eff2,0x8c1f63,0x262d47),
  intercity:u(0x2b2c3c,0x23242f,0xe9e7f0,0x812257,0x2b2c3c),regional:u(0x4b4d57,0x2c2d35,0xe6e9f2,0xd96c26,0x4b4d57),
  cercanias:u(0x4c4f58,0x2b2d33,0xeef0f2,0xd42a38,0xb51f2b),avlo:u(0x6b1a62,0x2c2438,0xf7f1ea,0xf08a3c,0x6b1a62),
  rodalies:u(0x3d4046,0x292b30,0xf3f1ec,0xed702e,0xd9611f),lottu:u(0x24474a,0x1f2d30,0xf1f3ef,0x12a57d,0x24474a),
  ouigo:u(0x1c2338,0x171c2c,0xf4f5f6,0xd92a68,0x27a5cf),iryo:u(0xb2141f,0x17181b,0xf3f1ee,0x5f0d15,null)};
const NUEVA={...ANTES,
  ave:u(0x0d2b49,0x0a2038,0xf2f6fa,0x35a9d2,0x0d2b49),avant:u(0x0d2b49,0x0a2038,0xf2f6fa,0x3f93a3,0x0d2b49),
  intercity:u(0x560a4b,0x2c1029,0xfaf2ea,0xff7f49,0x560a4b),regional:u(0x5c0f51,0x2f1a2c,0xf7f0fa,0xff7f45,0x5c0f51),
  cercanias:u(0x54495a,0x2e2a33,0xfaf4ef,0xf02840,0xd8203a),avlo:u(0x0b2c48,0x0a2031,0xf1fbf8,0x2be0b6,0x0b2c48)};
export const uniformeDe=(row,modelo,fecha)=>{
  const f=familyOf(row.product,modelo),l=newLook(fecha)?NUEVA:ANTES;return {...(l[f]||l.ave),familia:f};
};
// Cuántos van en cada tren. En Cercanías, el cuarto es de seguridad.
const PUESTOS={largo:['puerta','puerta','atiende','jefe'],corto:['jefe','puerta','atiende']};
export const puestosDe=f=>/cercanias|rodalies|regional|avlo/.test(f)?PUESTOS.corto:PUESTOS.largo;
const CUERPOS=['azafata','ejecutivo'];

// Ratos del tren en el andén con las puertas abiertas, en segundos desde que se detiene.
export const CIERRE=7.2;
export function ratos(it){
  const fin=it.stay*60-CIERRE;
  return it.stay>36?[[4,658],[(it.stay-22)*60+4,fin]]:[[4,fin]];
}
// Busca sitio junto a la puerta, a un lado o al otro.
const junto=(vale,x,z,pasos=[1.2,-1.2,1.55,-1.55,2,-2])=>{for(const d of pasos)if(vale(x,z+d))return z+d;return null};

// Prepara el reparto de un tren: puertas atendidas y punto de información.
export function reparto({it,puertas,cuenta,x,s,vale,r}){
  const orden=puertas.slice().sort((a,b)=>(cuenta.get(b)||0)-(cuenta.get(a)||0)||a-b);
  const [a=puertas[0],b=puertas.find(z=>z!==a)??a]=orden,borde=x,plan={it,s,puestos:{}};
  const sitio=(z,pasos)=>{const q=junto(vale,borde,z,pasos);return q===null?null:{x:borde,z:q,puerta:z}};
  plan.puestos.puerta=[sitio(a),sitio(b)];
  const otra=puertas.filter(z=>z!==a&&z!==b).sort((p,q)=>abs(p-a)-abs(q-a))[0]??a;
  plan.puestos.jefe=[sitio(otra,[1.9,-1.9,2.6,-2.6,1.3,-1.3])];
  const k=r()<.5?1:-1;
  plan.puestos.atiende=[sitio(a,[4.3*k,-4.3*k,3.4*k,-3.4*k,5.6*k,-5.6*k,2.6*k])];
  if(plan.puestos.atiende[0])plan.puestos.atiende[0].x=x-s*.55;
  return plan;
}

// Viajeros que preguntan antes de subir, uno detrás de otro.
export const HABLA=15.5;
export function conversacion(g,e,w,q,S,y,s){
  const lado=S.x-s*.95,p=[lado,y,S.z+.12],mira=atan2(S.x-p[0],S.z-p[2]);
  g.anda([w,p],e.v,e.andar);const t0=g.T;
  g.quieto(5.2,p,mira,'hablar').quieto(6.4,p,mira,'escuchar').quieto(HABLA-11.6,p,mira,e.maleta?'esperarMaleta':'hablar');
  if(hypot(q[0]-p[0],q[2]-p[2])>.05)g.anda([p,q],e.v,e.andar);
  return [t0,g.T];
}

// Cuándo abre el embarque: enseguida en las paradas, unos veinte minutos antes en las cabeceras.
export const abreEmbarque=it=>it.stay>6?max(150,(it.stay-20)*60):min(18,it.stay*60*.24);
// Un viajero que llega por el andén, enseña el billete a quien atiende la puerta y sube.
export function embarca({e,S,cota,xb,dentro,s,y,desde}){
  const dz=S.z>S.puerta?1:-1,Q=[S.x-s*1.02,y,S.z-dz*.5],mira=atan2(S.x-Q[0],S.z-Q[2]);
  return new Guion().anda([desde,[Q[0],y,Q[2]+(desde[2]>Q[2]?.9:-.9)],Q],e.v,e.andar,{entra:1})
    .quieto(3.1,Q,mira,e.maleta?'esperarMaleta':'movil')
    .anda([Q,[xb-s*.3,y,S.puerta],[dentro,cota,S.puerta]],.98,e.maleta?'andarMaleta':'pasear',{sale:1});
}

// Guion de una persona del tren para un rato de puertas abiertas.
export function servicio({e,puesto,S,rato,sube,cota,xb,dentro,s,y,charlas,r,ultimo}){
  const g=new Guion(),[t0,t1]=rato,dz=S.z>S.puerta?1:-1,P=[S.x,y,S.z],via=s*PI/2;
  const A=[dentro,cota,S.puerta],B=[xb-s*.3,y,S.puerta],v=1.12;
  const giro=abs(P[0]-B[0])>.35?[B,[P[0],y,S.puerta+dz*.55],P]:[B,P];
  g.oculto(.01).anda([A,...giro],v,'andar',{entra:1});
  const vuelta=new Guion().anda([P,...giro.slice(0,-1).reverse(),A],v,'andar',{sale:1}).T;
  const resta=()=>t1-t0-g.T-vuelta-ultimo;
  const publico=atan2(-s*.75,-dz*.35);            // hacia la cola, de espaldas al tren
  const queda=(d,a,gesto)=>{d=min(d,resta());if(d>.25)g.quieto(d,P,a,gesto)};
  if(puesto==='jefe'){
    // Mira a un lado y a otro, recorre un tramo y da la salida con la mano.
    queda(5+r()*3,publico,'esperar');
    const lejos=[P[0],y,P[2]+dz*(7+r()*5)];let n=0;
    while(resta()>26&&n++<40){
      const libre=resta()>2*abs(lejos[2]-P[2])+18&&e.recto(P,lejos);
      if(libre){
        g.anda([P,lejos],1.02,'pasear').quieto(5+r()*5,lejos,publico+(r()-.5),r()<.5?'hablar':'cruzados').anda([lejos,P],1.02,'pasear');
      }else queda(9,publico+(r()-.5),'cruzados');
      queda(6+r()*8,via+(r()<.5?-1:1)*1.2,r()<.5?'esperar':'vigilar');
      if(resta()>60)queda(14+r()*16,publico,'esperar');
    }
    queda(max(0,resta()-4.4),via+dz*1.35,'esperar');
    queda(4.4,via+dz*1.35,'saludar');
  }else if(puesto==='atiende'){
    for(const [a,b] of charlas){
      const c=a-t0-g.T;if(c>.3)queda(c,publico,c>12?'cruzados':'esperar');
      const hacia=atan2(-s*.95,.12);
      queda(5.2,hacia,'escuchar');queda(4.4,hacia,'indicar');queda(max(0,b-t0-g.T),hacia,'hablar');
    }
    while(resta()>14){queda(7+r()*5,publico+(r()-.5)*.8,r()<.4?'indicar':'esperar');queda(6+r()*8,publico,'cruzados')}
    queda(resta(),publico,'saludar');
  }else{
    // Mientras bajan, saluda; cuando empieza el embarque, pasa los billetes por el lector.
    queda(max(2.4,sube-t0-g.T),publico,'saludar');
    let n=0;while(resta()>13&&n++<160){
      queda(8.8,publico,'escanear');
      if(r()<.34)queda(5.6,publico,r()<.5?'hablar':'indicar');
    }
    queda(resta(),publico,'escanear');
  }
  const falta=t1-t0-g.T-vuelta-ultimo;if(falta>.02)g.quieto(falta,P,publico,'esperar');
  g.anda([P,...giro.slice(0,-1).reverse(),A],v,'andar',{sale:1});
  return g;
}

// Viste a una persona con el uniforme del tren que le ha tocado.
export function uniforma(p,vestuario,cuerpo,x){
  vestuario.cambia(p,cuerpo);
  p.abrigo=x.abrigo;p.pantalon=x.pantalon;p.camisa=x.camisa;p.acento=x.acento;p.zapato=x.zapato;
  p.terminal=true;
}
export const cuerpoDe=(k,semilla)=>CUERPOS[(k+(semilla>.5?1:0))%2];
