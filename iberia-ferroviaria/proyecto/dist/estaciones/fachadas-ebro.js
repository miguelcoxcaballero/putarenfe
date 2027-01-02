// Edificios según fotografías: Vitoria-Gasteiz, Pamplona, Soria, Teruel y Bilbao La Concordia.
import {span} from './geometry.js';
import {planta,faja,cornisa,tronco,reloj,relojDePared,techo,lado,testero,sitio,pi,admin,letras,cortina,juntas,arcada,abanico,cuerpo,calle,dosaguas,ventanaArco} from './fachadas-piezas.js';

// ---------- Vitoria-Gasteiz: neorregionalista, blanca, con zócalo de piedra, gran triforio con vidrieras y azulejo azul.
function vitoria(base,b,layout,r,minuto){
  const {w,d}=r,bl=0xf1ecdd,pd=0xb4b1a8,az=0x27365f,ma=0x5b3b2c,H1=5,x0=3.4,te=0xcfa98a;
  const C=17,F=10.5,P=9.5; // cuerpo central, flancos y pabellones extremos
  const bajo=(L,n,x=0)=>{planta(b,L,n,{x0:x,alto:H1,o:2.5,base:.05,h:3.9,col:bl,arco:true,cerco:pd,carp:0xe9e6dc,vidrio:'glass',tono:0x7f9293});const B=L/n;for(let i=0;i<=n;i++){const W=i&&i<n?B-2.55:(B-2.55)/2,q=x-L/2+i*B,c=i===0?q+W/2:i===n?q-W/2:q;b.box(c,1.35,.06,W,2.7,.2,pd,'paint');juntas(b,W,2.7,1.1,.55,0x918e86,{x:c,z:.17})}for(let i=0;i<n;i++)for(const k of [-.42,.42])b.box(x-L/2+(i+.5)*B+k,1.9,-.24,.08,3.6,.08,0xe9e6dc,'metal')};
  const alero=(W,D,x,y,h)=>{b.box(x,y+.14,0,W+2.6,.26,D+2.6,ma,'paint');b.box(x,y-.06,0,W+2.3,.1,D+2.3,0x7a5340,'paint');for(const s of [-1,1])span(x-W/2-1,x+W/2+1,.75,q=>b.box(q,y-.2,s*(D/2+.65),.16,.24,1.2,ma,'paint'));tronco(b,x,0,y+.27,W+2.6,D+2.6,Math.max(.6,W-D*.55),.5,h,te,'clay')};
  const alto=(x,W,D,H,fn)=>cuerpo(b,x,0,W,D,(L,q)=>{b.box(0,(H1+H)/2,-.3,L,H-H1,.6,bl,'paint');fn(L,q)});
  const triple=(x,y,n,a,h,o={})=>{const p=a+.34;for(let i=0;i<n;i++)ventanaArco(b,x+(i-(n-1)/2)*p,y,a,h,{vid:o.vid||0x3c4a4e,marco:bl,z:.06,ancho:.17})};
  calle(b,r,1,()=>{
    for(const s of [1,-1])b.at(0,0,s*w/2,s>0?0:pi,()=>bajo(d,14));for(const s of [-1,1])b.at(s*d/2,0,0,s*pi/2,()=>bajo(w,3));
    // Alas de dos plantas.
    const H2=8.3;cuerpo(b,0,0,d-.02,w-.1,(L,q)=>{b.box(0,(H1+H2)/2,-.3,L,H2-H1,.6,bl,'paint');faja(b,L,H1,.3,.2,pd);const n=q==='f'||q==='t'?22:4;for(let i=0;i<n;i++){const x=-L/2+(i+.5)*L/n;b.box(x,6.75,.02,1.75,1.75,.1,ma,'paint');b.wall(x,6.75,.085,1.45,1.45,0x3c4a4e,'window');b.box(x,6.75,.1,.06,1.45,.04,0xe9e6dc,'metal')}});
    for(const [p,q] of [[-d/2+P,x0-C/2-F],[x0+C/2+F,d/2-P]])alero(q-p-2.6,w-.1,(p+q)/2,H2,1.9);
    // Pabellones y flancos de tres plantas con loggia de tres arcos.
    const tres=(x,W,H)=>{alto(x,W,w+.5,H,(L,q)=>{const n=q==='f'||q==='t'?1:1;for(let i=0;i<n;i++){b.wall(0,H1+1.9,.03,1.25,2.3,0x3c4a4e,'window');b.box(0,H1+3.15,.05,1.8,.25,.2,pd,'paint');for(const k of [-1,1])b.box(k*.75,H1+1.9,.05,.24,2.3,.14,pd,'paint');b.box(0,H1+.62,.5,2.6,.12,1,pd,'paint');for(let g=-1.2;g<=1.21;g+=.2)b.box(g,H1+1.1,.95,.04,.9,.04,0x33383a,'metal');b.box(0,H1+1.55,.95,2.5,.06,.06,0x33383a,'metal');b.box(0,H-1.55,.02,4.6,2.1,.06,az,'paint');triple(0,H-2.5,3,1,1.7);b.box(0,H-2.62,.1,4.7,.16,.26,pd,'paint')}faja(b,L,H1,.3,.22,pd)});alero(W,w+.5,x,H,2.1)};
    tres(-d/2+P/2,P,11.2);tres(d/2-P/2,P,11.2);tres(x0-C/2-F/2,F,12.4);tres(x0+C/2+F/2,F,12.4);
    // Cuerpo central.
    const H=18.4;alto(x0,C,w+1.4,H,(L,q)=>{if(q==='d'||q==='i'){for(const k of [-4,0,4])b.wall(k,15.2,.03,1.2,1.7,0x3c4a4e,'window');return}
      b.box(0,12.9,.03,11.4,2.1,.08,az,'paint');for(let g=0;g<15;g++)b.box(-5.3+g*.76,13.1,.08,.1,1.5,.04,0x3d5288,'paint');
      for(let i=-1;i<2;i++){const x=i*3.3,y=6.5,hh=6.1,a=2.1;ventanaArco(b,x,y,a,hh,{vid:0x36454d,marco:bl,z:.1,ancho:.62,carp:0x20282c});b.box(x,y+2.3,.17,.9,1.7,.03,[0x8d5a3c,0x2f6a86,0x7c6a35][i+1],'window');b.box(x,y+2.3,.155,1.1,1.9,.03,0xc9b45a,'paint');b.box(x,y+4.4,.16,.5,.5,.03,0x9a4a3a,'paint',0,0,pi/4)}
      if(q==='f')reloj(b,0,11.1,.26,1.3,minuto);b.box(0,6.35,.25,10.6,.28,.6,pd,'paint');triple(0,14.9,5,1.25,2);b.box(0,14.75,.15,8.6,.2,.4,pd,'paint');for(let i=-3;i<=3;i++)b.box(i*1.5,15.9,.08,.3,.5,.05,az,'paint');
      if(q==='f'){letras(b,-1.3,H1+.72,.1,6.6,.66,'VITORIA-GASTEIZ',null,'#3c4244');admin(b,3.6,H1+.7,.1,.6)}faja(b,L,H1,.3,.24,pd)});alero(C,w+1.4,x0,H,2.9);
  });
  sitio(b,r,()=>techo(b,w,d,H1-.2));
}

