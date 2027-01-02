// Sexta serie de edificios propios, según fotografías: terminales urbanas e intermodales.
import {span} from './geometry.js';
import {lado,testero,pi,admin,letras,pilar,relojDePared,marquesina} from './fachadas-piezas.js';
import {vigo} from './fachadas-norte.js';
import {muro,caja,piel,corona,luces,placa,cada} from './fachadas-modernas.js';

// Banda de chapa o de malla por delante de un muro, con sus pliegues verticales.
function banda(b,L,y0,y1,z,col,junta,paso=.9){b.box(0,(y0+y1)/2,z,L,y1-y0,.16,col,'metal');span(-L/2+.2,L/2-.2,paso,x=>b.box(x,(y0+y1)/2,z+.1,.05,y1-y0,.06,junta,'metal'))}

// ---------- León: zócalo de piedra, gran ventanal y visera metálica afilada con la caja de madera de la entrada.
const leon=frente=>(base,b,layout,r)=>caja(base,b,layout,r,{H:7,col:0xe4ddcd,px:1.8,py:.9,junta:0xc2baa8,coro:0x7f8588,pw:10,ph:3.3,carp:0x2c3236,
  huecos:(k,L,e)=>k==='z0'?(e?[{x:-L*.3,w:9,y0:1,y1:5},{x:L*.3,w:9,y0:1,y1:5}]:cada(L,3,{w:9.5,y0:1,y1:5})):cada(L,Math.max(2,Math.round(L/8)),{w:5.2,y0:1,y1:4.6}),
  cara(k,L,e,H){
    if(k!=='z0'){banda(b,L,5.5,H+.1,.1,0x868c90,0x6f7579);return}
    // La visera avanza y se afila hacia un extremo.
    const A=frente?5.4:2.6,C=frente?2.6:5.4,gris=0x7d8387;
    b.panel([[-L/2,5.3,.1],[L/2,5.3,.1],[L/2,6.1,C],[-L/2,6.1,A]].reverse(),0xa5abae,'metal');
    b.panel([[-L/2,6.1,A],[L/2,6.1,C],[L/2,8.1,C+.5],[-L/2,8.1,A+.5]],gris,'metal');
    b.panel([[-L/2,8.1,A+.5],[L/2,8.1,C+.5],[L/2,8.3,-1],[-L/2,8.3,-1]],0x8d9397,'metal');
    for(const s of [-1,1]){const v=s<0?A:C,q=[[s*L/2,5.3,.1],[s*L/2,6.1,v],[s*L/2,8.1,v+.5],[s*L/2,8.3,-1]];b.panel(s>0?q:q.reverse(),gris,'metal')}
    span(-L/2+.4,L/2-.4,1.1,x=>{const v=A+(C-A)*(x+L/2)/L;b.beam([x,6.12,v+.03],[x,8.08,v+.53],.05,.05,0x6a7074,'metal')});
    if(!e.length){relojDePared(b,-L*.42,4,.12,1.2,0,0x2e3235);return}
    const t=e[0].t,m=0x9a5c33;b.box(t,3.75,2.6,13,.9,5.2,m,'paint');for(const s of [-1,1])b.box(t+s*6,1.7,2.6,1,3.4,5.2,m,'paint');for(let y=.4;y<4.2;y+=.38)for(const s of [-1,1])b.box(t+s*6,y,5.22,1.02,.03,.03,0x6f3f22,'paint');for(let y=3.4;y<4.2;y+=.26)b.box(t,y,5.22,13,.03,.03,0x6f3f22,'paint');
    b.at(0,0,4.5,0,()=>{letras(b,t-1,7.1,.25,6,1.2,'LEÓN','#7d8387');admin(b,t+4.6,7,.25,.95,'#7d8387','#35c08c')});
  }});
