// Más edificios propios compuestos sobre fotografías: Donostia, Oviedo, León, Santiago, A Coruña, Córdoba,
// Cádiz, Santander, Jerez y Vigo.
import {span} from './geometry.js';
import {planta,faja,cornisa,tronco,reloj,relojDePared,techo,lado,testero,sitio,tejado,pi} from './fachadas-piezas.js';

// Almenado de esquinas con sillares, balaustrada y columna, que se repiten en varias.
const sillares=(b,x,y,h,col,an=.9,sale=.14)=>{for(let i=0,k=y+.28;k<y+h;k+=.56,i++)b.box(x,k,.04,i%2?an:an*.68,.5,sale,col,'paint')};
const balaustrada=(b,W,y,col,x=0,z=0,pilar=4)=>{b.box(x,y+.1,z,W,.2,.42,col,'paint');b.box(x,y+.98,z,W,.16,.46,col,'paint');span(x-W/2+.2,x+W/2-.2,.5,q=>b.box(q,y+.54,z,.17,.72,.17,col,'paint'));span(x-W/2+.25,x+W/2-.25,pilar,q=>b.box(q,y+.6,z,.5,1.2,.5,col,'paint'))};
const columna=(b,x,z,y,h,r,col)=>{b.column(x,y+h/2,z,r,h,col);b.box(x,y+.16,z,r*2.9,.32,r*2.9,col,'paint');b.box(x,y+h-.18,z,r*3.1,.36,r*3.1,col,'paint')};
// Alero de teja muy volado, con canes de madera.
const alero=(b,W,y,v,col=0x9c5a3c,mad=0x4a342a)=>{b.panel([[-W/2-.4,y-.5,v],[W/2+.4,y-.5,v],[W/2+.4,y+.35,-.3],[-W/2-.4,y+.35,-.3]],col,'clay');b.panel([[W/2+.4,y-.62,v],[-W/2-.4,y-.62,v],[-W/2-.4,y-.1,-.1],[W/2+.4,y-.1,-.1]],mad,'paint');span(-W/2,W/2,.9,x=>b.beam([x,y-.3,0],[x,y-.66,v-.1],.14,.2,mad,'paint'))};
const marquesina=(b,W,y,v,col,x=0)=>{b.box(x,y,v/2,W,.34,v,col,'metal');b.box(x,y-.19,v/2,W-.3,.05,v-.3,0xe8e6df,'paint');span(x-W/2+1.5,x+W/2-1.5,3,q=>b.box(q,y-.23,v*.55,1.3,.05,.3,0xffe9c8,'light'))};

// ---------- Estación del Norte de Donostia: ladrillo rojo y arenisca, pórtico de columnas con reloj y volumen de lamas.
function donostia(base,b,layout,r,minuto){
  const {w,d}=r,ro=0xb5685a,cr=0xe9dcbd,P=17,C=17,H=5.6,viejo=layout.fase==='antes';
  const ala=(W,n,x,tipo)=>{planta(b,W,n,{x0:x,alto:H,o:1.6,h:3.7,col:ro,cerco:cr,carp:0x5a2a26,vidrio:tipo?'glass':'window',tono:tipo?0xa9bfc0:0x3d4a50,luz:tipo});cornisa(b,W,H+.15,cr,.4,x);b.box(x,.5,.05,W,1,.16,0xb7ab95,'paint')};
  sitio(b,r,()=>{
    for(const s of [1,-1])lado(b,r,s,()=>{
      const calle=s>0,L=calle?d-P:d,ox=calle?-P/2:0;
      const A=(L-C)/2;for(const k of [-1,1]){ala(A,7,ox+k*(C/2+A/2),calle);for(const e of [C/2+.45,C/2+A-.45])sillares(b,ox+k*e,1,H-1,cr)}
      // Cuerpo central de dos plantas.
      b.at(ox,0,.5,0,()=>{planta(b,C,5,{alto:H,o:1.7,h:3.8,col:ro,cerco:cr,carp:0x5a2a26,vidrio:'glass',tono:0xa9bfc0});faja(b,C,H+.1,.4,.3,cr);planta(b,C,5,{y:H+.3,alto:4.2,o:1.35,base:.8,h:2.4,col:ro,cerco:cr,carp:0xe9dcbd});cornisa(b,C,H+4.7,cr,.6);balaustrada(b,C,H+5.3,cr,0,-.1,3.4);for(const k of [-1,1])sillares(b,k*(C/2-.5),0,H+4.5,cr,1);
        if(calle)b.sign(0,H+4,.14,11,.62,'DONOSTIA   SAN SEBASTIÁN',0,{bg:'#a04a3e',fg:'#f2e9d2',fontSize:.8,weight:700})});
      if(!calle)return;
      // Marquesina roja de la acera.
      b.box(ox,4.55,2.1,L-2,.16,3.4,0x8f2f28,'corrugated');span(ox-L/2+1.2,ox+L/2-1.2,.5,x=>b.box(x,4.3,3.78,.28,.34,.05,0xa23a30,'metal'));span(ox-L/2+2,ox+L/2-2,5.2,x=>{b.tube([x,3,.2],[x,4.5,3.2],.05,0x8f2f28);b.tube([x,4.5,.2],[x,4.5,3.6],.05,0x8f2f28)});
      // Pórtico monumental de arenisca.
      const px=d/2-P/2,ar=0xc5ad82,gr=0xa49c8b;b.at(px,0,.6,0,()=>{
        for(let i=0;i<6;i++){const x=-P/2+1.1+i*(P-2.2)/5;for(const q of i===0||i===5?[-.45,.45]:[-.42,.42]){b.box(x+q,.7,0,.66,1.4,.9,ar,'paint');columna(b,x+q,0,1.4,4,.27,gr);b.box(x+q,2.2,0,.62,.3,.62,ar,'paint')}b.box(x,5.7,0,1.9,.5,1.1,gr,'paint');b.box(x,3.2,-3.4,1.2,6.4,.8,ar,'paint')}
        b.box(0,6.35,-1.5,P,.9,5,gr,'paint');cornisa(b,P,6.95,gr,.7);balaustrada(b,P,7.5,gr,0,.1,2.8);for(let i=0;i<6;i++){const x=-P/2+1.1+i*(P-2.2)/5;b.box(x,9,.1,.7,.5,.7,gr,'paint');b.ball(x,9.6,.1,.62,.9,.62,gr,'paint','ball')}
        b.box(0,9.3,.1,2.5,2.8,.8,gr,'paint');for(const k of [-1,1])b.ball(k*1.55,8.9,.1,1.1,1.7,.6,gr,'paint');b.ball(0,11,.1,1.5,1.1,.8,gr,'paint');reloj(b,0,9.55,.56,1.8,minuto);
        b.wall(0,2.9,-3.1,P-2,5.8,0x8fa5a8,'glass');for(let i=0;i<6;i++)b.box(0,.1+i*.16,-.9-i*.36,P-3,.2,.38,0xb7ab95,'paint');
      });
    });
    for(const s of [-1,1])testero(b,r,s,()=>{planta(b,w,3,{alto:H,o:1.6,h:3.7,col:ro,cerco:cr,carp:0x5a2a26});cornisa(b,w,H+.15,cr,.4)});
    b.box(0,H+.3,0,w-.4,.3,d-.4,0x9c4a3a,'clay');b.box(0,H+2.6,-P*0+P/2,w-1,4.2,C-.2,ro,'paint');
    if(!viejo){
      // Volumen alto de la ampliación, forrado de lamas.
      const V=d-P-4,x=-w*.16,z=P/2;b.box(x,H+3.2,z,w*.6,5.4,V,0x3b4448,'window');b.box(x,H+6.1,z,w*.72,.5,V+2,0xd9d6cc,'paint');for(const s of [-1,1]){span(z-V/2,z+V/2,.62,q=>b.box(x+s*w*.31,H+3.2,q,.34,5.4,.09,0x9a8f63,'metal'));span(x-w*.3,x+w*.3,.62,q=>b.box(q,H+3.2,z+s*(V/2+.12),.09,5.4,.34,0x9a8f63,'metal'))}
    }
    techo(b,w,d,H-.2);
  });
}