// ---------- Pamplona: dos plantas en crema con cadenas salmón y pórtico hundido de pilares oscuros.
function pamplona(base,b,layout,r,minuto){
  const {w,d}=r,cr=0xeed7b4,sa=0xcb8a5c,gp=0x5f5a55,ve=0x2f5a48,H1=4.9,H=9.1,px=-11.7,PW=14.4;
  const hueco=(x,y,a,h)=>{b.box(x,y,.03,a+.5,h+.5,.08,0xf6ead2,'paint');b.wall(x,y,.08,a,h,0x3c4b50,'window');b.box(x,y,.1,.07,h,.05,ve,'metal');b.box(x,y+h*.2,.1,a,.07,.05,ve,'metal')};
  const cadena=(x,y0,y1)=>{b.box(x,(y0+y1)/2,.03,.9,y1-y0,.1,sa,'paint');for(let y=y0+.45;y<y1;y+=.5)b.box(x,y,.09,.92,.04,.02,0xc07f54,'paint')};
  calle(b,r,-1,()=>{
    for(const s of [1,-1])b.at(0,0,s*w/2,s>0?0:pi,()=>{
      if(s>0){const A=d/2+px-PW/2,D=d/2-px-PW/2;for(const [W,x] of [[A,-d/2+A/2],[D,d/2-D/2]]){const n=Math.round(W/4.2);planta(b,W,n,{x0:x,alto:H1,o:1.7,base:.9,h:2.5,col:cr,cerco:0xf6ead2,carp:ve,vidrio:'glass',tono:0x7f9293});for(let i=0;i<=n;i+=3)if(i)cadena(x-W/2+i*W/n,0,H1);b.box(x,.42,.05,W,.84,.14,0xa9a399,'paint')}
        // Pórtico
        b.at(px,0,0,0,()=>{for(let i=0;i<4;i++){const x=-PW/2+1.3+i*(PW-2.6)/3;b.box(x,2.05,-.35,1.05,4.1,1,gp,'paint');b.box(x,4.25,-.35,1.5,.3,1.3,gp,'paint');b.box(x,.3,-.35,1.3,.6,1.2,gp,'paint')}b.box(0,4.67,-.3,PW,.5,1.1,sa,'paint');for(const k of [-1,1])b.box(k*(PW/2-.28),H1/2,-1,.56,H1,2,sa,'paint');
          b.box(0,4.45,-1.7,PW,.1,3.2,0xf0e3c8,'paint');for(let i=0;i<3;i++){const x=-PW/2+1.3+(i+.5)*(PW-2.6)/3;cortina(b,3.1,4.2,{x,z:-3,m:1.55,t:2.7,tono:0x7f9293,col:ve});b.beam([x,4.4,-1.2],[x,3.6,-1.2],.05,.05,0x3c3f3e);if(i!==1)b.ball(x,3.4,-1.2,.55,.55,.55,0xe9c878,'light')}for(let i=0;i<4;i++)b.box(-PW/2+1.3+i*(PW-2.6)/3,2.15,-3,.85,4.3,.4,sa,'paint');
          b.at(0,0,-.95,0,()=>reloj(b,0,3.5,0,.95,minuto));letras(b,-1,4.72,.28,7.6,.72,'PAMPLONA-IRUÑA',null,'#43474a');admin(b,4.6,4.7,.28,.66,null,'#1b6b4c')})}
      else{planta(b,d,17,{alto:H1,o:1.8,base:.05,h:3.5,col:0xefebe2,cerco:ve,carp:ve,vidrio:'glass',tono:0x7f9293});const B=d/17;for(let i=0;i<=17;i++){const W=i&&i<17?B-2.3:(B-2.3)/2,x=-d/2+i*B,c=i===0?x+W/2:i===17?x-W/2:x;b.box(c,.75,.05,W,1.5,.12,0x45484a,'paint')}letras(b,6,4.15,.06,5.4,.7,'PAMPLONA',null,'#45484a');reloj(b,-2,3.9,.5,.8,minuto)}
      b.box(0,(H1+H)/2,-.3,d,H-H1,.6,cr,'paint');const n=18;for(let i=0;i<n;i++)hueco(-d/2+(i+.5)*d/n,H1+1.95,1.35,1.75);for(let i=0;i<=n;i+=3)cadena(Math.max(-d/2+.5,Math.min(d/2-.5,-d/2+i*d/n)),H1,H);b.box(0,H1+.05,.08,d,.34,.3,sa,'paint');cornisa(b,d,H-.1,sa,.5)});
    for(const s of [-1,1])b.at(s*d/2,0,0,s*pi/2,()=>{b.box(0,H/2,-.3,w,H,.6,cr,'paint');for(const x of [-3.4,0,3.4])for(const y of [2.3,H1+1.95])hueco(x,y,1.35,1.75);for(const k of [-1,1])cadena(k*(w/2-.5),0,H);b.box(0,H1+.05,.08,w,.34,.3,sa,'paint');cornisa(b,w,H-.1,sa,.5)});
    tronco(b,0,0,H+.38,d+1.3,w+1.3,d-9,.5,2.3,0xd2a486,'clay');
  });
  sitio(b,r,()=>techo(b,w-.1,d,H1-.35));
}