// ---------- Vigo-Guixar: prisma de hormigón visto y fachada de vidrios de colores a franjas.
const TINTES=[0x6d4a9c,0xeef1ee,0x9fce3a,0xf0f2ee,0x2d5aa8,0xb7dd4d,0x2f7f86,0xf0f2ee,0x7fb63a,0x32479a];
const guixar=(base,b,layout,r)=>caja(base,b,layout,r,{H:8,col:0xb9b6ac,px:2.4,py:1.25,junta:0x98958b,coro:0xe6e6e1,carp:0x3b4347,pw:9,ph:3.1,
  huecos:()=>[],
  cara(k,L,e){
    if(k==='z1'||(k==='x1'&&r.d<20)){return}
    const n=Math.floor((L-5)/1.25);for(let i=0;i<n;i++){const x=-L/2+2.9+i*1.25;b.box(x,5.1,.05,1.2,4.5,.1,TINTES[(i*7+(i>>2))%TINTES.length],'paint')}
    for(const y of [2.8,7.4])b.box(0,y,.1,L-4.4,.14,.2,0xe9eae6,'metal');for(let i=0;i<=n;i++)b.box(-L/2+2.27+i*1.25,5.1,.1,.06,4.6,.16,0xe3e5e2,'metal');
    if(k!=='z0')return;const t=e[0]?.t||0;
    b.box(t,3.5,1.7,11,.14,3.2,0xa8cfc4,'glass');for(let i=-2;i<=2;i++)b.beam([t+i*2.4,3.4,.1],[t+i*2.4,4.6,3.2],.1,.1,0xe2e5e3,'metal');
    letras(b,t+11,1.5,.06,6,1.7,'VIGO','#b9b6ac','#8a877d');b.sign(t,3.2,.3,7,.42,'ESTACIÓN DE VIGO-GUIXAR',0,{bg:'#2b2336',fg:'#e9e9f0',fontSize:.74});
  }},()=>{if(r.d<20)lado(b,r,-1,()=>{letras(b,-1,6.9,.16,7.4,.8,'VIGO-GUIXAR','#d9d9d4','#45494a')})});
// ---------- Almería, estación intermodal: piedra blanca a hiladas con el acceso en un corte diagonal.
const intermodal=(base,b,layout,r)=>caja(base,b,layout,r,{H:8.4,col:0xf1efe8,py:.55,junta:0xd2cfc5,coro:0xe2dfd5,carp:0x3a4043,pw:11,ph:3.3,puerta:{hondo:1.2},
  huecos:(k,L,e)=>k==='z0'?[{x:L*.33,w:16,y0:4.9,y1:6.3},{x:-L*.43,w:4.6,y0:4.6,y1:6.4},{x:L*.14,w:4.4,y0:1,y1:2.6}]:cada(L,Math.max(2,Math.round(L/12)),{w:7,y0:1,y1:3.4}),
  cara(k,L,e,H){if(!e.length)return;const t=e[0].t;
    b.box(t-4,H+1.1,-1.4,26,2.4,2.8,0xf1efe8,'paint');for(let y=H+.3;y<H+2.2;y+=.55)b.box(t-4,y,.01,26,.025,.012,0xd2cfc5,'paint');
    letras(b,t-4,H+.9,.04,19,1.25,'ESTACIÓN INTERMODAL','#f1efe8','#8b8d8c');
    b.panel([[t-6.8,3.4,.06],[t+6.8,3.4,.06],[t+6.8,7.6,.06]],0xb9b8b2,'paint');letras(b,t+3.1,4.3,.1,6,.75,'ALMERÍA','#b9b8b2','#2f3436');admin(b,t+5.3,5.3,.1,.5,'#b9b8b2')}});