// ---------- Oviedo: cuerpo central de arenisca con tres arcos y gran reloj, torres laterales y aleros de teja.
function oviedo(base,b,layout,r,minuto){
  const {w,d}=r,pi1=0xd8bd90,som=0xb9975f,tej=0xa4583a,C=17,T=5.4,M=C+2*T,A=(d-M)/2,mad=0x4d2f2a;
  const sillar=(W,y0,y1,x=0,z=.015)=>{for(let y=y0+.62,i=0;y<y1;y+=.62,i++){b.box(x,y,z,W,.025,.02,som,'paint');span(x-W/2+(i%2?.5:1.1),x+W/2-.3,1.3,q=>b.box(q,y-.31,z,.025,.6,.02,som,'paint'))}};
  sitio(b,r,()=>{
    lado(b,r,-1,()=>{
      for(const k of [-1,1]){
        const x=k*(M/2+A/2);
        // Zócalo comercial con lunetos verdes, toldos y terraza con barandilla.
        b.at(x,0,2.6,0,()=>{planta(b,A,7,{alto:5,o:3,h:4.4,col:pi1,arco:true,vidrio:'glass',tono:0xa3bbb6});for(let i=0;i<7;i++){const q=-A/2+(i+.5)*A/7;b.ball(q,3.05,-.18,2.9,2.5,.12,0xa9bd6c,'paint');b.box(q,1.5,-.2,2.9,2.9,.1,0x39474b,'window');b.box(q,3.02,.6,3.4,.1,1.5,0x8d4436,'paint')}b.box(0,5.05,-.2,A,.3,1,som,'paint');balaustrada(b,A,5.2,0xc9aa78,0,.05,4.2);b.box(0,5,-1.5,A,.2,2.6,0xc8b79a,'paint')});
        b.at(x,5.1,0,0,()=>{planta(b,A,6,{alto:3.6,o:1.7,base:.5,h:2.1,col:0xd3bd98,cerco:som,carp:0x5b2f2b});b.at(0,3.6,0,0,()=>alero(b,A,.2,1.4,tej,mad))});
      }
      b.at(0,0,3,0,()=>{
        planta(b,C,3,{alto:7.4,o:3.7,h:6.1,col:pi1,arco:true,cerco:som,vidrio:'glass',tono:0xa9bfc0,carp:0x3c2f2b,luz:true});sillar(C,6.2,7.4);b.at(0,7.3,0,0,()=>alero(b,C-1,.4,1.5,tej,mad));
        b.box(0,10.6,-.3,C,6,.6,pi1,'paint');sillar(C,7.9,13.4);for(const k of [-1,1]){b.wall(k*5.2,10.4,.02,1.3,1.5,0x3d4a50,'window');b.box(k*5.2,11.35,.1,2.2,.3,.25,som,'paint');b.box(k*5.2,9.45,.12,2.2,.3,.34,som,'paint');for(const q of [-1,1])b.box(k*5.2+q*.95,10.4,.1,.3,2,.25,som,'paint')}
        for(let i=0;i<24;i++){const a=i/24*pi*2;b.box(Math.sin(a)*1.95,10.6+Math.cos(a)*1.95,.1,.56,.42,.3,som,'paint',0,0,-a)}b.sign(0,10.6,.14,3.3,3.3,String(Math.round(minuto)),0,{style:'clock',bg:'#f5f1e6'});
        b.at(0,13.6,0,0,()=>alero(b,C,.3,1.7,tej,mad));
        for(const k of [-1,1])b.at(k*(C/2+T/2),0,-.5,0,()=>{for(const [y,h] of [[0,4.6],[4.6,3.6],[8.2,3.6]])planta(b,T,1,{y,alto:h,o:1.3,base:1.2,h:h-2,col:pi1,cerco:som,carp:0xe9dcbd});sillar(T,0,11.8);b.at(0,11.8,0,0,()=>alero(b,T,.3,1.5,tej,mad))});
      });
      // Tótem de la plaza.
      b.box(M/2+3.5,4.6,7,2.2,9.2,.7,0x6d7379,'metal');b.box(M/2+2.2,5,7,.5,10,.72,0x1f8a5f,'metal');b.sign(M/2+3.5,8.4,7.37,2,.7,'admin',0,{bg:'#1f8a5f',fg:'#ffffff',fontSize:.86,weight:700});b.sign(M/2+3.5,5.6,7.37,1.9,.5,'OVIEDO',0,{bg:'#6d7379',fg:'#ffffff',fontSize:.9,weight:700});
    });
    for(const s of [-1,1])testero(b,r,s,()=>{planta(b,w,4,{alto:5,o:2.6,h:4.3,col:pi1,arco:true,vidrio:'glass',tono:0xa3bbb6});planta(b,w,4,{y:5,alto:3.7,o:1.6,base:.6,h:2.1,col:0xd3bd98,cerco:som,carp:0x5b2f2b})});
    lado(b,r,1,()=>{planta(b,d,18,{alto:5,o:2.7,h:4.2,col:pi1,vidrio:'glass',tono:0xa9bfc0});b.box(0,6.9,-.3,d,3.8,.5,0xd3bd98,'paint')});
    b.at(0,0,0,0,()=>tejado(b,w+1.6,d+1.6,8.9,2.6));b.box(-w*.18,11.2,0,w*.64+3,5.2,M-.4,0xd3bd98,'paint');b.at(-w*.18,0,0,0,()=>tejado(b,w*.64+5,M+1.5,13.9,2.4));
    techo(b,w,d,4.9,0xe8dcc4);for(let i=0;i<9;i++)base.box(w*.1,2.45,-d/2+(i+.5)*d/9,.8,4.9,.8,pi1,'paint');
  });
}