// ---------- Soria: amarilla, con carpintería granate y gran marquesina de ménsulas de celosía.
function soria(base,b,layout,r,minuto){
  const {w,d}=r,am=0xe3c27a,gr=0x7c4030,cl=0xd6a277,H1=4.9,H=8.6;
  const mensulas=(W,y,v,n)=>{b.box(0,y+.05,v/2,W,.14,v,0x6f5a3e,'paint');b.box(0,y+.16,v/2,W+.2,.1,v+.2,0x5b5f5e,'metal');b.box(0,y-.02,v,W,.3,.1,gr,'metal');for(let i=0;i<n;i++){const x=-W/2+.8+i*(W-1.6)/(n-1);b.beam([x,y-.1,.1],[x,y-.1,v-.2],.1,.16,gr);b.beam([x,y-2.1,.1],[x,y-.1,.1],.1,.14,gr);let p=[x,y-2,.12];for(let k=1;k<=5;k++){const a=k/5*pi/2,q=[x,y-2+1.85*Math.sin(a),.12+(v*.7)*(1-Math.cos(a))];b.beam(p,q,.09,.12,gr);p=q}for(const t of [.3,.55,.8])b.beam([x,y-.1,v*t*.75],[x,y-2+1.85*Math.sqrt(Math.max(0,1-(1-t*.75/.7)**2)),v*t*.75],.05,.06,gr)}};
  calle(b,r,1,()=>{
    cuerpo(b,0,0,d,w,(L,q)=>{const t=q==='d'||q==='i',n=t?3:9,B=L/n;
      planta(b,L,n,{alto:H1,o:1.55,base:.05,h:2.9,col:am,cerco:cl,carp:gr,vidrio:'glass',tono:0x6f8284});b.box(0,.22,.04,L,.01,.1,cl,'paint');for(let i=0;i<=n;i++){const W=i&&i<n?B-1.9:(B-1.9)/2,x=-L/2+i*B,c=i===0?x+W/2:i===n?x-W/2:x;b.box(c,.3,.05,W,.6,.12,cl,'paint')}for(let i=0;i<n;i++){const x=-L/2+(i+.5)*B;b.box(x,1.5,-.24,.1,2.9,.1,gr,'metal');b.box(x,2.1,-.24,1.5,.08,.1,gr,'metal')}
      b.box(0,(H1+H)/2,-.3,L,H-H1,.6,am,'paint');for(let i=0;i<n;i++){const x=-L/2+(i+.5)*B;b.box(x,H1+1.9,.02,1.55,1.7,.1,cl,'paint');b.wall(x,H1+1.9,.085,1.15,1.35,0x4a4038,'window');b.box(x,H1+1.9,.1,.07,1.35,.04,gr,'metal')}
      b.box(0,H-.1,.35,L+.9,.25,1.3,cl,'paint');for(const k of [-1,1])b.box(k*(L/2-.25),H/2,.05,.5,H,.14,0xedd093,'paint');
      if(q==='f'){b.at(0,0,0,0,()=>mensulas(19,H1+.1,3.4,6));letras(b,-1.3,H1+.72,3.2,3.4,.95,'SORIA',null,'#54463a');admin(b,2.4,H1+.66,3.2,.85)}if(q==='t'){b.at(0,0,0,0,()=>mensulas(26,H1-.05,3,8));reloj(b,3,3.6,.5,.75,minuto)}});
    tronco(b,0,0,H+.05,d+1.4,w+1.4,d-12,.5,2.6,0xa7adb3,'slates');for(const x of [-9,11])b.box(x,H+2.2,-2.6,.9,2.4,.9,0x8a5a48,'paint');
  });
  sitio(b,r,()=>techo(b,w,d,H1-.25));
}