// ---------- Llamaquique: pabellón de vidrio en el parque con rodela de cristal y rótulo rojo en la coronación.
const llamaquique=(base,b,layout,r)=>caja(base,b,layout,r,{H:5.6,col:0xb8bfbf,coro:0xc9cfcf,carp:0xaab2b3,cielo:0xdfe3e2,losa:0x93a9a8,pw:9,ph:2.7,g:.14,puerta:{tono:0xa9c9c4},
  huecos:(k,L,e)=>e?[{x:-L/2+3.35,w:5.6,y0:.3,y1:5.1,m:1.5,t:2.4,tono:0xa3c6c0},{x:L/2-3.35,w:5.6,y0:.3,y1:5.1,m:1.5,t:2.4,tono:0xa3c6c0}]:[{x:0,w:L-.9,y0:.3,y1:5.1,m:1.5,t:2.4,tono:0xa3c6c0}],
  cara(k,L,e){if(!e.length)return;const t=e[0].t;b.wall(t,4,.1,8.6,2.1,0xa3c6c0,'glass');for(let i=-3;i<=3;i++)b.box(t+i*1.43,3.9,.14,.07,2.4,.1,0xaab2b3,'metal');placa(b,t,5.75,.2,'Llamaquique',8.4,.95);admin(b,t+2.6,4.2,.2,.62,'#a3c6c0')}
},(E,H)=>{const R=3.4,x=-r.w/2-R+.5,n=20;for(let i=0;i<n;i++){const a=i/n*pi*2,c=(i+1)/n*pi*2,P=q=>[x+Math.cos(q)*R,Math.sin(q)*R],[u,v]=P(a),[s,t]=P(c);if(u>-r.w/2&&s>-r.w/2)continue;b.panel([[u,.2,v],[s,.2,t],[s,4.6,t],[u,4.6,v]],0xa3c6c0,'glass');b.box(u,2.4,v,.09,4.7,.09,0xaab2b3,'metal');for(const y of [.2,2.5,4.7])b.beam([u,y,v],[s,y,t],.09,.09,0xaab2b3,'metal')}b.column(x,4.76,0,R+.1,.14,0xc9cfcf,'metal')});
// ---------- Vigo Urzáiz, centro comercial sobre las vías: malla metálica, cristalera baja y cubierta blanca de picos.
const urzaiz=alta=>(base,b,layout,r)=>{
  const {w,d}=r;if(alta)vigo(base,b,layout,r);
  caja(base,b,layout,r,{H:alta?6.6:6.5,col:0xaeb4b7,coro:0xd8dcdd,carp:0x3a4246,pw:12,ph:3.6,luzx:24,luzz:26,paso:13,losa:alta?0xd9dcda:0,
    huecos:(k,L)=>cada(L,Math.round(L/18),alta?{w:9,y0:.4,y1:2.9,m:2.2}:{w:14.5,y0:.3,y1:5,m:2.4,t:2.3}),
    cara(k,L,e,H){if(alta)banda(b,L+.6,3.2,H+1.4,.5,0xb9bfc2,0x949b9f,1.7);else{
      // El conjunto se apoya en un basamento de piedra con escaparates. El frente de la plaza queda abierto.
      if(k!=='z0')b.at(0,-6.45,-1.2,0,()=>muro(b,L-2.6,6.4,cada(L-2.6,Math.round(L/24),{w:12,y0:.5,y1:4,m:2.4,t:2.2}),{col:0x9c9a93,px:3,py:1.6,junta:0x7f7d77,carp:0x3a4246,coro:0x8a8882}));
      for(let i=0,n=Math.round(L/36);i<=n;i++)b.beam([-L/2+1.5+i*(L-3)/n,0,.5],[-L/2+1.5+i*(L-3)/n+2.4,H+3,.5],.36,.36,0xd4d8d8,'metal')}
    }
  },(E,H)=>{if(!alta)return;
    // Plano plegado: cada módulo sube a un pico y baja al siguiente.
    const P=(i,j)=>[-w*.4+i*w*.8/6,H+1.3+((i+j)%2?3.2:.5)+(j%3)*.5,-d/2+9+j*(d-70)/16];
    for(let i=0;i<6;i++)for(let j=0;j<16;j++){const a=P(i,j),c=P(i+1,j),e=P(i+1,j+1),f=P(i,j+1);b.panel([f,c,a],0xf3f5f4,'paint');b.panel([f,e,c],0xe6eaea,'paint')}
  });
};
// ---------- Santiago, intermodal: celosía dorada sobre un basamento de vidrio.
const santiago=(base,b,layout,r)=>caja(base,b,layout,r,{H:10.4,col:0x8f8a72,coro:0xb9ab6d,carp:0x2f3638,pw:11,ph:3.5,luzx:14,luzz:12,
  huecos:(k,L)=>cada(L,Math.round(L/9),{w:7.8,y0:0,y1:4.6,m:1.9,t:2.3}),
  cara(k,L,e,H){const o=0xc9b872;banda(b,L+1.4,5,H+.9,.7,o,0xa4944f,.55);for(const y of [6.6,8.2,9.8])b.box(0,y,.84,L+1.4,.04,.05,0xa4944f,'metal');
    for(let i=0,n=Math.round(L/9);i<n;i++){const x=-L/2+(i+.5)*L/n,s=i%2?1:-1;b.beam([x-s*3,0,.4],[x+s*3,5,.5],.2,.2,0x3b4143,'metal')}
    if(k==='z1'||k==='x0'){const m=Math.min(27,L*.66);letras(b,-L*.04,6.2,.95,m,m/17,'SANTIAGO DE COMPOSTELA · DANIEL CASTELAO'.replace(' · ','-'),'#c9b872');admin(b,-L*.04+m/2+2,6.2,.95,.95,'#c9b872')}}});