// ---------- Antigua estación del Norte de León: gris azulado con pilastras crema, pináculos y tres escudos con el reloj.
function leon(base,b,layout,r,minuto){
  const {w,d}=r,az=0xa4a6a8,cr=0xe9e2cc,H1=5,H2=3.9,H=H1+H2;
  const cara=(W,n,calle)=>{
    planta(b,W,n,{alto:H1,o:1.75,h:3.8,col:az,arco:true,cerco:cr,carp:0x2e3034});faja(b,W,H1,.34,.24,cr);planta(b,W,n,{y:H1,alto:H2,o:1.35,base:1.1,h:2,col:az,cerco:cr,carp:0xf1efe6});cornisa(b,W,H+.2,cr,.5);b.box(0,H+1,-.1,W,.9,.4,cr,'paint');
    b.box(0,.55,.06,W,1.1,.2,0xc9bfa8,'paint');for(let i=0;i<=n;i++){const x=-W/2+i*W/n,e=i===0||i===n;b.box(x,H/2,.05,e?1:.5,H,.16,cr,'paint');b.box(x,H+1.25,-.06,.62,1.5,.56,cr,'paint');b.box(x,H+2.05,-.06,.8,.16,.72,cr,'paint')}
  };
  const escudo=(x,t)=>{b.box(x,H+1.7,.06,3,2.1,.5,cr,'paint');for(let i=0;i<9;i++){const a=(i/8-.5)*pi;b.box(x+Math.sin(a)*1.35,H+2.3+Math.cos(a)*1.35,.1,.56,.4,.66,cr,'paint',0,0,-a)}for(const k of [-1,1])b.ball(x+k*2,H+1.5,.06,1.5,1.5,.4,cr,'paint');if(t)reloj(b,x,H+2.2,.36,1.8,minuto);else{b.box(x,H+2.2,.34,1,1.2,.12,0xd9b13c,'paint');b.ball(x,H+2.2,.42,.6,.8,.1,0x7d2f6a,'paint')}};
  sitio(b,r,()=>{
    for(const s of [1,-1])lado(b,r,s,()=>{
      const n=19,B=d/n,C=B*5;if(s<0){cara(d,n,false);return}
      for(const k of [-1,1])b.at(k*(C/2+B*3.5),0,0,0,()=>cara(B*7,7));
      planta(b,C,5,{alto:H1,o:3.7,h:4.1,col:0x6d7075,carp:0x1d2022,vidrio:'glass',tono:0x8fa5a8,luz:true});faja(b,C,H1,.34,.24,cr);planta(b,C,5,{y:H1,alto:H2,o:2.8,base:1,h:2.1,col:az,cerco:cr,carp:0xe9e6da});cornisa(b,C,H+.2,cr,.5);b.box(0,H+1,-.1,C,.9,.4,cr,'paint');
      for(let i=0;i<5;i++){const x=(i-2)*B;for(let k=-2;k<=2;k++){b.box(x+k*.74,2.05,-.25,.07,4.1,.1,0x1d2022,'metal')}if(i)b.box(x-B/2,H/2,.05,.9,H,.16,cr,'paint')}
      marquesina(b,11,4.4,2.6,0x2b2e32);b.sign(0,4.4,2.63,6,.6,'LEÓN',0,{bg:'#2b2e32',fg:'#ffffff',fontSize:.9,weight:760});escudo(0,true);escudo(-C*.55,false);escudo(C*.55,false);
    });
    for(const s of [-1,1])testero(b,r,s,()=>{cara(w,3,false);b.panel([[-3.4,H+1.4,.15],[3.4,H+1.4,.15],[0,H+3.1,.15]],cr,'paint');b.box(0,H+1.9,.2,1,1.1,.12,0xd9b13c,'paint');b.sign(0,H1+1.9,.2,2.2,.8,'admin',0,{bg:'#4a5058',fg:'#35c08a',fontSize:.8,weight:700})});
    b.box(0,H+.5,0,w-.5,.25,d-.5,0x8d6a58,'clay');techo(b,w,d,H1-.15);
  });
  // Nave de hierro rojo que cubría las vías, hoy plaza.
  b.at(r.x-r.w/2-13,r.y,r.z,0,()=>{const W=24,ro=0xb02a26,hh=7.4;span(-d/2+2,d/2-2,8,z=>{for(const s of [-1,1]){b.column(s*W/2,hh/2,z,.16,hh,ro);b.beam([s*W/2,hh,z],[0,hh+4.6,z],.2,.3,ro);for(let i=1;i<6;i++){const x=s*W/2*i/6,y=hh+4.6*(1-i/6);b.tube([x,hh+.2,z],[x,y,z],.05,ro);b.tube([x,hh+.2,z],[s*W/2*(i-1)/6,hh+4.6*(1-(i-1)/6),z],.05,ro)}}b.beam([-W/2,hh+.2,z],[W/2,hh+.2,z],.16,.2,ro)});
    for(const s of [-1,1]){const q=[[s*W/2,hh+.1,d/2-2],[s*W/2,hh+.1,-d/2+2],[0,hh+4.8,-d/2+2],[0,hh+4.8,d/2-2]];b.panel(s>0?q:q.reverse(),0x8f2b27,'corrugated')}});
}

