// El panel de paletas de una estación, colgado del techo. Cada tarea que se completa gira sus
// palas y trae una salida más; al final todas se vuelven el mural del juego y se atraviesa.
import {cl,sm,mx,az,cubre,imagen,letra,lienzo,rgb,mc,hx} from './util.js';
import {VIAJES,viaje} from './billete.js';
const ABC=' ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789',Cr='#f6edda',Am='#ffc23d',Ve='#79e0a4',Na='#ff8552';
const CIUDAD={'VALENC.JSO':'VALENCIA','MADRID P.A.':'MADRID ATOCHA','MADRID CHAM':'MADRID CHAMARTIN','SEVILLA SJ':'SEVILLA','BARNA SANTS':'BARCELONA','MALAGA M.Z':'MALAGA','BILBAO AB.':'BILBAO','ZARAGOZA D.':'ZARAGOZA','MURCIA C.':'MURCIA','S.SEBASTIAN':'SAN SEBASTIAN','VALENC.NOR':'VALENCIA NORD','CORDOBA C.':'CORDOBA','BARNA FRANÇA':'BARCELONA','CUENCA F.Z.':'CUENCA','VIGO URZAIZ':'VIGO','ALICANTE T.':'ALICANTE'};
const PIX=['#.####.#####.####.#.#####','#.#..#.#.....#..#.#.#...#','#.###..####..###..#.#####','#.#..#.#.....#.#..#.#...#','#.####.#####.#..#.#.#...#'];
const SALAS=['sorolla-vestibulo','sants','delicias','abando'];
export async function crea({base,letras,vuelta,faja}){
  const [fondo]=await Promise.all([imagen(base+'../portada/'+SALAS[Math.floor(vuelta/4)%SALAS.length]+'.webp'),letra('Barlow Condensed',letras+'barlow-condensed-latin-600-normal.woff2','400 700')]);
  let salen=Array.from({length:8},(_,i)=>VIAJES[(vuelta*3+i*5)%VIAJES.length]).sort((a,b)=>a[2]<b[2]?-1:1);
  let C=null,bor=null;const cache=new Map();
  // Media paleta: plástico mate con canto, sombra de la bisagra y algo de desgaste.
  function celda(ch,col,w,h,mitad,v){
    const k=ch+col+mitad+v;let q=cache.get(k);if(q)return q;
    q=lienzo(w,h/2);const g=q.getContext('2d'),f0=col[0]==='!'?col.slice(1):null,b=f0?hx(f0):[27,23,29];
    g.translate(0,mitad?-h/2:0);const f=g.createLinearGradient(0,0,0,h);
    f.addColorStop(0,rgb(mc(b,[255,255,255],.13)));f.addColorStop(.08,rgb(mc(b,[255,255,255],.05)));f.addColorStop(.49,rgb(b));f.addColorStop(.51,rgb(mc(b,[0,0,0],f0?.16:.34)));f.addColorStop(1,rgb(mc(b,[0,0,0],.04)));
    g.fillStyle=f;g.beginPath();g.roundRect(w*.03,h*.02,w*.94,h*.96,w*.08);g.fill();
    if(ch!==' '){g.fillStyle=f0?'#5b064b':col;g.font=`600 ${h*.82}px "Barlow Condensed",sans-serif`;g.textAlign='center';g.fillText(ch,w/2,h*.79)}
    g.globalCompositeOperation='source-atop';for(let i=0;i<7;i++){g.fillStyle=az(v*31+i,2)<.5?'rgba(255,255,255,.035)':'rgba(0,0,0,.07)';g.fillRect(az(v*17+i,3)*w,az(v*13+i,4)*h,w*(.1+.5*az(i+v,5)),Math.max(1,h*.012))}
    g.globalCompositeOperation='source-over';
    g.fillStyle='rgba(0,0,0,.7)';g.fillRect(0,h/2-h*.013,w,h*.026);g.fillStyle='rgba(255,255,255,.10)';g.fillRect(w*.05,h/2+h*.013,w*.9,Math.max(1,h*.01));
    g.fillStyle='#0b080c';for(const x of [0,w*.95])g.fillRect(x,h*.44,w*.05,h*.12);
    cache.set(k,q);return q;
  }
  function monta(W,H){
    let alto=H>W,N=alto?19:34,bw=alto?W*.94:Math.min(W*.84,H*1.36),w=bw/N,h=w*1.52,R=Math.max(9,Math.min(alto?16:12,Math.floor((alto?H*.62:H*.72)/h)));
    // En la franja el panel es bajo y va de lado a lado.
    if(faja){R=7;h=H*.62/R;w=h/1.52;N=Math.max(17,Math.min(64,Math.floor(W*.95/w)));if(N===17){w=W*.95/17;h=w*1.52;R=Math.max(7,Math.floor(H*.62/h))}bw=w*N;alto=N<32}
    cache.clear();C={W,H,alto,N,R,w,h,bw,bh:h*R,x:(W-bw)/2,y:faja?H*.15:alto?H*.13:H*.085,l:Array.from({length:R*N},()=>({a:' |'+Cr,b:' |'+Cr,f:1,cola:[],e:0,z:1})),hecho:-1,x0:null,bf:lienzo(bw*1.3,h*R*1.3),cab:0,mural:0};
    // fondo desenfocado: reducir mucho y volver a ampliar en dos pasos
    const k=cubre(W,H,fondo.width,fondo.height,1.12),a=lienzo(W/26,H/26);a.getContext('2d').drawImage(fondo,k.x/26,k.y/26,k.w/26,k.h/26);const b=lienzo(W/7,H/7),g=b.getContext('2d');g.imageSmoothingQuality='high';g.filter='blur(3px)';g.drawImage(a,-4,-4,b.width+8,b.height+8);bor=b;
  }
  const pon=(i,ch,col,retraso=0,vu=3)=>{const q=C.l[i];if(!q)return;const k=ch+'|'+col,ul=q.cola.length?q.cola[q.cola.length-1]:q.b;if(ul===k)return;q.cola=[];for(let n=0;n<vu;n++)q.cola.push(col[0]==='!'?' |!'+['#3a2340','#7a3a5e','#b8503a'][(i+n)%3]:ABC[1+((i*7+n*11+ch.charCodeAt(0))%36)]+'|'+col);q.cola.push(k);q.e=Math.max(q.e,0)+retraso};
  const txt=(f,x,s,col,re=.016,vu=3)=>{for(let n=0;n<s.length;n++)if(x+n<C.N)pon(f*C.N+x+n,s[n]==='Ç'?'C':s[n],col,n*re,s[n]===' '?0:vu)};
  const TREN=['MMMMMMMMMMMMMMMMMMMBBB..','CCVVCVVCVVCVVCVVCCCCVVB.','NNNNNNNNNNNNNNNNNNNNNNNN'],COL={M:'!#8a1168',C:'!#fbf0da',V:'!#24384a',N:'!#e14924',B:'!#fbf0da'},LT=24;
  const tren=(r,x)=>{const s=TREN[r][x];return s&&s!=='.'?COL[s]:null};
  function mural(f,x){
    const {R,N,w,h}=C,X=x/N,Y=f/R,d=Math.hypot((X-.70)*C.bw,(Y-.56)*C.bh)/C.bh,m1=.62-.11*Math.sin(X*6.2+.4)*Math.sin(X*3.1+.2)-.05*Math.sin(X*17),m2=.76+.05*Math.sin(X*6.4+2.4);
    if(f===R-1)return f%2?'!#35062c':'!#45033a';if(Y>m2)return az(x+f*99,1)<.5?'!#641a48':'!#6f1d4a';if(Y>m1)return az(x+f*99,3)<.5?'!#9c2f4c':'!#a8364b';
    if(d<.20)return '!#fff0c9';if(d<.27)return '!#ffd37a';return '!'+['#3b1a5a','#5c2468','#8f3468','#c94f5a','#ec7a4c','#f8a957'][cl((Y/.58+(az(x+f*77,7)-.5)*.13)*6|0,0,5)];
  }
  return {nombre:'paletas',cierra(){fondo.close()},
    dibuja(c,W,H,t,p,fin,datos,dt){
      if(!C||C.W!==W||C.H!==H)monta(W,H);
      const {R,N,w,h,l,alto}=C,filas=R-5,m=alto?[0,6,0,N-2]:[1,7,22,N-3];
      if(faja&&datos.salen?.length&&!C.mios){C.mios=1;salen=datos.salen.map(r=>viaje(datos.nombre,r));C.hecho=-1}
      if(!C.cab){C.cab=1;txt(0,m[0],'SALIDAS',Am,.02,4);if(alto)txt(0,N-3,'VIA',Am,.02,3);else{txt(0,m[2],'TREN',Am,.02,4);txt(0,m[3]-1,'VIA',Am,.02,4)}}
      const paso=Math.min(filas,Math.floor(p*(filas+.6)+.4));
      if(paso!==C.hecho&&(faja||fin<=.15)){
        for(let i=Math.max(0,C.hecho);i<paso;i++){const v=salen[i%salen.length],f=1+i,via=String(v[7]||1+Math.floor(az(i+vuelta,6)*14)).slice(0,2).padStart(2,' '),pr=v[4]+' '+v[5].replace(/^0/,'');
          txt(f,m[0],v[2].replace('.',':'),Cr,.02,3+i%2);txt(f,m[1],(CIUDAD[v[1]]||v[1]).padEnd(alto?10:14).slice(0,alto?10:14),Cr,.02,4);if(!alto)txt(f,m[2],v[4].slice(0,4)==='INTE'?'INTERCIT'.slice(0,8):v[4].padEnd(8),v[4]==='AVE'?Na:Cr,.02,3);txt(f,m[3],via,Am,.03,5)}
        C.hecho=paso}
      if(faja||fin<=.15){const x0=Math.round(mx(-LT+5,N-LT+2,p));if(x0!==C.x0){C.x0=x0;for(let x=0;x<N;x++){for(let r=0;r<3;r++)pon((R-4+r)*N+x,' ',tren(r,x-x0)||Cr,0,0);pon((R-1)*N+x,' ',x<Math.max(x0+LT-1,p>=1?N:0)?'!#f3b04a':'!#33263a',0,0)}}}
      else if(!C.mural){C.mural=1;const gran=N>=30;for(let f=0;f<R;f++)for(let x=0;x<N;x++){let k=mural(f,x),ch=' ';for(let r=0;r<3;r++)if(f===R-4+r)k=tren(r,x-C.x0)||k;if(gran){const q=x-((N-25)>>1),y=f-1;if(y>=0&&y<5&&PIX[y][q]==='#')k='!#fff6e6'}
        const s=gran?'FERROVIARIA':f===2?'IBERIA':'FERROVIARIA',e=gran?2:1,q0=(N-s.length*e+e-1)>>1;if(f===(gran?7:f===2?2:4)&&f<R-4&&x>=q0&&(x-q0)%e===0&&(x-q0)/e<s.length)ch=s[(x-q0)/e];const q=l[f*N+x];q.e=0;pon(f*N+x,ch,k,Math.hypot(x/N-.5,(f/R-.7)*.6)*.42+.05*az(x,f),1)}}
      let caen=0,suma=0;
      for(let i=0;i<l.length;i++){const q=l[i];if(q.e>0){q.e-=dt;if(q.e>0)continue}if(q.f<1){q.f+=dt/.07;if(q.f>=1){q.a=q.b;q.f=1;caen++;suma+=i%N/N}}if(q.f>=1&&q.cola.length){q.a=q.b;q.b=q.cola.shift();q.z=1;q.f=q.a===q.b?1:.001}}
      // Cada pala que cae suena: cuántas y por qué lado del panel.
      if(caen)datos?.suena?.(caen,suma/caen);
      // la sala, desenfocada, con un leve paralaje
      const z=1+.03*p+(faja?0:1.3*Math.pow(sm(.62,1.05,fin),2)),mov=Math.sin(t*.35)*W*.004;
      c.drawImage(bor,-W*.03+mov*2,-H*.03,W*1.06,H*1.06);c.fillStyle='rgba(34,12,26,.10)';c.fillRect(0,0,W,H);
      c.save();c.translate(W/2,C.y+C.bh*.5);c.scale(z,z);c.translate(-W/2+mov,-C.y-C.bh*.5);
      // caja de chapa: tirantes, canto superior iluminado, sombra
      const b=w*.62,X=C.x-b,Y=C.y-b,A=C.bw+b*2,L=C.bh+b*2;
      c.fillStyle='#1b161c';for(const x of [.14,.86]){const g=c.createLinearGradient(X+A*x-w*.16,0,X+A*x+w*.16,0);g.addColorStop(0,'#3c353d');g.addColorStop(.4,'#a59a9f');g.addColorStop(1,'#2a242b');c.fillStyle=g;c.fillRect(X+A*x-w*.16,-H,w*.32,Y+H)}
      c.save();c.shadowColor='rgba(8,0,8,.7)';c.shadowBlur=w*2.2;c.shadowOffsetY=w*.9;const g=c.createLinearGradient(0,Y,0,Y+L);g.addColorStop(0,'#8b8188');g.addColorStop(.012,'#5a5158');g.addColorStop(.5,'#393238');g.addColorStop(.985,'#231d23');g.addColorStop(1,'#6b5f66');c.fillStyle=g;c.beginPath();c.roundRect(X,Y,A,L,w*.3);c.fill();c.restore();
      c.fillStyle='#09070a';c.beginPath();c.roundRect(C.x-w*.12,C.y-w*.12,C.bw+w*.24,C.bh+w*.24,w*.12);c.fill();
      // Solo se repintan las palas que se mueven; el resto ya está en el panel.
      const e=1.3,bg=C.bf.getContext('2d'),cw=Math.ceil(w*1.5),chh=Math.ceil(h*1.5)&~1,D=(k,x,y,mi,v)=>{const s=k.split('|');bg.drawImage(celda(s[0],s[1],cw,chh,mi,v),x,y+(mi?h/2:0),w,h/2)};
      bg.setTransform(e,0,0,e,0,0);
      for(let f=0;f<R;f++)for(let x=0;x<N;x++){
        const q=l[f*N+x];if(q.f>=1&&!q.z)continue;const X=x*w,Y=f*h,v=(x*3+f*5)%3;
        bg.fillStyle='#09070a';bg.fillRect(X,Y,w,h);
        if(q.f>=1){D(q.b,X,Y,0,v);D(q.b,X,Y,1,v);q.z=0;continue}
        q.z=1;const a=q.f*Math.PI,s=Math.abs(Math.cos(a));D(q.b,X,Y,0,v);D(q.a,X,Y,1,v);
        bg.fillStyle=`rgba(0,0,0,${.45*(1-Math.abs(q.f*2-1))})`;bg.fillRect(X,Y+h/2,w,h/2);
        bg.save();bg.translate(X,Y+h/2);bg.scale(1,Math.max(.02,s));bg.translate(-X,-Y-h/2);if(q.f<.5){D(q.a,X,Y,0,v);bg.fillStyle=`rgba(0,0,0,${q.f*.7})`;bg.fillRect(X+w*.04,Y+h*.03,w*.92,h*.47)}else{D(q.b,X,Y,1,v);bg.fillStyle=`rgba(255,255,255,${(1-q.f)*.3})`;bg.fillRect(X+w*.04,Y+h*.5,w*.92,h*.47)}bg.restore();
      }
      c.drawImage(C.bf,C.x,C.y,C.bw,C.bh);
      // luz de la sala resbalando por el panel
      c.globalCompositeOperation='soft-light';const u=c.createLinearGradient(C.x,C.y,C.x+C.bw*.5,C.y+C.bh);u.addColorStop(0,'rgba(255,232,198,.75)');u.addColorStop(.55,'rgba(255,220,180,.08)');u.addColorStop(1,'rgba(20,0,30,.45)');c.fillStyle=u;c.fillRect(C.x,C.y,C.bw,C.bh);c.globalCompositeOperation='source-over';
      c.restore();
      const k=sm(.72,1.05,fin);if(k>0&&!faja){c.fillStyle=`rgba(255,246,228,${k})`;c.fillRect(0,0,W,H)}
    }};
}