// ---------- Málaga, acceso de Cercanías: piedra dorada a despiece grande, alero metálico y pies inclinados.
const malaga=(base,b,layout,r)=>caja(base,b,layout,r,{H:7.4,col:0xdcbd8b,px:1.5,py:.75,junta:0xb99a6a,coro:0x8e979b,carp:0x2f3639,pw:15,ph:5,
  huecos:(k,L,e)=>e?[]:cada(L,Math.round(L/10),{w:5.5,y0:1,y1:3.4}),
  cara(k,L,e,H){if(!e.length)return;const t=e[0].t;b.panel([[t-15,H+.4,5.6],[t+15,H+1.1,5.6],[t+15,H+.9,-2],[t-15,H+.2,-2]],0x9aa4a8,'metal');b.panel([[t+15,H+.7,5.6],[t-15,H,5.6],[t-15,H-.1,-.2],[t+15,H+.6,-.2]],0xb7c0c3,'metal');b.panel([[t-15,H,5.6],[t+15,H+.7,5.6],[t+15,H+1.1,5.6],[t-15,H+.4,5.6]],0x6e777b,'metal');
    for(const x of [-12,-6,6,12])b.beam([t+x,0,3.4],[t+x+1.2,H+.2,4.6],.3,.3,0x2f5f86,'metal');for(let i=-3;i<=3;i++)b.box(t+i*3.6,H-.1,3,.3,.06,.3,0xfff2d8,'light');
    b.box(t,5.45,.12,15.4,.85,.2,0x262c2f,'metal');letras(b,t,5.45,.26,13.2,.66,'MÁLAGA MARÍA ZAMBRANO','#262c2f')}});
// ---------- Zaragoza-Goya: vidrio de suelo a techo bajo una ola de madera con el canto turquesa.
const goya=(base,b,layout,r)=>{
  const {w,d}=r,f=(x,z)=>4.9+1.7*Math.cos((z/d*2+.12)*pi*1.12)-.05*x+(Math.abs(z)>d*.42?(Math.abs(z)-d*.42)*.25:0);
  caja(base,b,layout,r,{H:3,col:0x9fa8a8,g:.14,cielo:0,losa:0,pilares:0,carp:0x6f7a7c,coro:0x8b9697,pw:9,ph:2.7,puerta:{tono:0x9ec0bd},
    huecos:(k,L,e)=>e?[{x:-L*.28,w:L*.4,y0:.2,y1:2.7,m:1.5,t:9,tono:0x9ec0bd},{x:L*.28,w:L*.4,y0:.2,y1:2.7,m:1.5,t:9,tono:0x9ec0bd}]:[{x:0,w:L-1,y0:.2,y1:2.7,m:1.5,t:9,tono:0x9ec0bd}],
    cara(k,L,e){if(e.length)placa(b,e[0].t,4.05,.5,'Zaragoza-Goya',8,.8)}
  },()=>{corona(b,-w/2+.1,w/2-.1,-d/2+.1,d/2-.1,3.05,f,{col:0x6f7a7c,m:1.5,tono:0x9ec0bd});piel(b,f,-w/2-2.4,w/2+2.6,-d/2-3.4,d/2+3.4,2,28,.5,0x6fbcae,0xb98250);luces(b,f,w,d,6)});
  for(let z=-d/2+7;z<d/2-3;z+=10)pilar(base,layout,r,0,z,.34,f(0,z),0x7d8788,'metal');
};
// ---------- Miraflores: nave de dos colores, parda arriba y teja abajo, con el corte escalonado.
const miraflores=(base,b,layout,r)=>caja(base,b,layout,r,{H:9.2,col:0x56403f,zh:4.4,zoc:0xb5603c,px:2.4,py:1.1,junta:0x46302f,coro:0x3d2c2b,carp:0x2a2c2d,pw:9,ph:3,
  huecos:(k,L,e)=>e?[{x:-L*.42,w:1.6,y0:6.4,y1:7.6},{x:L*.42,w:2,y0:5.6,y1:7.2}]:cada(L,3,{w:3,y0:5.6,y1:7.2}),
  cara(k,L,e){for(let i=0;i<5;i++)b.box(L*(.02+i*.1),4.4-.44*i,.012,L*.1,.9,.02,i%2?0x56403f:0x5d4645,'paint');if(!e.length)return;const t=e[0].t;placa(b,t+2,8,.1,'Miraflores',7.6,.85);for(const [g,x] of [['C',-3],['i',-4.3]])b.sign(t+x,8,.1,1,1,g,0,{bg:g==='C'?'#d0202d':'#f2f2f0',fg:g==='C'?'#ffffff':'#d0202d',fontSize:.8,recorte:false});marquesina(b,10,3.95,1.6,0x3d2c2b,t)}});