// ---------- Santiago de Compostela: granito, pórtico de cinco arcos bajo balaustrada y torre del reloj almenada.
function santiago(base,b,layout,r,minuto){
  const {w,d}=r,gr=0xa69780,cl=0xbcae96,os=0x857762,tej=0xa65f42,C=25,H=5.8,T=7.4,n=5;
  const despiece=(W,y0,y1,x=0)=>{for(let y=y0+.5,i=0;y<y1;y+=.5,i++)b.box(x,y,.012,W,.03,.02,os,'paint')};
  sitio(b,r,()=>{
    for(const s of [-1,1])lado(b,r,s,()=>{
      const A=(d-C)/2;for(const k of [-1,1]){const x=k*(C/2+A/2);b.at(x,0,0,0,()=>{planta(b,A,5,{alto:H-.6,o:1.5,base:s<0?.2:0,h:3.3,col:gr,cerco:cl,carp:0xf0eee6,vidrio:'window'});despiece(A,0,H-.6);b.at(0,H-.6,0,0,()=>alero(b,A,.15,.7,tej,0x6b5a46))})}
      if(s>0){planta(b,C,5,{alto:H,o:2.8,h:4.2,col:gr,arco:true,vidrio:'glass',tono:0xa9bfc0});return}
      b.wall(0,2.6,-.4,C,5.2,0x3c3a36,'paint');b.at(0,0,-.35,0,()=>planta(b,C,5,{alto:5.2,o:2.2,h:3.3,col:gr,cerco:cl,carp:0xf0eee6,vidrio:'glass',tono:0xb9c9c6,luz:true}));
      // Arquería sobre columnas.
      const B=C/n,o=B-1.25,v=4.6;b.at(0,0,v,0,()=>{
        planta(b,C,n,{y:2.9,alto:H-2.9,o,h:o/2+.02,col:gr,arco:true,cerco:cl,vidrio:null,g:.9});
        for(let i=0;i<=n;i++){const x=-C/2+i*B;for(const q of i===0?[.4]:i===n?[-.4]:[0])columna(b,x+q,-.45,0,2.95,.42,cl)}despiece(C,4.9,H);
        cornisa(b,C,H+.1,cl,.45);balaustrada(b,C,H+.65,cl,0,0,C/5);for(let i=0;i<=n;i++)b.ball(-C/2+.25+i*(C-.5)/n,H+2.1,0,.46,.5,.46,cl,'paint','ball');
        b.sign(0,H-.36,.16,13,.5,'SANTIAGO DE COMPOSTELA',0,{bg:'#a69780',fg:'#ffffff',fontSize:.86,weight:760});
      });
      b.box(0,H-.1,v/2-.3,C,.3,v,os,'paint');
      // Planta alta retranqueada.
      b.at(0,H,-.4,0,()=>{planta(b,C-3,6,{alto:3.5,o:1.1,base:1,h:1.7,col:0xe9dec0,cerco:gr,carp:0xf3f1ea});for(const k of [-1,1])sillares(b,k*(C/2-1.9),0,3.5,gr,1)});
    });
    for(const s of [-1,1])testero(b,r,s,()=>{planta(b,w,4,{alto:H-.6,o:1.5,base:.9,h:2.4,col:gr,cerco:cl,carp:0xf0eee6});despiece(w,0,H-.6)});
    b.at(0,0,0,0,()=>tejado(b,w+.6,d+.6,H-.5,1.9));b.box(.2,H+1.9,0,w-1.4,3.2,C-3.2,0xe9dec0,'paint');b.at(0,0,0,0,()=>tejado(b,w+.6,C-1.6,H+3.5,1.8));
    // Torre del reloj.
    b.at(-w/2+T/2-1.2,0,-d/2-T/2+2,0,()=>{for(const [x,z,g] of [[0,T/2,0],[0,-T/2,pi],[T/2,0,pi/2],[-T/2,0,-pi/2]])b.at(x,0,z,g,()=>{for(const [y,h] of [[0,5.4],[5.4,4.4],[9.8,4.4]])planta(b,T,1,{y,alto:h,o:1.3,base:1.4,h:2.1,col:gr,cerco:cl,carp:0xf0eee6});despiece(T,0,14.2);faja(b,T,9.7,.3,.2,cl);cornisa(b,T,14.3,cl,.6);b.box(0,15.1,0,T+.3,.8,.5,gr,'paint');span(-T/2+.5,T/2-.5,1.5,q=>b.box(q,15.9,0,.7,.9,.5,gr,'paint'));if(x<0||z<0)reloj(b,0,8.9,.16,1.7,minuto)});
      b.box(0,14.4,0,T-.4,.3,T-.4,os,'paint');for(const x of [-1,1])for(const z of [-1,1]){b.column(x*T/2,15.2,z*T/2,.75,3.6,gr);b.ball(x*T/2,17.2,z*T/2,1.1,.9,1.1,cl,'paint','ball')}});
    techo(b,w,d,H-.7);
  });
}

