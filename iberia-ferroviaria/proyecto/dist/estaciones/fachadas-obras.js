// Edificios que todavía son proyecto, según las láminas publicadas: Lugo, Vitoria y La Sagrera.
import {span} from './geometry.js';
import {techo,lado,testero,sitio,calle,admin,letras,cortina,juntas} from './fachadas-piezas.js';
const PIZ=0x4b5156,PIN=0xb98a57;

// Lugo: nave alargada de pizarra y vidrio, con dos faldones oscuros que se cruzan y sofito de madera.
function lugo(base,b,layout,r){
  const {w,d}=r,H=7.4;
  const pizarra=(x,W,h)=>{b.box(x,h/2,-.3,W,h,.8,PIZ,'paint');b.wall(x,h/2,.12,W,h,0x66727c,'slates')};
  calle(b,r,-1,()=>{
    b.at(0,0,w/2,0,()=>{
      pizarra(-d/2+4,8,H);pizarra(d/2-5,10,H+1);pizarra(6,3,H);
      cortina(b,d/2-3.5,H,{x:-d/4+4.5-1.2,m:2,t:1.85,col:0x30373b,tono:0x8fb0b6});cortina(b,d/2-17.5,H,{x:d/4-1.3,m:2,t:1.85,col:0x30373b,tono:0x8fb0b6});
      for(let y=3.6;y<H;y+=.55){b.box(-d/4+3.3,y,.5,d/2-4.5,.05,.18,0xb9bfbf,'metal')}
      b.box(3,3.3,1.4,34,.22,2.8,0x3b4347,'metal');
      admin(b,d/2-5,H-.9,.3,1.1,'#4b5156','#4fc08d');letras(b,-d/2+4,5.6,.3,5.4,1.2,'LUGO',null,'#f2efe6');
    });
    b.at(0,0,-w/2,pi,()=>{pizarra(-d/2+5,10,H);pizarra(d/2-4,8,H);cortina(b,d-18,H,{x:1,m:2.4,t:2.4,col:0x30373b,tono:0x8fb0b6})});
    for(const s of [-1,1])b.at(s*d/2,0,0,s*pi/2,()=>{pizarra(-w/2+2.5,5,H);cortina(b,w-5,H,{x:2.5,m:2,t:1.85,col:0x30373b,tono:0x8fb0b6})});
    // Dos faldones: el alto cubre la parte de las vías y el bajo vuela sobre la plaza.
    const faldon=(x0,x1,z0,h0,z1,h1)=>{const P=[[x0,h0,z0],[x1,h0,z0],[x1,h1,z1],[x0,h1,z1]],g=.55,up=P.map(v=>[v[0],v[1]+g,v[2]]);
      const cara=(q,c,m)=>{b.panel(q,c,m)};
      const sube=z0>z1?up:up.slice().reverse(),baja=z0>z1?P.slice().reverse():P;cara(sube,0x565d62,'corrugated');cara(baja,PIN,'floor');
      b.beam([x0,h0+g/2,z0],[x1,h0+g/2,z0],.16,g+.1,0x3a4145,'metal');b.beam([x0,h1+g/2,z1],[x1,h1+g/2,z1],.16,g+.1,0x3a4145,'metal');for(const x of [x0,x1])b.beam([x,h0+g/2,z0],[x,h1+g/2,z1],.16,g+.1,0x3a4145,'metal')};
    faldon(-d/2-3,d/2+2,-w/2-3.4,8.6,1.5,12.2);faldon(-d/2+6,d/2+4,w/2+3.6,7.7,-.5,10.6);
    cortina(b,d-4,2,{y:9.9,z:.9,m:2.4,t:2,col:0x30373b,tono:0xa9c3c8});
    span(-d/2+6,d/2-4,9,x=>{b.beam([x,H-.2,w/2],[x,7.8,w/2+3.3],.2,.3,PIN,'floor')});
  });
  sitio(b,r,()=>{techo(b,w,d,H-.3,0xcfa877);span(-d/2+6,d/2-6,9,z=>{for(const x of [-w/2+1.4,w/2-1.4])b.column(x,H/2,z,.22,H,0x7d4a33,'metal')})});
}

// Vitoria: ampliación de madera adosada a la estación de 1934, con pórticos laminados y vidrio hasta el suelo.
function vitoria(base,b,layout,r){
  const {w,d}=r,H=8.2;
  const cara=L=>{cortina(b,L,H-.9,{m:1.5,t:3.4,col:0x8a6338,tono:0xa3bcc0});const n=Math.round(L/3);for(let i=0;i<=n;i++)b.box(-L/2+i*L/n,H/2,.45,.34,H,.9,PIN,'floor');b.box(0,H-.35,.45,L+.5,.9,1,PIN,'floor');b.box(0,.25,.2,L,.5,.4,0xc3bba9,'paint')};
  sitio(b,r,()=>{
    lado(b,r,1,()=>{cara(d);letras(b,0,H+1.3,.9,d*.62,1.2,'VITORIA-GASTEIZ',null,'#6b4a2b')});lado(b,r,-1,()=>cara(d));testero(b,r,1,()=>cara(w));
    b.box(0,H+.35,0,w+4.4,.3,d+3,0xc9a271,'floor');b.box(0,H+.62,0,w+4.6,.28,d+3.2,0x6c6f6c,'metal');span(-d/2+1.5,d/2-1.5,3,z=>b.box(0,H-.1,z,w+3.8,.55,.24,PIN,'floor'));
    for(const x of [-w*.24,w*.24])b.box(x,H+1,0,2.6,.6,d*.7,0xa9c3c8,'skylight');techo(b,w,d,H-.6,0xe0c49a,4.5);
  });
}

// La Sagrera: pabellón de vidrio del patio intermodal, bajo la pérgola de madera.
function sagrera(base,b,layout,r){
  const {w,d}=r,H=6.4,cara=L=>{cortina(b,L,H,{m:2.4,t:3.2,col:0x4d555a,tono:0xa6c2c8});b.box(0,H-.2,.2,L+.4,.7,.7,0xf0efe9,'paint')};
  sitio(b,r,()=>{
    for(const s of [-1,1]){lado(b,r,s,()=>cara(d));testero(b,r,s,()=>cara(w))}
    b.box(0,H+.3,0,w+3,.5,d+3,0xf0efe9,'paint');b.box(0,H+.04,0,w+2.6,.06,d+2.6,0xc79a66,'floor');techo(b,w,d,H-.4,0xf2efe8);
    lado(b,r,-1,()=>{letras(b,-3,H+1.35,.9,14,1.3,'LA SAGRERA',null,'#2f3a40');admin(b,8.6,H+1.3,.9,1.1,null,'#17795a')});
  });
}
const pi=Math.PI;
export const OBRAS={
  '20309':{'Nueva estación de Lugo':lugo},
  '11208':{'Ampliación de madera':vitoria},
  sagrera:{'Pabellón del patio intermodal':sagrera}
};