// ---------- Teruel: sillería de rodeno rojizo, hastial central y cubierta de zinc.
function teruel(base,b,layout,r,minuto){
  const {w,d}=r,ro=0xb2836e,cl=0xc79a85,ju=0x8a6152,H1=4.7,H=9;
  const sillar=(W,y,h,x=0)=>{let s=5;const a=()=>(s=(s*67+31)%977)/977;for(let q=y+.19;q<y+h;q+=.38){let p=x-W/2;while(p<x+W/2-.15){const l=Math.min(.5+a()*.6,x+W/2-p);if(a()>.42)b.box(p+l/2,q,.004,l-.03,.35,.035,[0xa57460,0xbe917d,0x9a6b5b,0xc59c88,0xad8379][Math.floor(a()*5)],'paint');p+=l}}};
  calle(b,r,1,()=>{
    cuerpo(b,0,0,d,w,(L,q)=>{const t=q==='d'||q==='i',n=t?2:9,B=L/n,o=1.5;
      planta(b,L,n,{alto:H1,o,base:.9,h:2.4,col:ro,cerco:cl,carp:0x3f4a48,vidrio:'glass',tono:0x6f8284});b.box(0,(H1+H)/2,-.3,L,H-H1,.6,ro,'paint');
      for(let i=0;i<=n;i++){const W=i&&i<n?B-o-.6:(B-o-.6)/2,x=-L/2+i*B,c=i===0?x+W/2:i===n?x-W/2:x;sillar(W,.3,H1-.6,c);sillar(W,H1+.3,H-H1-.6,c)}
      for(let i=0;i<n;i++){const x=-L/2+(i+.5)*B;b.box(x,H1+1.95,.03,2,2.5,.12,cl,'paint');b.wall(x,H1+1.95,.1,1.4,2,0x3c4a4c,'window');b.box(x,H1+1.95,.12,.07,2,.04,0x3f4a48,'metal');b.box(x,H1+3.3,.1,2.2,.2,.3,cl,'paint')}
      faja(b,L,H1,.34,.2,cl);b.box(0,.15,.06,L,.3,.2,0x9a7466,'paint');cornisa(b,L,H-.05,cl,.45);for(const k of [-1,1])for(let y=.4;y<H-.3;y+=.76)b.box(k*(L/2-.35),y,.05,(Math.round(y/.76)%2?.7:.5),.36,.1,cl,'paint');
      if(q==='f'||q==='t'){const W=B+1.2;b.panel([[-W/2,H+.35,.3],[W/2,H+.35,.3],[0,H+2.1,.3]],ro,'paint');for(const k of [-1,1]){b.beam([k*(W/2+.3),H+.3,.3],[0,H+2.35,.3],.3,.6,cl);for(let y=.4;y<H;y+=.76)b.box(k*(B/2-.15),y,.07,(Math.round(y/.76)%2?.7:.5),.36,.14,cl,'paint')}
        b.at(0,0,-2.4,pi/2,()=>dosaguas(b,5.2,W,H+.33,1.85,{col:0xaab1b3,mat:'metal',v:.2}));if(q==='f'){reloj(b,0,H+.95,.36,.85,minuto);letras(b,-.2,H1+.02,.32,4,.72,'TERUEL',null,'#f3f0e8');admin(b,B*1.5,H1+2.1,.1,.8)}else reloj(b,2.6,3.9,.5,.75,minuto)}
      else letras(b,0,H1+.0,.34,3,.62,'TERUEL',null,'#f3f0e8')});
    tronco(b,0,0,H+.35,d+1.1,w+1.1,d-9,.3,2.3,0x9aa2a5,'metal');span(-d/2+.6,d/2-.6,1.1,x=>{const u=Math.max(0,Math.abs(x)-(d-9)/2)/(d/2+.55-(d-9)/2),y=H+.36+2.3*(1-u);if(u<.95)for(const s of [-1,1])b.beam([x,H+.4,s*(w/2+.55)],[x,H+.4+2.3*(1-u),s*(u*(w/2+.55)+.12*(1-u))],.05,.05,0x7f888b)});b.box(-d/2+9,H+2.4,1,.8,1.6,.8,0x8a5a48,'paint');
  });
  sitio(b,r,()=>techo(b,w,d,H1-.2));
}