// ---------- A Coruña San Cristovo: frente de pilastras escalonadas, torre de granito y galería lateral.
const granito=0xb39d7e,granitoO=0x8f7b60,granitoC=0xc4b193;
const hiladas=(b,W,y0,y1,x=0,z=.014)=>{for(let y=y0+.7;y<y1;y+=.7)b.box(x,y,z,W,.03,.02,granitoO,'paint')};
function corunaFrente(base,b,layout,r,minuto){
  const {w,d}=r;
  sitio(b,r,()=>{
    testero(b,r,-1,()=>{
      const T=9.4,x0=-w/2+T/2,V=34,vx=3.4;
      // Torre: ligeramente en talud, con rendijas y reloj.
      b.at(x0,0,-T/2+.6,0,()=>{tronco(b,0,0,0,T+.5,T+.5,T-.7,T-.7,26,granito);tronco(b,0,0,26,T-.2,T-.2,T-1,T-1,1.1,granitoC);b.box(0,27.3,0,T-1.6,.5,T-1.6,granitoO,'paint');
        for(const g of [0,pi/2,pi,-pi/2])b.at(0,0,0,g,()=>{b.at(0,0,T/2+.18,0,()=>{for(let y=.8;y<26;y+=.8)b.box(0,y,-.02*y,T+.3-y*.045,.03,.06,granitoO,'paint');for(const k of [-1,1])b.box(k*3.1,12,-.2,.16,23,.3,granitoO,'paint');b.wall(0,14.5,-.1,.75,8.5,0x22282b,'window');for(const k of [-1,1])b.box(k*.55,14.5,-.12,.3,9.2,.34,granitoC,'paint');b.at(0,22.6,-.14,0,()=>reloj(b,0,0,.1,2.3,minuto,'#dfe3e4'))})})});
      // Enlace.
      const e0=-w/2+T,e1=vx-V/2,E=e1-e0;b.at((e0+e1)/2,0,0,0,()=>{planta(b,E,2,{alto:11,o:1.3,base:5,h:3.6,col:granito,cerco:granitoC,carp:0x37413f});hiladas(b,E,0,11);b.box(0,11.2,.1,E,.5,1,granitoC,'paint')});
      // Pilastras como tubos de órgano.
      const n=13,B=V/n;for(let i=0;i<n;i++){const k=Math.abs(i-6),x=vx-V/2+(i+.5)*B,h=17.2-k*1.15;b.box(x,h/2,.2+(6-k)*.07,B*.66,h,1.7,granito,'paint');b.box(x,h+.2,.2+(6-k)*.07,B*.74,.5,1.9,granitoC,'paint');b.box(x,h*.5+2,1.1+(6-k)*.07,B*.3,h-5,.2,granitoC,'paint');for(let y=.7;y<h;y+=.7)b.box(x,y,1.06+(6-k)*.07,B*.66,.03,.02,granitoO,'paint');
        if(i<n-1){const q=x+B/2,hh=17.2-Math.max(k,Math.abs(i-5))*1.15;b.box(q,hh/2,-.3,B*.36,hh,.8,granitoO,'paint');b.wall(q,7+(hh-9)/2,.12,.62,hh-8.4,0xdfe6e0,'window')}}
      // Pórtico bajo.
      b.box(vx,4.6,3.2,V+2,1.4,6.6,granitoC,'paint');b.box(vx,5.5,3.2,V+2.6,.4,7.1,granito,'paint');for(let i=0;i<=8;i++)b.box(vx-V/2-.4+i*(V+.8)/8,2,5.9,1.5,4,1.2,granito,'paint');b.wall(vx,2,.9,V,4,0x8fa5a8,'glass');
      const f0=vx+V/2,F=w/2-f0;b.at(f0+F/2,0,0,0,()=>{planta(b,F,2,{alto:10.2,o:1.4,base:5.4,h:2.6,col:granito,cerco:granitoC,carp:0x37413f});hiladas(b,F,0,10.2);b.box(0,10.4,.1,F,.5,1,granitoC,'paint')});
    });
    for(const s of [-1,1])lado(b,r,s,()=>{planta(b,d,6,{alto:10.2,o:2,base:1,h:7.4,col:granito,carp:0x3f5b54});hiladas(b,d,0,10.2);b.box(0,10.4,.1,d,.5,1,granitoC,'paint')});
    testero(b,r,1,()=>{const n=7;b.box(0,11.4,-.3,w,5.2,.8,granito,'paint');planta(b,w,11,{alto:5,o:3,h:3.9,col:granito,vidrio:'glass',tono:0xa9bfc0});b.box(0,7,-.3,w,4,.8,granito,'paint');for(let i=-3;i<=3;i++)b.wall(i*3.4,9.6-Math.abs(i)*.5,.16,1.1,6.4-Math.abs(i)*1,0xe9efe8,'window');hiladas(b,w,5,14)});
    b.box(0,10.4,0,w-.6,.3,d-.6,0x9c968a,'paint');techo(b,w,d,9.9,0xd9cdb8);
  });
}
function corunaPlaza(base,b,layout,r){
  const {w,d}=r,P=14,px=15.7,H=10.2;
  sitio(b,r,()=>{
    lado(b,r,1,()=>{
      for(const [a,c] of [[-d/2,px-P/2],[px+P/2,d/2]]){const W=c-a,n=Math.max(2,Math.round(W/3.6));b.at((a+c)/2,0,0,0,()=>{planta(b,W,n,{alto:H,o:2.1,base:.3,h:8.2,col:granito,carp:0x39423f,g:.8});for(let i=0;i<n;i++){const x=-W/2+(i+.5)*W/n;for(const y of [3.1,6.1])b.box(x,y,-.3,2.1,.9,.3,granitoC,'paint');b.box(x-W/n/2,H/2,.1,.9,H,.24,granitoC,'paint')}b.box(0,H+.2,.15,W,.6,1.2,granitoC,'paint');hiladas(b,W,H-1.3,H)})}
      b.at(px,0,1.4,0,()=>{planta(b,P,3,{y:4.3,alto:8.3,o:2.5,base:.1,h:6.6,col:granito,carp:0x1f6b56,tono:0x4d6b62,g:1.2});b.wall(0,2,-.5,P-3,4,0xa9bfc0,'glass');for(const k of [-1,1]){b.box(k*(P/2-.7),6.4,-.4,1.4,12.8,2.2,granito,'paint')}for(let i=0;i<3;i++){const x=(i-1)*P/3;for(let y=5;y<11;y+=.55)b.box(x,y,-.5,2.5,.05,.1,0x1f6b56,'metal');for(let k=-3;k<=3;k++)b.box(x+k*.4,7.7,-.5,.05,6.6,.1,0x1f6b56,'metal')}
        hiladas(b,P,10.8,12.6);b.box(0,12.9,0,P+.5,.6,2.6,granitoC,'paint');for(let i=0;i<22;i++)b.box(-P/2+.4+i*(P-.8)/21,12.45,.1,.3,.3,.3,granitoC,'paint');marquesina(b,P-1,4.1,3,0xd4d8d8);b.sign(-1.4,11.8,.06,6.4,.95,'A CORUÑA',0,{bg:'#b39d7e',fg:'#ffffff',fontSize:.9,weight:780});b.sign(3.8,11.75,.06,2.6,.7,'admin',0,{bg:'#b39d7e',fg:'#17795a',fontSize:.86,weight:700})});
    });
    lado(b,r,-1,()=>planta(b,d,16,{alto:H,o:3.2,h:7.6,col:granito,vidrio:'glass',tono:0xa9bfc0}));for(const s of [-1,1])testero(b,r,s,()=>planta(b,w,3,{alto:H,o:2,base:1,h:7,col:granito}));
    b.box(0,H+.2,0,w-.4,.3,d-.4,0x9c968a,'paint');techo(b,w,d,H-.3,0xe3d9c6);
  });
}
// Bóveda de arcos de acero con fajas de vidrio.
function corunaNave(base,b,layout,r){
  const {w,d}=r,y0=8,f=6.2,te=0x4f5f5b,P=x=>y0+f*Math.sqrt(Math.max(0,1-(x/(w/2))**2)),n=14;
  sitio(b,r,()=>{
    const X=[...Array(n+1)].map((_,i)=>-Math.cos(i/n*pi)*w/2);
    for(let k=0;k<8;k++){const z=-d/2+k*d/8,zz=z+d/8;for(let i=0;i<n;i++){const a=X[i],c=X[i+1],cr=[3,4,5,8,9,10].includes(i);b.panel([[a,P(a),zz-.3],[c,P(c),zz-.3],[c,P(c),z+.3],[a,P(a),z+.3]],cr?0xe3ece8:0x6f7f79,cr?'glass':'corrugated');if(cr)b.panel([[c,P(c)-.02,zz-.3],[a,P(a)-.02,zz-.3],[a,P(a)-.02,z+.3],[c,P(c)-.02,z+.3]],0xe3ece8,'glass');else b.panel([[c,P(c)-.1,zz-.3],[a,P(a)-.1,zz-.3],[a,P(a)-.1,z+.3],[c,P(c)-.1,z+.3]],0xc9d0c8,'paint')}}
    for(let k=0;k<=8;k++){const z=-d/2+k*d/8;for(let i=0;i<n;i++)b.beam([X[i],P(X[i])-.5,z],[X[i+1],P(X[i+1])-.5,z],.5,.9,te);for(const s of [-1,1])b.box(s*(w/2-.3),y0/2,z,.7,y0,.8,te,'metal')}
    for(const x of [X[3],X[6],X[8],X[11]])b.beam([x,P(x)-.3,-d/2],[x,P(x)-.3,d/2],.18,.3,te);span(-d/2+6,d/2-6,9,z=>{for(const s of [-1,1])b.box(s*w*.24,10.6,z,1.4,.14,.5,0xfff0d4,'light')});
  });
}