// ---------- Elx-Parc: volumen de pizarra negra con la entrada rehundida y un tótem rojo en el paseo.
const elxParc=(base,b,layout,r)=>caja(base,b,layout,r,{H:5.6,col:0x3c4144,px:1.1,py:.55,junta:0x2c3033,coro:0x2f3336,carp:0x1f2325,pw:r.w>30?10:17,ph:3.3,puerta:{hondo:1.6,tono:0x6f8790},
  huecos:(k,L,e)=>e?[]:k[0]==='x'?cada(L,4,{w:4.5,y0:0,y1:3.2,tono:0x6f8790}):[{x:0,w:6,y0:0,y1:3.2,tono:0x6f8790}],
  cara(k,L,e){if(!e.length)return;const t=e[0].t;b.box(t,4.5,.9,20,2.1,1.8,0x3c4144,'paint');for(const y of [3.9,4.45,5])b.box(t,y,1.81,20,.03,.02,0x2c3033,'paint');b.box(t,3.43,.9,19.8,.05,1.7,0xd9dad6,'paint');b.at(0,0,1.8,0,()=>{placa(b,t+2,4.6,.08,'Elx-Parc',6,1);admin(b,t-6.4,4.5,.06,.9,'#3c4144','#35a37a')});b.box(t+13,4,4.5,.9,8,.35,0xd0202d,'paint');b.sign(t+13,7.2,4.7,.72,.72,'C',0,{bg:'#ffffff',fg:'#d0202d',fontSize:.8,recorte:false})}});
// ---------- Anexos de alta velocidad: hormigón claro, ventanal corrido y pies de color.
export const anexo=(o={})=>(base,b,layout,r)=>caja(base,b,layout,r,{H:r.h,col:o.col??0xdedad0,px:2.4,py:1.2,junta:o.junta??0xbdb9ae,coro:o.coro??0x9aa1a4,carp:0x343b3f,pw:11,ph:3.4,
  huecos:(k,L,e)=>e?[]:cada(L,Math.max(1,Math.round(L/8.5)),{w:6.6,y0:.3,y1:Math.min(4.8,r.h-1.8),m:1.65,t:2.2}),
  cara(k,L,e,H){for(let i=0,n=Math.max(1,Math.round(L/8.5));i<=n;i++){const x=-L/2+.3+i*(L-.6)/n;if(!e.some(q=>Math.abs(q.t-x)<6))b.box(x,H/2,.16,.42,H,.42,o.pie??0xcac6bb,'paint')}if(!e.length)return;const t=e[0].t;marquesina(b,14,3.8,3,o.coro??0x9aa1a4,t);if(o.nombre){letras(b,t,H-1.2,.1,9.6,.9,o.nombre,'#'+(o.col??0xdedad0).toString(16).padStart(6,'0'),'#3d4245');admin(b,t,H-2.3,.1,.8,'#'+(o.col??0xdedad0).toString(16).padStart(6,'0'))}}});

export const URBANAS={
  '15100':{'Vestíbulo de cabecera':leon(true),'Acceso a la estación pasante':leon(false)},
  '22308':{'Vestíbulo':guixar,'Ala longitudinal':guixar},
  '56312':{'Vestíbulo intermodal':intermodal},
  '15218':{'Pabellón de Llamaquique':llamaquique},
  '08223':{'Galería de Vialia':urzaiz(false),'Vialia locales y restauración':urzaiz(true)},
  '31400':{'Vestíbulo de la intermodal':santiago},
  '54500':{'Vestíbulo':malaga},
  '70807':{'Vestíbulo':goya},
  '71100':{'Vestíbulo':miraflores},
  '62103':{'Vestíbulo':elxParc,'Galería de acceso':elxParc},
  '79300':{'Vestíbulo de alta velocidad':anexo({col:0xd6d2c6})},
  '78400':{'Anexo de alta velocidad':anexo({pie:0x2f62b5,nombre:'LLEIDA-PIRINEUS'})},
  '60911':{'Vestíbulo de alta velocidad':anexo({col:0xd9d0be,junta:0xb8ae9a}),'Cabecera de Cercanías':anexo({col:0xd9d0be,junta:0xb8ae9a})}
};
for(const s of Object.values(URBANAS))for(const k of Object.keys(s))if(/Vialia/.test(k))s[k.replaceAll('Vialia','Vialío')]=s[k];