// ---------- La Concordia: pantalla modernista de hierro verde y amarillo, gran arco con abanico y torres de piedra.
function concordia(base,b,layout,r,minuto){
  const {w,d}=r,ve=0x3f6650,VE=0x2f4d3d,am=0xe2b93c,cm=0xe9dfb4,pi1=0xb9b6ad,PI=0xa09d94,tu=0x3f8f86,cx=7.5,R=3.35,cy=9;
  const E=4.3,T=11.9; // semiancho del pórtico y posición de las torres
  sitio(b,r,()=>lado(b,r,1,()=>{
    const florones=(x0,x1,y,z,p=.62)=>span(x0+p/2,x1-p/2,p,x=>{b.box(x,y,z,.2,.2,.05,am,'paint',0,0,pi/4)});
    b.at(0,0,.35,0,()=>{
      // Paños laterales entre el pórtico y las torres.
      for(const k of [-1,1])b.at(cx+k*(E+(T-1.4-E)/2),0,0,0,()=>{const W=T-1.4-E;
        b.box(0,.8,-.3,W,1.6,.6,pi1,'paint');juntas(b,W,1.6,1.2,.8,PI,{z:.01});
        b.wall(0,2.75,-.2,W,2.3,0x1e2724,'paint');for(let i=0;i<=14;i++){b.beam([-W/2+i*W/14,1.6,-.1],[-W/2+Math.min(14,i+3)*W/14,3.9,-.1],.04,.04,0x4d5f55);b.beam([-W/2+i*W/14,1.6,-.1],[-W/2+Math.max(0,i-3)*W/14,3.9,-.1],.04,.04,0x4d5f55)}
        b.box(0,4.5,-.15,W,1.2,.5,ve,'paint');florones(-W/2,W/2,4.5,.13,.5);for(const y of [3.95,5.1])b.box(0,y,-.05,W,.14,.6,VE,'metal');
        b.wall(0,6.75,-.25,W,3.2,0x7ea3ae,'glass');const n=3,B=W/n;for(let i=0;i<n;i++){const x=-W/2+(i+.5)*B,ra=B/2-.1;arcada(b,x,8.35-ra,ra-.1,-.12,VE,{g:.14,sale:.2,n:12});for(const q of [-.5,0,.5])b.box(x+q*ra,6.6,-.15,.06,2.8,.1,VE,'metal');b.box(x,6.2,-.15,B,.07,.1,VE,'metal')}for(let i=0;i<=n;i++)b.box(-W/2+i*B,6.75,-.1,.2,3.2,.3,ve,'metal');
        b.box(0,8.65,-.05,W,.6,.6,VE,'paint');florones(-W/2,W/2,8.65,.28,.7);for(const s of [-1,1])b.box(s*(W/2-.14),6.7,.08,.24,3.2,.1,am,'paint');b.box(0,9.1,.05,W+.1,.35,1,pi1,'paint');span(-W/2+.3,W/2-.3,.62,x=>{b.ball(x,9.42,.1,.34,.34,.3,0xc6c3ba,'paint');b.box(x,8.9,.4,.16,.22,.24,PI,'paint')})});
      // Pórtico con jambas de placas y gran arco.
      b.at(cx,0,.3,0,()=>{
        for(const k of [-1,1]){b.box(k*(R+.48),cy/2,-.35,.96,cy,.9,ve,'paint');for(let y=.75;y<cy-.2;y+=.98){b.box(k*(R+.48),y,.12,.62,.68,.06,cm,'paint');b.box(k*(R+.48),y,.17,.28,.28,.05,am,'paint',0,0,pi/4)}b.box(k*(R+.05),cy/2,.12,.1,cy,.06,am,'paint')}
        for(let i=0;i<15;i++){const t=(i+.5)/15*pi,c=Math.cos(t),s=Math.sin(t);b.box(c*(R+.48),cy+s*(R+.48),.12,.62,.66,.06,cm,'paint',0,0,t);b.box(c*(R+.48),cy+s*(R+.48),.17,.28,.28,.05,am,'paint',0,0,t+pi/4)}
        arcada(b,0,cy,R,-.35,ve,{g:.96,sale:.9,n:30});arcada(b,0,cy,R+.96,-.25,pi1,{g:.34,sale:1.2,n:30});for(let i=0;i<=26;i++){const t=i/26*pi;b.ball(Math.cos(t)*(R+1.42),cy+Math.sin(t)*(R+1.42),-.1,.34,.34,.34,0xc6c3ba,'paint')}arcada(b,0,cy,R-.14,.08,am,{g:.14,sale:.1,n:24});
        // Abanico amarillo con festón turquesa y reloj.
        const n=15;for(let i=0;i<n;i++){const a=i/n*pi,c=(i+1)/n*pi,m=(a+c)/2;b.panel([[Math.cos(a)*.8,cy+Math.sin(a)*.8,-.2],[Math.cos(a)*2.25,cy+Math.sin(a)*2.25,-.2],[Math.cos(c)*2.25,cy+Math.sin(c)*2.25,-.2],[Math.cos(c)*.8,cy+Math.sin(c)*.8,-.2]],am,'paint');b.beam([Math.cos(a)*.8,cy+Math.sin(a)*.8,-.16],[Math.cos(a)*(R-.1),cy+Math.sin(a)*(R-.1),-.16],.06,.06,VE);b.panel([[Math.cos(a)*2.25,cy+Math.sin(a)*2.25,-.21],[Math.cos(a)*(R-.1),cy+Math.sin(a)*(R-.1),-.21],[Math.cos(c)*(R-.1),cy+Math.sin(c)*(R-.1),-.21],[Math.cos(c)*2.25,cy+Math.sin(c)*2.25,-.21]],tu,'paint');b.ball(Math.cos(m)*2.5,cy+Math.sin(m)*2.5,-.17,.5,.5,.06,am,'paint')}arcada(b,0,cy,2.25,-.14,VE,{g:.07,sale:.06,n:20});
        reloj(b,0,cy+.95,.02,1.35,minuto,'#efe9d4');for(let i=0;i<12;i++){const t=i/12*pi*2;b.ball(Math.cos(t)*.95,cy+.95+Math.sin(t)*.95,-.02,.34,.34,.2,0xc6c3ba,'paint')}
        b.box(0,cy-.35,-.15,2*R,.7,.4,am,'paint');letras(b,0,cy-.35,.07,2*R-.3,.5,'F.C. DE SANTANDER A BILBAO',null,'#33502f');
        b.wall(0,6.85,-.3,2*R,3.2,0x7ea3ae,'glass');for(let i=0;i<=8;i++)b.box(-R+i*R/4,6.85,-.2,.07,3.2,.1,VE,'metal');for(const y of [5.9,7.1])b.box(0,y,-.2,2*R,.07,.1,VE,'metal');
        b.box(0,4.75,-.15,2*R,1.05,.5,ve,'paint');florones(-R,R,4.75,.13,.5);for(const k of [-1,1]){b.wall(k*(R-.55),2.1,-.2,1.1,4.2,0x1e2724,'paint');for(let y=.4;y<4.2;y+=.4)b.beam([k*(R-1.1),y,-.12],[k*R,Math.min(4.2,y+.9),-.12],.04,.04,0x4d5f55)}
        // Corona.
        b.ball(0,cy+R+1.9,-.1,.8,1,.5,0xc6c3ba,'paint');for(let i=0;i<11;i++){const t=(i/10*1.3-.15)*pi;b.beam([Math.cos(t)*.35,cy+R+2.6+Math.sin(t)*.35,-.1],[Math.cos(t)*1.05,cy+R+2.6+Math.sin(t)*1.05,-.1],.09,.09,0xd2cfc6)}b.ball(0,cy+R+2.6,-.1,.55,.55,.4,0xd2cfc6,'paint')});
      // Torres de piedra.
      for(const k of [-1,1])b.at(cx+k*T,0,0,0,()=>{const W=2.9;b.box(0,2.5,-.5,W+.3,5,2.4,pi1,'paint');for(let y=.35;y<5;y+=.62)b.box(0,y,.72,W+.36,.5,.14,0xc2bfb6,'paint');b.box(0,7.7,-.5,W,5.4,2.1,pi1,'paint');for(const q of [-.95,0,.95])b.box(q,7.6,.6,.34,4.6,.16,0xc6c3ba,'paint');b.box(0,5.1,-.4,W+.7,.3,2.9,0xc6c3ba,'paint');b.box(0,10.55,-.4,W+.9,.45,3,0xc6c3ba,'paint');b.box(0,11.1,-.4,W+.2,.7,2.4,pi1,'paint');b.box(0,11.6,-.4,W+1.1,.3,3.1,0xc6c3ba,'paint');for(let i=0;i<7;i++){const t=i/6*pi;b.ball(Math.cos(t)*1.25,11.8+Math.sin(t)*1.15,-.4,.8,.8,1.6,0xc6c3ba,'paint')}b.ball(0,12.4,-.3,1.5,1.4,1.5,PI,'paint');for(const q of [-1,1])b.ball(q*1.75,12,-.4,.45,.9,.45,0xc6c3ba,'paint')});
      // Alas de piedra con pilastras.
      const I=cx-T-1.5,D2=d/2-(cx+T+1.5);const ala=(x,W,n)=>{if(W<1)return;b.at(x,0,0,0,()=>{b.box(0,4.2,-.45,W,8.4,.7,pi1,'paint');juntas(b,W,8,1.4,.7,PI,{z:-.09});b.box(0,8.5,-.2,W+.2,.4,1.2,0xc6c3ba,'paint');b.box(0,7.3,-.05,W,.7,.3,0xc6c3ba,'paint');for(let i=0;i<=n;i++){const q=-W/2+.35+i*(W-.7)/n;b.box(q,4,.02,.6,6.2,.3,0xc6c3ba,'paint');b.ball(q,9,-.2,.45,.6,.45,0xc6c3ba,'paint')}for(let i=0;i<n;i++){const q=-W/2+.35+(i+.5)*(W-.7)/n;b.wall(q,3.9,-.07,(W-.7)/n-1.5,4.4,0x2c3836,'window');for(const e of [-.3,.3])b.box(q+e*((W-.7)/n-1.5),3.9,-.04,.06,4.4,.05,ve,'metal');b.box(q,3.2,-.04,(W-.7)/n-1.5,.06,.05,ve,'metal')}})};
      ala(-d/2+(I+d/2)/2,I+d/2,4);ala(d/2-D2/2,D2,1);
    });
  }));
  sitio(b,r,()=>{for(const s of [-1,1])testero(b,r,s,()=>{if(s<0&&0)return;for(const k of [-1,1])b.box(k*(w/2-3.2),3.2,-.3,6.4,6.4,.6,pi1,'paint');b.box(0,5.3,-.3,w-12.8,2.2,.6,pi1,'paint')});lado(b,r,-1,()=>{const e=-16+31.5,A=d/2+e-3.3;for(const [W,x] of [[A,-d/2+A/2],[d-A-6.6,d/2-(d-A-6.6)/2]])if(W>.5){b.box(x,3.2,-.3,W,6.4,.6,pi1,'paint');const n=Math.max(1,Math.round(W/4.6));for(let i=0;i<n;i++)b.wall(x-W/2+(i+.5)*W/n,3.1,.03,1.5,3,0x2c3836,'window')}b.box(e,5.2,-.3,6.6,2.4,.6,pi1,'paint')});b.box(0,6.1,0,w-1,.18,d-1,0xe9e4d6,'paint');for(let i=0;i<7;i++)for(const x of [-8,0,8])b.box(x,5.97,-d/2+3+i*6.1,1.4,.07,.34,0xffeed0,'light')});
}