// ---------- Córdoba: pantallas de lamas de acero entre portadas de hormigón y cabecera de ladrillo.
function cordoba(base,b,layout,r,minuto){
  const {w,d}=r,H=14.2,la=0xa8aeb0,ho=0xd8d4c8,lad=0xc98d5e,K=17;
  sitio(b,r,()=>{
    for(const s of [1,-1])lado(b,r,s,()=>{
      const L=d-K,x0=-d/2+K+L/2;
      // Planta baja de vidrio, retranqueada bajo la visera.
      b.wall(x0,2.1,-1.8,L,4.2,0x8fa5a8,'glass');for(let i=0;i<=32;i++)b.box(x0-L/2+i*L/32,2.1,-1.75,.1,4.2,.14,0x24292b,'metal');b.box(x0,4.3,.4,L,.3,5,0x3b4043,'metal');b.box(x0,4.12,1.2,L,.05,3,0x6c7174,'metal');
      // Lamas.
      b.box(x0,9.2,-.5,L,9.6,.3,0x596063,'metal');for(let y=4.8;y<13.9;y+=.38)b.box(x0,y,-.12,L,.24,.3,la,'metal',0,.5);for(let i=0;i<=28;i++)b.box(x0-L/2+i*L/28,9.3,.08,.09,9.4,.1,0xc4c8c9,'metal');
      for(const k of [.16,.36,.56,.76,.95]){const x=x0-L/2+L*k;b.box(x,9.3,-.35,3.4,9.2,.2,0x2a2f31,'window');for(const q of [-1,1])b.box(x+q*1.9,9.4,.35,.55,9.8,1.7,ho,'paint');b.box(x,14.1,.35,4.3,.5,1.7,ho,'paint')}
      b.box(x0,H,-.3,L,.35,1.4,0x4b5154,'metal');
      // Cabecera de ladrillo.
      const kx=-d/2+K/2;b.wall(kx,H/2,.35,K,H,0xffffff,'brick');b.box(kx,H/2,-.05,K,H,.7,lad,'paint');b.box(kx,H+.1,0,K+.2,.3,1.2,0x8a5d3c,'paint');for(const y of [10.3,11.9]){b.wall(kx-4.6,y,.38,3.4,1,0x2a3236,'window');b.box(kx-4.6,y+.56,.44,3.7,.12,.2,ho,'paint')}
      b.sign(kx+3.2,11.2,.4,5.6,1.5,'admin',0,{bg:'#c98d5e',fg:'#14573f',fontSize:.92,weight:760});b.wall(kx+2,1.6,.39,5,3.2,0x2a3236,'window');
      b.sign(x0-L/2+L*.27,5.6,.5,9.5,1.5,'CÓRDOBA',0,{bg:'#8c9294',fg:'#ffffff',fontSize:.92,weight:800});if(s>0)relojDePared(b,x0-L/2+L*.66,9.6,.3,2,minuto,0x24292b);
    });
    for(const s of [-1,1])testero(b,r,s,()=>{b.wall(0,H/2,-.4,w,H,0xffffff,'brick');b.box(0,H/2,-.8,w,H,.7,lad,'paint');for(let i=0;i<12;i++){const x=-w/2+4+i*(w-8)/11;b.box(x,H/2-.6,1.1,.6,H-1.2,3,lad,'paint');b.wall(x+(w-8)/22,3.4,-.36,2.6,5.4,0x2f3b40,'window')}b.box(0,H-.5,1.2,w,1,3.4,lad,'paint')});
    b.box(0,H+.1,0,w-.8,.3,d-.8,0xb4b6b2,'corrugated');
    // Techo interior con grandes lucernarios.
    b.box(0,10.6,0,w-3,.2,d-3,0xdfe0da,'metal');for(let i=0;i<5;i++)for(let j=0;j<6;j++)b.box(-w/2+(i+.5)*w/5,10.45,-d/2+(j+.5)*d/6,1.2,.1,9,0xfff6e2,'light');
    for(const x of [-w*.3,-w*.1,w*.1,w*.3])for(let j=0;j<5;j++)base.column(x,5.3,-d/2+(j+.5)*d/5,.45,10.6,0xd8d4c8);
  });
}

// ---------- Cádiz: gran retícula oscura de vidrio azul y volumen blanco de paneles.
function cadiz(base,b,layout,r){
  const {w,d}=r,H=12.4,bl=0xe3e6e6,os=0x35373a,K=17;
  const reticula=(W,x,h)=>{b.wall(x,h/2,-.5,W,h,0x5e9cc6,'glass');const n=Math.round(W/4.4);for(let i=0;i<=n;i++)b.box(x-W/2+i*W/n,h/2,-.2,.34,h,.6,os,'metal');for(const y of [3.3,5.6,7.9,10.2])b.box(x,y,-.3,W,.16,.36,os,'metal');b.box(x,3.3,1.3,W,.34,3.6,os,'metal')};
  sitio(b,r,()=>{
    testero(b,r,-1,()=>{
      const L=w-K,x=K/2;reticula(L,x,H-.6);b.box(x,H-.1,1.6,L+.6,.9,5.2,os,'metal');b.box(x,H-.6,1.6,L,.06,4.6,0x55585b,'metal');b.sign(x-4,6.75,.16,7.4,1.5,'CÁDIZ',0,{bg:'#3f6f8e',fg:'#ffffff',fontSize:.94,weight:800});b.sign(x+2.2,6.7,.16,3.6,1.1,'admin',0,{bg:'#3f6f8e',fg:'#2fd093',fontSize:.9,weight:700});
      const k=-w/2+K/2;b.box(k,6,.6,K,12,2.6,bl,'paint');for(let y=1.5;y<12;y+=1.5)b.box(k,y,1.91,K,.03,.02,0xb9bdbd,'paint');for(let i=1;i<8;i++)b.box(k-K/2+i*K/8,6,1.91,.03,12,.02,0xb9bdbd,'paint');b.box(k-.4,13.8,.2,K-.8,3.6,2.4,0xb7bbbc,'metal');for(let y=12.4;y<15.5;y+=.34)b.box(k-.4,y,1.45,K-.8,.12,.3,0x8e9395,'metal',0,.5);
      b.sign(k-2,9.2,1.94,6.6,1.6,'admin',0,{bg:'#e3e6e6',fg:'#17795a',fontSize:.92,weight:760});b.wall(k-5,3.6,1.93,2.6,2.6,0x2f3b40,'window');b.wall(k+3.5,1.7,1.93,5,3.4,0x2f3b40,'window');
    });
    for(const s of [-1,1])lado(b,r,s,()=>{reticula(d,0,H-.6);b.box(0,H-.1,.9,d,.9,3,os,'metal')});
    b.box(0,H+.5,0,w-.5,.3,d-.5,0x6c5e66,'corrugated');
    // Techo de lamas de madera, como el de los andenes.
    b.box(0,H-1,0,w-1.4,.16,d-1.4,0xb5713f,'paint');for(let i=0;i<34;i++)b.box(-w/2+1.4+i*(w-2.8)/33,H-1.12,0,.1,.08,d-1.6,0x8b4f2a,'paint');for(let i=0;i<5;i++)b.box(-w*.4+i*w*.2,H-1.2,0,.3,.08,d*.84,0xfff0d4,'light');
    for(const x of [-w*.26,w*.06,w*.34])for(const z of [-d*.25,d*.2])base.box(x,(H-1)/2,z,.6,H-1,.6,os,'metal');
  });
}

// ---------- Santander: enlucido crema, cinco vanos de piedra con reja oscura y cubierta de teja.
function santander(base,b,layout,r){
  const {w,d}=r,via=/métrico/.test(r.name),cr=via?0xeadfae:0xeadcbb,pie=0xb9ad97,H=10,C=via?28:30,px=via?-5:-19.8;
  const cuerpo=(W,x,n)=>b.at(x,0,0,0,()=>{planta(b,W,n,{alto:4.8,o:1.7,base:1.2,h:2.4,col:cr,cerco:0xd8c9a4,carp:0xf1efe6});planta(b,W,n,{y:4.8,alto:H-4.8,o:1.6,base:1.3,h:1.9,col:cr,cerco:0xd8c9a4,carp:0xf1efe6});b.box(0,.4,.05,W,.8,.16,pie,'paint')});
  sitio(b,r,()=>{
    testero(b,r,-1,()=>{
      const a=px-C/2+w/2,c=w/2-px-C/2;cuerpo(a,-w/2+a/2,Math.max(1,Math.round(a/5)));cuerpo(c,w/2-c/2,Math.max(1,Math.round(c/5)));
      b.at(px,0,.5,0,()=>{
        const n=5,B=C/n;for(let i=0;i<=n;i++)b.box(-C/2+i*B,H/2,.1,1.3,H,1.6,pie,'paint');b.box(0,H-.5,0,C+1.3,1.1,1.5,pie,'paint');b.box(0,4.6,0,C,1,1.2,pie,'paint');
        for(let i=0;i<n;i++){const x=-C/2+(i+.5)*B;b.wall(x,7.1,-.3,B-1.3,4.2,0x37424a,'window');for(let k=0;k<=5;k++)b.box(x-(B-1.3)/2+k*(B-1.3)/5,7.1,-.2,.08,4.2,.12,0x1f2325,'metal');for(const y of [5.8,7.1,8.4])b.box(x,y,-.2,B-1.3,.08,.12,0x1f2325,'metal');b.wall(x,2,-.5,B-1.3,4,0xa9bfc0,'glass');for(const k of [-1,0,1])b.box(x+k*(B-1.4)/2,2,-.45,.1,4,.12,0x6b7377,'metal')}
        marquesina(b,C+2,4.35,3.4,via?0xcfc8b6:0xc8bda4);b.sign(-2,4.95,3.2,8.6,1,'SANTANDER',0,{bg:via?'#b59a2e':'#8f8672',fg:'#ffffff',fontSize:.9,weight:800});b.sign(4.9,4.9,3.2,3.4,.8,'admin',0,{bg:via?'#b59a2e':'#8f8672',fg:'#0f5f45',fontSize:.9,weight:760});
      });
      b.box(0,H+.2,.3,w+.6,.36,1.4,0xd8c9a4,'paint');
      if(!via)b.sign(w/2-9,7.2,.2,5,1.2,'admin',0,{bg:'#eadcbb',fg:'#17795a',fontSize:.9,weight:760});
    });
    for(const s of [-1,1])lado(b,r,s,()=>{cuerpo(d,0,5);b.box(0,H+.2,.3,d,.36,1.4,0xd8c9a4,'paint')});
    testero(b,r,1,()=>{planta(b,w,Math.round(w/5),{alto:4.8,o:3.4,h:3.8,col:cr,vidrio:'glass',tono:0xa9bfc0});b.box(0,7.4,-.3,w,5.2,.5,cr,'paint')});
    // Cubierta a cuatro aguas con el caballete a lo largo.
    b.at(0,0,0,pi/2,()=>tejado(b,d+1.4,w+1.4,H+.4,3.2));techo(b,w,d,5.6,0xece4d2);for(let i=0;i<Math.round(w/9);i++)base.box(-w/2+(i+.5)*w/Math.round(w/9),2.8,d*.1,.8,5.6,.8,pie,'paint');
  });
}

// ---------- Jerez: torres de ladrillo con sombrero de teja, arquerías, balcones y frisos de azulejo.
function jerez(base,b,layout,r,minuto){
  const {w,d}=r,la=0xbd8266,al=0xd6c099,bl=0xf3ede0,tj=0xb45c48,az=0x3d5fa5,am=0xd9b34a,H1=6.3,H2=4.3,H=H1+H2;
  const azulejo=(W,y,h,x=0,z=.06)=>{b.box(x,y,z-.02,W,h,.06,0x35508f,'paint');const n=Math.round(W/.55);for(let i=0;i<n;i++){const q=x-W/2+(i+.5)*W/n;b.ball(q,y+(i%2?.12:-.12)*h,z+.01,W/n*.8,h*.5,.05,[0xe9e2c8,am,0x6fa0c8,0xc77b3a][i%4],'paint');b.box(q,y,z+.015,.04,h*.9,.03,0xe9e2c8,'paint')}for(const s of [-1,1])b.box(x,y+s*(h/2+.08),z+.03,W,.16,.16,la,'paint')};
  const torre=(x,A,h,t)=>b.at(x,0,.9,0,()=>{
    const y0=t?H1+.4:0;b.box(0,(h+y0)/2,-1.5,A,h-y0,3,bl,'paint');for(const k of [-1,1]){b.box(k*(A/2-.35),(h+y0)/2,.06,.7,h-y0,.3,la,'paint');for(let y=y0+.5;y<h;y+=.5)b.box(k*(A/2-.35),y,.22,.7,.05,.02,0x8f4a29,'paint')}
    for(const y of [H1,H+.1,h-.3]){b.box(0,y,-1.45,A+.5,.35,3.5,la,'paint');b.box(0,y+.26,-1.45,A+.8,.16,3.8,al,'paint')}
    if(t){b.box(0,H1+(h-H1)/2,.1,A-1.2,h-H1-.6,.16,la,'paint');for(let i=0;i<7;i++){const a=(i/6-.5)*pi;b.box(Math.sin(a)*1.1,H1+2.6+Math.cos(a)*1.1,.24,.5,.34,.2,al,'paint',0,0,-a)}b.wall(0,H1+1.9,.22,1.5,2.6,0x24406f,'window');reloj(b,0,h-2.5,.26,2.3,minuto)}
    else{b.wall(0,H1+1.7,.1,1.3,2.5,0x24406f,'window');b.box(0,H1+.4,.55,2.3,.16,1,0x3a2b25,'metal');for(let i=0;i<=8;i++)b.box(-1.1+i*.275,H1+.9,1,.04,1,.04,0x2b2220,'metal');b.box(0,H1+1.4,1,2.3,.06,.06,0x2b2220,'metal');b.panel([[-1.1,H1+3.3,1],[1.1,H1+3.3,1],[1,H1+3.9,.1],[-1,H1+3.9,.1]],tj,'clay');b.wall(0,2.6,.1,1.5,2.6,0x22262c,'window');for(let i=0;i<5;i++)b.box(-.6+i*.3,2.6,.24,.05,2.8,.05,0x2b2220,'metal');b.box(0,4.15,.25,2,.25,.4,la,'paint')}
    tronco(b,0,-1.5,h,A+1.5,4.6,1,.6,1.9,tj,'clay');b.column(0,h+2.3,-1.5,.07,1,0x5a4a3a);b.ball(0,h+2.5,-1.5,.34,.5,.34,0x3f7a5a,'paint','ball');
  });
  sitio(b,r,()=>{
    lado(b,r,-1,()=>{
      const C=25,A=(d-C)/2;
      for(const k of [-1,1])b.at(k*(C/2+A/2),0,0,0,()=>{
        // Arquería abierta delante del muro blanco.
        planta(b,A,7,{alto:H1,o:1.7,h:3.6,col:bl,arco:true,cerco:la,carp:0x2c4d86,vidrio:'glass',tono:0xa9bfc0});b.at(0,0,2.7,0,()=>{const n=8,B=A/n,o=B-.9;planta(b,A,n,{y:3,alto:H1-3,o,h:o/2+.02,col:la,arco:true,cerco:al,vidrio:null,g:.7});for(let i=0;i<=n;i++)columna(b,-A/2+i*B+(i?i===n?-.3:0:.3),-.35,0,3.05,.3,al);azulejo(A,H1-.35,.5)});b.box(0,H1+.05,1.3,A,.3,3.2,al,'paint');
        b.at(0,0,2.4,0,()=>{planta(b,A,9,{y:H1+.2,alto:H2-.4,o:1.5,base:1,h:2,col:bl,arco:true,cerco:la,carp:0x2c4d86,tono:0x24406f});azulejo(A,H1+.75,.45);b.box(0,H,.05,A,.34,.8,la,'paint');balaustrada(b,A,H+.1,bl,0,0,3.6)});
      });
      b.at(0,0,2.4,0,()=>{planta(b,C,5,{alto:H1,o:2.9,h:5,col:al,arco:true,cerco:la,vidrio:'glass',tono:0xa9bfc0,carp:0x2c4d86,luz:true});azulejo(C,H1+.1,.6);planta(b,C,7,{y:H1+.5,alto:H2-.7,o:1.5,base:.8,h:2,col:bl,arco:true,cerco:la,carp:0x2c4d86,tono:0x24406f});b.box(0,H,.05,C,.34,.8,la,'paint');balaustrada(b,C,H+.1,bl,0,0,3.6)});
      b.at(0,0,2.4,0,()=>{torre(0,5.6,17,true);for(const k of [-1,1]){torre(k*(C/2+1.5),5.4,14,false);torre(k*(d/2-2.9),5.4,13.4,false)}});
      for(let i=0;i<5;i++)b.box(0,.1+i*.02,5.6-i*.4,d*.9,.14,.5,0xd8cdb8,'paint');
    });
    lado(b,r,1,()=>{planta(b,d,17,{alto:H1,o:1.9,h:4.1,col:bl,arco:true,cerco:al,carp:0x2c5fb0,vidrio:'glass',tono:0xa9bfc0});azulejo(d,H1-.9,1.5);b.box(0,H1+.1,.1,d,.4,.5,la,'paint');planta(b,d,17,{y:H1+.3,alto:H2-.3,o:1.2,base:1.4,h:1.8,col:bl,arco:true,cerco:la,carp:0x2c4d86,tono:0x24406f});b.box(0,H,.05,d,.34,.8,la,'paint')});
    for(const s of [-1,1])testero(b,r,s,()=>{planta(b,w,3,{alto:H1,o:1.9,base:.2,h:3.9,col:bl,cerco:la,arco:true,carp:0x2c4d86});azulejo(w,H1-.3,.5);planta(b,w,3,{y:H1,alto:H2,o:1.3,base:1.2,h:1.9,col:bl,arco:true,cerco:la,carp:0x2c4d86,tono:0x24406f});b.box(0,H,.05,w,.34,.8,la,'paint');balaustrada(b,w,H+.1,bl)});
    b.box(-1.2,H+.05,0,w+1.8,.25,d-.6,0xb98963,'clay');techo(b,w,d,H1-.1);
  });
}