function concordiaCafe(base,b,layout,r){
  const {w,d}=r,pi1=0xb9b6ad,cl=0xc6c3ba,H=8.4;
  sitio(b,r,()=>{for(const [fn,s,L] of [[lado,1,d],[lado,-1,d],[testero,1,w],[testero,-1,w]])fn(b,r,s,()=>{
    if(fn===testero&&s>0){for(const k of [-1,1])b.box(k*(w/2-2.3),H/2,-.3,4.6,H,.6,pi1,'paint');b.box(0,(4.6+H)/2,-.3,w-9.2,H-4.6,.6,pi1,'paint');return}
    b.box(0,H/2,-.35,L,H,.7,pi1,'paint');juntas(b,L,H-.4,1.4,.7,0xa09d94,{z:.01});b.box(0,H,0,L+.2,.4,1.2,cl,'paint');b.box(0,7.1,.05,L,.5,.3,cl,'paint');const n=Math.round(L/4.6),B=(L-.7)/n;
    for(let i=0;i<=n;i++){const q=-L/2+.35+i*B;b.box(q,3.6,.1,.6,6.6,.3,cl,'paint');b.ball(q,8.5,0,.45,.6,.45,cl,'paint')}
    for(let i=0;i<n;i++){const q=-L/2+.35+(i+.5)*B;b.box(q,3,.03,B-1.3,5.2,.08,cl,'paint');b.wall(q,2.9,.09,B-1.9,4.7,0x2c3836,'window');for(const y of [1.7,3.3])b.box(q,y,.12,B-1.9,.06,.05,0x3f6650,'metal');b.box(q,2.9,.12,.07,4.7,.05,0x3f6650,'metal');if(s>0&&fn===lado)letras(b,q,6.1,.16,2.1,.66,'CAFÉ',null,'#e0b323')}});
    b.box(0,H-.1,0,w-.6,.2,d-.6,0xcfccc2,'paint');techo(b,w,d,6.2)});
}

export const EBRO={
  '11208':{'Edificio de viajeros':vitoria},
  '80100':{'Edificio de viajeros':pamplona},
  '82100':{'Edificio de viajeros':soria},
  '67200':{'Edificio de viajeros':teruel},
  '05451':{'Vestíbulo de La Concordia':concordia,'Pabellón de la cafetería':concordiaCafe}
};