// ---------- Vigo Urzáiz: la piel metálica plegada con las letras gigantes sobre cercha blanca.
function vigo(base,b,layout,r){
  const {w,d,h}=r,W=w-6,me=0xa7adb0,bl=0xf3f5f4;
  sitio(b,r,()=>testero(b,r,-1,()=>{
    const n=12,Y=x=>-1+2.2*Math.cos(x/W*5),S=x=>5+3.2*Math.sin(x/W*4+1);
    for(let i=0;i<n;i++){const a=-W/2+i*W/n,c=a+W/n,m=(a+c)/2;b.panel([[a,Y(a)-3,S(a)-3],[c,Y(c)-3,S(c)-3],[c,h*.6,S(c)+1],[a,h*.6,S(a)+1]],me,'metal');b.panel([[a,h*.6,S(a)+1],[c,h*.6,S(c)+1],[c,h+1,S(c)-3.4],[a,h+1,S(a)-3.4]],0xbfc4c6,'metal');b.panel([[c,Y(c)-3,S(c)-3],[a,Y(a)-3,S(a)-3],[a,Y(a)-2.2,-1],[c,Y(c)-2.2,-1]],0x6d7376,'metal');for(let k=1;k<5;k++){const q=a+k*W/n/5;b.beam([q,Y(q)-3,S(q)-2.94],[q,h*.6,S(q)+1.06],.05,.05,0x858b8e)}}
    // Cercha y letras.
    const y=h+1.2,z=2.4;for(const [yy,zz] of [[y,z],[y+4.4,z],[y,z-2],[y+4.4,z-2]])b.tube([-W/2,yy,zz],[W/2,yy,zz],.1,bl);span(-W/2,W/2,3,(x,i)=>{for(const q of [0,-2])b.tube([x,y,z+q],[x,y+4.4,z+q],.07,bl);if(x<W/2-.1)b.tube([x,i%2?y:y+4.4,z-1],[x+3,i%2?y+4.4:y,z-1],.07,bl);b.tube([x,y+4.4,z],[x,y+4.4,z-2],.06,bl)});
    // Letras corpóreas, trazo a trazo.
    const L={V:[[0,1,.5,0],[.5,0,1,1]],I:[[.5,0,.5,1]],'Í':[[.5,0,.5,1],[.45,1.12,.75,1.3]],A:[[0,0,.5,1],[.5,1,1,0],[.2,.36,.8,.36]],L:[[.1,0,.1,1],[.1,.05,.95,.05]],O:[...Array(14)].map((_,k)=>{const a=k/14*2*pi,c=(k+1)/14*2*pi;return [.5+.5*Math.sin(a),.5+.48*Math.cos(a),.5+.5*Math.sin(c),.5+.48*Math.cos(c)]})};L.G=[...L.O.slice(3),[.55,.45,1,.45],[.98,.45,.98,.15]];L.G.splice(0,L.G.length,...[...Array(11)].map((_,k)=>{const a=(.9+k*.44),c=a+.46;return [.5+.5*Math.sin(a),.5+.48*Math.cos(a),.5+.5*Math.sin(c),.5+.48*Math.cos(c)]}),[.55,.45,1,.45],[.98,.45,.98,.16]);
    const T=[...'VIALÍO VIGO'],p=W/(T.length+.6),A=p*.56,H=5.6;T.forEach((t,i)=>{for(const [a,c,e,f] of L[t]||[])b.beam([-W/2+(i+.55)*p+a*A,y+.1+c*H,z+.6],[-W/2+(i+.55)*p+e*A,y+.1+f*H,z+.6],1,.7,0xffffff,'paint')});
  }));
  return false;
}

export const NORTE={
  '11511':{'Estación del Norte':donostia},
  '15211':{'Vestíbulo':oviedo},
  '15100':{'Antigua estación del Norte':leon},
  '31400':{'Edificio histórico':santiago},
  '31412':{'Estación de San Cristovo':corunaFrente,'Galería de la plaza':corunaPlaza,'Antigua nave':corunaNave},
  '50500':{'Vestíbulo de Córdoba':cordoba},
  '51405':{'Vestíbulo':cadiz},
  '14223':{'Edificio de ancho ibérico':santander,'Vestíbulo de ancho métrico':santander},
  '51300':{'Vestíbulo':jerez},
  '08223':{'Vialío locales y restauración':vigo}
};
