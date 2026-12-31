// Texturas procedurales: atlas de hojas y cortezas (color, relieve, brillo y paso de luz)
// y tierra de jardinera. Se calculan una vez por página, en memoria, sin descargar nada.
import * as T from '../../estaciones/vendor/three.js';
import {LOSETAS,COLUMNAS,FILAS} from './malla.js';
import {seeded} from '../../estaciones/layout.js';

const TRILINEAL=1008;                                   // LinearMipmapLinearFilter
const {sin,cos,abs,pow,min,max,floor,PI,hypot,sqrt}=Math;
const lim=(v,a=0,b=1)=>v<a?a:v>b?b:v,mix=(a,b,t)=>a+(b-a)*t;
const suave=(a,b,v)=>{const t=lim((v-a)/(b-a));return t*t*(3-2*t)};
const azar=(x,y)=>{let h=Math.imul(x|0,374761393)^Math.imul(y|0,668265263);h=Math.imul(h^h>>>13,1274126177);return ((h^h>>>16)>>>0)/4294967296};
// Ruido de valor periódico cada «per» celdas.
function ruido(x,y,per=0){
  const i=floor(x),j=floor(y),f=x-i,g=y-j,u=f*f*(3-2*f),v=g*g*(3-2*g),m=per?k=>((k%per)+per)%per:k=>k;
  return mix(mix(azar(m(i),m(j)),azar(m(i+1),m(j)),u),mix(azar(m(i),m(j+1)),azar(m(i+1),m(j+1)),u),v);
}
const nube=(x,y,per=0)=>.5*ruido(x,y,per)+.3*ruido(x*2.03+7,y*2.03+3,per&&per*2)+.2*ruido(x*4.1+1,y*4.1+9,per&&per*4);
const cresta=(d,w)=>{const t=abs(d)/w;return t>=1?0:(1-t*t)*(1-t*t)};
const dist=(x)=>abs(x-floor(x+.5));                      // distancia a la línea entera más próxima

// Cada loseta: (u,v) → color rgb 0-1, altura, aspereza, paso de luz. u cruza la hoja; v va de la base a la punta.
const HOJA=[.80,.83,.74];
function nervada(u,v,{filas=9,curva=.36,pot=1.35,fino=.014,claro=.5,abulto=.5}){
  const x=abs(u-.5)*2,s=v-curva*pow(x,pot),d=dist(s*filas)/filas,dn=x*.5;
  const g=mix(.018,.006,v),nervio=cresta(dn,g*2),lat=cresta(d,fino*(1.1-.7*x))*suave(1,.75,x)*(1-.4*x);
  const red=ruido(u*70,v*90)*.5+ruido(u*31,v*33)*.5,m=nube(u*5+3,v*6);
  const n=max(nervio,lat*.75);
  const tono=.93+.14*m-.09*(1-min(1,d*filas*2))+.05*(red-.5);
  return [mix(HOJA[0]*tono,.95,n*claro),mix(HOJA[1]*tono,.96,n*claro),mix(HOJA[2]*tono,.72,n*claro),
    .5+abulto*.42*pow(min(1,d*filas*2),.6)*(1-.5*x)-.36*nervio*1.2+.03*red,.40+.10*m+.12*n,1-.62*n-.12*red];
}
const LOSA={
  ancha:(u,v)=>nervada(u,v,{}),
  monstera:(u,v)=>nervada(u,v,{filas:7,curva:.3,pot:1.2,fino:.018,claro:.42,abulto:.62}),
  platano(u,v){
    const x=abs(u-.5)*2,s=v-.055*pow(x,2.6),d=dist(s*46),d2=dist(s*11+.2*ruido(v*9,2));
    const g=mix(.045,.012,v),nervio=cresta(x*.5,g),m=nube(u*3,v*9),r=ruido(v*60,u*3);
    const seco=suave(.93,1,x+.10*nube(v*14,u*2)-.03);
    const tono=.94+.12*m-.07*cresta(d,.35)+.05*(r-.5)-.05*cresta(d2,.12);
    let c=[HOJA[0]*tono,HOJA[1]*tono,HOJA[2]*tono*.94];
    c=[mix(c[0],.98,nervio*.75),mix(c[1],.98,nervio*.7),mix(c[2],.74,nervio*.7)];
    c=[mix(c[0],.92,seco*.8),mix(c[1],.66,seco*.8),mix(c[2],.45,seco*.8)];
    return [...c,.5+.06*(1-cresta(d,.4))+.22*nervio+.05*d2,.36+.12*m+.3*seco,(1-.85*nervio)*(1-.12*cresta(d,.3))];
  },
  foliolo(u,v){
    const x=abs(u-.5)*2,p=dist(u*13),n=cresta(x*.5,.05),m=nube(u*2,v*8),b=suave(.94,1,v+.05*m);
    const tono=.9+.17*m-.07*cresta(p,.35)-.05*x;
    return [mix(HOJA[0]*tono,.93,n*.5+b*.55),mix(HOJA[1]*tono,.92,n*.45)-b*.17,mix(HOJA[2]*tono,.62,n*.4+b*.3),
      .5+.13*(1-cresta(p,.45))+.2*n,.43+.13*m,1-.5*n-.1*cresta(p,.3)];
  },
  pinna(u,v){
    const x=abs(u-.5)*2,s=v-.09*x,d=dist(s*15),n=cresta(x*.5,.035),m=nube(u*4,v*8),l=cresta(d,.14)*suave(.12,.6,x);
    const tono=.96+.12*m-.42*l;
    return [mix(HOJA[0]*tono,.82,n*.4),mix(HOJA[1]*tono,.86,n*.4),mix(HOJA[2]*tono,.6,n*.4),
      .5+.32*pow(min(1,d*2.4),.7)*(1-.4*x)-.1*n,.62+.1*m,1-.6*n-.5*l];
  },
  calatea(u,v){
    const x=abs(u-.5)*2,s=v-.34*pow(x,1.25),d=dist(s*8),n=cresta(x*.5,.022),m=nube(u*6,v*7);
    const banda=suave(.20,.34,d+.05*(m-.5))*suave(.97,.8,x)*suave(.02,.12,x);
    const tono=.62+.1*m;
    let c=[HOJA[0]*tono*.9,HOJA[1]*tono,HOJA[2]*tono];
    c=[mix(c[0],.97,banda*.62),mix(c[1],1,banda*.6),mix(c[2],.80,banda*.6)];
    return [mix(c[0],.95,n*.6),mix(c[1],.98,n*.6),mix(c[2],.7,n*.6),.5+.2*min(1,d*2.6)-.12*n,.38+.1*m,1-.5*n];
  },
  tallo(u,v){
    const p=ruido(u*46,v*2.2),q=ruido(u*19+4,v*5),m=nube(u*4,v*5);
    const t=.74+.18*(p-.5)+.12*(q-.5)+.16*m;
    return [t*.96,t,t*.86,.45+.3*p+.1*q,.52+.12*m,.12];
  },
  anillado(u,v){                                         // estípite con cicatrices de hojas
    const uu=u*4,w=v+.012*sin(u*TAU2+1)+.020*(nube(uu,v*3,0)-.5),k=w*7,d=k-floor(k),a=azar(floor(k)%7+3,5);
    const labio=cresta(d-.08,.075),surco=cresta(d-.01,.05)+cresta(d-1.01,.05);
    const fib=ruido(u*58,v*9),man=nube(u*6+a*5,v*7),liquen=suave(.63,.74,nube(u*9+20,v*11));
    const raja=cresta(dist(u*9+.5*ruido(floor(k)*3.7,u*5)),.03)*suave(.45,.75,ruido(u*13,floor(k)*2.3+v*4));
    let t=.63+.10*(a-.5)+.22*(man-.4)+.12*(fib-.5)+.12*labio-.24*surco-.16*raja;
    let c=[t*1.0,t*.965,t*.905];
    c=c.map((q,i)=>mix(q,[.76,.79,.70][i],liquen*.38));
    return [...c,.45+.22*labio-.34*surco+.13*fib+.08*man,.86-.08*labio,0];
  },
  fibra(u,v){                                            // yagua y vainas secas
    const a=dist((u*7+v*5)),b=dist((u*7-v*5)),h=ruido(u*70,v*12),m=nube(u*5,v*5),r=max(cresta(a,.12),cresta(b,.12))*suave(.35,.6,m);
    const t=.50+.26*h+.22*(m-.5)+.10*r;
    return [t*1.05,t*.90,t*.70,.35+.3*h+.35*r,.93,.05];
  },
  corteza(u,v){
    const n1=nube(u*5,v*3),x=u*7+1.1*(n1-.5),gr=dist(x),y=v*3.4+floor(x)*.37+.5*(ruido(u*9,v*6)-.5),h=dist(y);
    const placa=suave(.03,.18,gr)*suave(.015,.09,h),f=ruido(u*60,v*40),m=nube(u*9+4,v*9);
    const t=.44+.26*placa+.16*(m-.5)+.12*(f-.5);
    return [t*1.04,t*.96,t*.86,.2+.55*placa+.14*f+.1*m,.94,0];
  },
  camuflaje(u,v){                                        // plátano de sombra: placas que se desprenden
    const a=nube(u*4+1,v*5),b=nube(u*5+13,v*6+4),c=nube(u*11,v*13);
    const p=suave(.50,.53,a),q=suave(.55,.58,b);
    let k=[.63,.62,.50];if(p)k=k.map((z,i)=>mix(z,[.80,.78,.64][i],p));if(q)k=k.map((z,i)=>mix(z,[.45,.44,.36][i],q));
    const f=.93+.14*(c-.5);
    return [k[0]*f,k[1]*f,k[2]*f,.5-.12*p+.12*q+.08*c,.78,0];
  },
  // Media fronda recortada: u va del raquis a la punta de los folíolos y v a lo largo de la fronda.
  peine(u,v){
    const N=30,k=v*N,i=floor(k),d=abs(k-i-.5),a=azar(i,3),L=.90+.10*a,w=.40*pow(max(0,1-pow(u/L,2.4)),.75)*(.72+.28*min(1,u*6)),raq=u<.018;
    const t=.84+.24*azar(i,9)-.20*cresta(d,.09)+.08*(k-i-.5);
    return raq?[.88,.86,.60,.9,.5,.3,1]:[HOJA[0]*t,HOJA[1]*t,HOJA[2]*t,.35+.4*(1-min(1,d/.42)),.45,.9,d<w?1:0];
  },
  // Igual, con menos folíolos y más separados: de lejos los finos se empastarían.
  peineLejos(u,v){
    const N=13,k=v*N,i=floor(k),d=abs(k-i-.5+.12*(azar(i,2)-.5)),a=azar(i,3),L=.84+.16*a,w=.41*pow(max(0,1-pow(u/L,2.2)),.8)*(.78+.22*azar(i,7)),raq=u<.03;
    const t=.80+.26*azar(i,9);
    return raq?[.80,.80,.56,.9,.5,.3,1]:[HOJA[0]*t,HOJA[1]*t,HOJA[2]*t,.35+.4*(1-min(1,d/.42)),.5,.9,d<w?1:0];
  },
  // Folíolos anchos y pocos: datilera y cica vistas en la maqueta.
  peineAncho(u,v){
    const N=20,k=v*N,i=floor(k),d=abs(k-i-.5),a=azar(i,4),L=.92+.08*a,w=.30*pow(max(0,1-pow(u/L,2.6)),.7),raq=u<.03,t=.84+.22*azar(i,8);
    return raq?[.84,.82,.60,.9,.5,.3,1]:[HOJA[0]*t,HOJA[1]*t,HOJA[2]*t,.35+.4*(1-min(1,d/.42)),.5,.9,d<w?1:0];
  },
  // Vainas secas que abrazan el tronco bajo la copa: fibra vertical, sin dibujo marcado.
  yagua(u,v){
    const h=ruido(u*64,v*7),m=nube(u*4,v*3),a=dist(u*5+.5*v+.25*(m-.5)),b=cresta(a,.05),q=ruido(u*30+9,v*30);
    const t=.60+.22*(h-.5)+.22*(m-.5)-.20*b+.08*(q-.5);
    return [t*1.04,t*.93,t*.76,.4+.3*h-.3*b+.1*q,.92,.05];
  },
  peineHelecho(u,v){
    const N=22,k=v*N,i=floor(k),d=abs(k-i-.5),a=azar(i,5),L=.90+.10*a,lob=.82+.18*abs(sin(u*46)),w=.49*pow(max(0,1-pow(u/L,1.9)),.7)*lob,raq=u<.022;
    const t=.86+.18*azar(i,9)-.24*cresta(d,.07)-.16*cresta(dist(u*14.6),.2);
    return raq?[.62,.52,.34,.9,.6,.2,1]:[HOJA[0]*t,HOJA[1]*t,HOJA[2]*t,.35+.35*(1-min(1,d/.42)),.6,.9,d<w?1:0];
  },
  petalo(u,v){
    const p=ruido(u*34,v*2.5),x=abs(u-.5)*2,t=.93+.09*(p-.5)-.05*x;
    return [t,t,t,.5+.14*p,.52,.95];
  }
};
const TAU2=PI*2;

// Ramilletes recortados con transparencia, dibujados hoja a hoja.
function ramillete(tipo,n){
  const nuevo=()=>{const c=document.createElement('canvas');c.width=c.height=n;return c};
  const A=nuevo(),B=nuevo(),C=nuevo(),a=A.getContext('2d',{willReadFrequently:true}),b=B.getContext('2d',{willReadFrequently:true}),h=C.getContext('2d',{willReadFrequently:true});
  const r=seeded('ramillete'+tipo),fondo={ramaHoja:'#8f9880',ramaAguja:'#8b9680',ramaEscama:'#87917e',ramaMenuda:'#8f9a80',ramaDesnuda:'#857b6c'}[tipo]||'#8f9880';
  a.fillStyle=fondo;a.fillRect(0,0,n,n);b.fillStyle='#000';b.fillRect(0,0,n,n);h.fillStyle='#777';h.fillRect(0,0,n,n);
  for(const g of [a,b,h]){g.scale(n,n);g.lineCap='round'}
  const gris=v=>{const k=Math.round(255*lim(v));return 'rgb('+k+','+k+','+k+')'};
  const lamina=(x,y,an,l,w,t,dentada)=>{
    const forma=g=>{
      g.beginPath();g.moveTo(0,0);
      if(dentada==='palma'){const p=[[-.02,.20],[-.10,.52],[.10,.62],[.10,1.02],[.30,.80],[.46,1.0],[.50,.66],[.58,.36],[.74,.40],[.80,.20],[1,0]];
        for(const [q,s] of p)g.lineTo(l*q,w*s*.5);for(const [q,s] of [...p].reverse().slice(1))g.lineTo(l*q,-w*s*.5)}
      else if(dentada){const p=[[.16,.5],[.30,.36],[.42,.86],[.55,.46],[.72,.62],[.76,.26],[1,0]];
        for(const [q,s] of p)g.lineTo(l*q,w*s*.5);for(const [q,s] of [...p].reverse().slice(1))g.lineTo(l*q,-w*s*.5)}
      else{g.bezierCurveTo(l*.22,w*.62,l*.7,w*.6,l,0);g.bezierCurveTo(l*.7,-w*.6,l*.22,-w*.62,0,0)}
      g.closePath();
    };
    for(const g of [a,b,h]){g.save();g.translate(x,y);g.rotate(an)}
    const k=.70+.30*t,tn=(r()-.5)*.05;
    const gd=a.createLinearGradient(0,-w*.5,0,w*.5),q=f=>'rgb('+[k*(.97+tn),k,k*(.86-tn)].map(z=>Math.round(255*lim(z*f))).join()+')';
    gd.addColorStop(0,q(1.04));gd.addColorStop(.48,q(.93));gd.addColorStop(.52,q(.80));gd.addColorStop(1,q(.92));
    a.fillStyle=gd;forma(a);a.fill();
    a.strokeStyle='rgba(246,250,214,.62)';a.lineWidth=.0042;a.beginPath();a.moveTo(0,0);a.lineTo(l*.94,0);a.stroke();
    b.fillStyle='#fff';forma(b);b.fill();b.strokeStyle='#fff';b.lineWidth=.005;b.stroke();
    const gh=h.createLinearGradient(0,-w*.5,0,w*.5);gh.addColorStop(0,gris(.35+.3*t));gh.addColorStop(.5,gris(.55+.35*t));gh.addColorStop(1,gris(.3+.3*t));
    h.fillStyle=gh;forma(h);h.fill();
    for(const g of [a,b,h])g.restore();
  };
  const linea=(x0,y0,x1,y1,w,t)=>{
    for(const [g,c] of [[a,'rgb('+[.62*t,.55*t,.42*t].map(z=>Math.round(z*255)).join()+')'],[b,'#fff'],[h,gris(.7*t)]]){g.strokeStyle=c;g.lineWidth=w;g.beginPath();g.moveTo(x0,y0);g.lineTo(x1,y1);g.stroke()}
  };
  if(tipo==='ramaDesnuda'){                              // ramillas de invierno, con algún fruto colgado
    const parte=(x,y,an,l,w,n)=>{
      const X=x+l*cos(an),Y=y+l*sin(an);linea(x,y,X,Y,w,.72+.2*r());
      if(n<=0||X<.03||X>.97||Y<.03||Y>.97)return;
      for(let k=0;k<(n>3?3:2);k++)parte(x+(X-x)*(k?.62+.3*r():1),y+(Y-y)*(k?.62+.3*r():1),an+(k?(r()<.5?-1:1)*(.35+.5*r()):(r()-.5)*.5),l*(.62+.22*r()),w*.68,n-1);
    };
    for(let k=0;k<5;k++)parte(.5,.5,k*TAU2/5+r()*.5,.17,.018,5);
  }else if(!/Aguja|Escama/.test(tipo)){
    const menuda=tipo==='ramaMenuda',fino=tipo==='ramaFicus',naranjo=tipo==='ramaNaranjo',palma=tipo==='ramaPlatano',tilo=tipo==='ramaTilo',N=palma?120:menuda?110:tilo?125:fino?74:naranjo?96:40;
    for(let k=0;k<6;k++){const an=k*TAU2/6+r();linea(.5,.5,.5+.36*cos(an),.5+.36*sin(an),.011,.8)}
    for(let k=0;k<N;k++){
      const f=k/N,an=k*2.39996+r()*.7,d=(menuda||palma||tilo||naranjo?.425:fino?.39:.35)*sqrt(1-f*.96)*(palma||tilo||naranjo?.74+.26*Math.sin(an*5+1.3):1),l=(palma?.112:menuda?.095:fino?.15:naranjo?.115:tilo?.105:.215)*(.78+.45*r()),x=.5+d*cos(an),y=.5+d*sin(an);
      lamina(x-l*.45*cos(an),y-l*.45*sin(an),an+(r()-.5)*1.5,min(l,.49-0*d),l*(palma?1.12:fino?.46:naranjo?.50:tilo?.84:.62),.35+.65*f*(.6+.4*r()),palma?'palma':tipo==='ramaHoja');
    }
  }else if(tipo==='ramaAguja'){
    for(let k=0;k<13;k++){
      const an0=k*2.39996,d=.29*sqrt(k/13),x=.5+d*cos(an0),y=.5+d*sin(an0);
      linea(.5,.5,x,y,.013,.62);
      for(let j=0;j<34;j++){
        const an=j/34*TAU2+r()*.2,l=.195*(.6+.5*r()),t=.55+.5*r()*(.5+k/30);
        for(const [g,c] of [[a,'rgb('+[.80*t,.88*t,.66*t].map(z=>Math.round(255*lim(z))).join()+')'],[b,'#fff'],[h,gris(.3+.5*t)]]){
          g.strokeStyle=c;g.lineWidth=.0072;g.beginPath();g.moveTo(x,y);g.lineTo(x+l*cos(an),y+l*sin(an));g.stroke()}
      }
    }
  }else{
    for(let k=0;k<210;k++){                              // ciprés: penachos de escamas hacia arriba
      const x=.5+(r()-.5)*.80,y=.95-r()*.76,an=-PI/2+(x-.5)*1.5+(r()-.5)*.8,l=.09+.11*r(),t=.42+.55*r();
      for(let j=0;j<5;j++){const q=j/5,rr=.0165*(1.15-q);
        for(const [g,c] of [[a,'rgb('+[.80*t,.88*t,.70*t].map(z=>Math.round(255*lim(z*(.8+.35*q)))).join()+')'],[b,'#fff'],[h,gris(.3+.5*t)]]){
          g.fillStyle=c;g.beginPath();g.arc(x+l*q*cos(an),y+l*q*sin(an),rr,0,7);g.fill()}}
    }
  }
  return [A,B,C].map(c=>c.getContext('2d').getImageData(0,0,n,n).data);
}

function relieve(H,w,h,fuerza,ocupa){
  const d=new Uint8Array(w*h*4);
  for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i+=4){
    const ty=ocupa?floor(y/ocupa)*ocupa:0,tx=ocupa?floor(x/ocupa)*ocupa:0,q=ocupa||w,qh=ocupa||h;
    const l=ocupa?max(tx,x-1):(x+w-1)%w,r=ocupa?min(tx+q-1,x+1):(x+1)%w,a=ocupa?max(ty,y-1):(y+h-1)%h,b=ocupa?min(ty+qh-1,y+1):(y+1)%h;
    const nx=(H[y*w+l]-H[y*w+r])*fuerza,ny=(H[a*w+x]-H[b*w+x])*fuerza,n=127.5/sqrt(nx*nx+ny*ny+1);
    d[i]=nx*n+127.5;d[i+1]=ny*n+127.5;d[i+2]=n+127.5;d[i+3]=255;
  }
  return d;
}
let hecho=null;
function pinta(lado){
  if(hecho?.lado===lado)return hecho;
  const t=lado/COLUMNAS,alto=t*FILAS,color=new Uint8Array(lado*alto*4),brillo=new Uint8Array(lado*alto*4),H=new Float32Array(lado*alto);
  for(const [nombre,indice] of Object.entries(LOSETAS)){
    const x0=(indice%COLUMNAS)*t,y0=floor(indice/COLUMNAS)*t,f=LOSA[nombre],ram=f?null:ramillete(nombre,t);
    for(let y=0;y<t;y++)for(let x=0;x<t;x++){
      const q=(y0+y)*lado+x0+x,i=q*4;
      if(f){
        const c=f((x+.5)/t,(y+.5)/t);
        color[i]=255*lim(c[0]);color[i+1]=255*lim(c[1]);color[i+2]=255*lim(c[2]);color[i+3]=c.length>6?255*c[6]:255;
        H[q]=c[3];brillo[i]=255*lim(c[5]);brillo[i+1]=255*lim(c[4]);brillo[i+2]=0;brillo[i+3]=255;
      }else{
        const k=((t-1-y)*t+x)*4;
        color[i]=ram[0][k];color[i+1]=ram[0][k+1];color[i+2]=ram[0][k+2];color[i+3]=ram[1][k];
        H[q]=ram[2][k]/255*.7;brillo[i]=190;brillo[i+1]=nombre==='ramaFicus'?100:nombre==='ramaHoja'?132:165;brillo[i+2]=0;brillo[i+3]=255;
      }
    }
  }
  return hecho={lado,alto,color,brillo,niveles:reduce(color,lado,alto,t),normal:relieve(H,lado,alto,lado/1024*7,t)};
}
// Mipmaps del color con la misma proporción de hoja que el original: sin esto los
// recortes finos se empastan (o desaparecen) al alejarse.
const UMBRAL=.45*255;
function reduce(datos,w,h,t){
  const niveles=[{data:datos,width:w,height:h}],huecos=[];
  for(let j=0;j<h/t;j++)for(let i=0;i<w/t;i++){
    let n=0;for(let y=j*t;y<(j+1)*t;y+=2)for(let x=i*t;x<(i+1)*t;x+=2)if(datos[(y*w+x)*4+3]>=UMBRAL)n++;
    const c=n/(t*t/4);if(c<.995)huecos.push([i,j,c]);
  }
  let a=datos,W=w,H=h,T1=t;
  while(W>1||H>1){
    const nw=max(1,W>>1),nh=max(1,H>>1),b=new Uint8Array(nw*nh*4);T1>>=1;
    for(let y=0;y<nh;y++)for(let x=0;x<nw;x++){
      const y0=min(H-1,y*2),y1=min(H-1,y*2+1),x0=min(W-1,x*2),x1=min(W-1,x*2+1),p=[(y0*W+x0)*4,(y0*W+x1)*4,(y1*W+x0)*4,(y1*W+x1)*4],q=(y*nw+x)*4;
      const pesos=p.map(k=>a[k+3]+8),s=pesos[0]+pesos[1]+pesos[2]+pesos[3];
      for(let c=0;c<3;c++)b[q+c]=(a[p[0]+c]*pesos[0]+a[p[1]+c]*pesos[1]+a[p[2]+c]*pesos[2]+a[p[3]+c]*pesos[3])/s;
      b[q+3]=(a[p[0]+3]+a[p[1]+3]+a[p[2]+3]+a[p[3]+3])/4;
    }
    if(T1>=4)for(const [i,j,c] of huecos){
      const v=[];for(let y=j*T1;y<(j+1)*T1;y++)for(let x=i*T1;x<(i+1)*T1;x++)v.push(b[(y*nw+x)*4+3]);
      v.sort((m,n)=>m-n);const k=UMBRAL/max(24,v[min(v.length-1,floor(v.length*(1-c)))]);
      for(let y=j*T1;y<(j+1)*T1;y++)for(let x=i*T1;x<(i+1)*T1;x++){const q=(y*nw+x)*4+3;b[q]=min(255,b[q]*k)}
    }
    niveles.push({data:b,width:nw,height:nh});a=b;W=nw;H=nh;
  }
  return niveles;
}
function textura(datos,w,h,srgb,repite,ani){
  const t=new T.DataTexture(datos,w,h,T.RGBAFormat,T.UnsignedByteType);
  t.magFilter=T.LinearFilter;t.minFilter=TRILINEAL;t.generateMipmaps=true;t.anisotropy=ani;
  if(srgb)t.colorSpace=T.SRGBColorSpace;
  t.wrapS=t.wrapT=repite?T.RepeatWrapping:T.ClampToEdgeWrapping;
  t.needsUpdate=true;
  return t;
}
export function atlas(lado,ani=4){
  const d=pinta(lado),map=textura(d.color,lado,d.alto,true,false,ani);
  map.mipmaps=d.niveles;map.generateMipmaps=false;
  return {map,normalMap:textura(d.normal,lado,d.alto,false,false,ani),
    roughnessMap:textura(d.brillo,lado,d.alto,false,false,2)};
}

// Tierra húmeda con mantillo de corteza, hojarasca y piedrecillas. Empalma por los cuatro lados.
let suelo=null;
export function tierra(ani=4){
  if(!suelo){
    const n=512,c=new Uint8Array(n*n*4),H=new Float32Array(n*n),col=new Float32Array(n*n*3);
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      const q=y*n+x,u=x/n,v=y/n,g=nube(u*12,v*12,12),f=ruido(u*96,v*96,96),t=.13+.10*g+.09*(f-.5);
      col[q*3]=t*1.18;col[q*3+1]=t*.93;col[q*3+2]=t*.70;H[q]=.28+.3*g+.16*f;
    }
    const r=seeded('mantillo');
    const trozo=(cx,cy,an,l,w,rgb,alto,hoja)=>{
      const R=Math.ceil(l*.5+2),ca=cos(an),sa=sin(an);
      for(let j=-R;j<=R;j++)for(let i=-R;i<=R;i++){
        const a=(i*ca+j*sa)/(l*.5),b=(-i*sa+j*ca)/(w*.5),lim1=hoja?1-a*a:1,d=hoja?abs(b)/(lim1>0?lim1:.0001):max(abs(a),abs(b));
        if(abs(a)>1||d>1)continue;
        const q=(((cy+j|0)%n+n)%n)*n+(((cx+i|0)%n+n)%n),s=hoja?(1-.35*cresta(b,.22)):(.82+.3*azar(floor(b*3+9),cx));
        col[q*3]=rgb[0]*s;col[q*3+1]=rgb[1]*s;col[q*3+2]=rgb[2]*s;H[q]=max(H[q],alto*(1-.4*d*d));
      }
    };
    for(let k=0;k<760;k++){
      const s=r(),t=.17+.23*r();
      if(s<.70)trozo(r()*n,r()*n,r()*7,8+22*r(),4+7*r(),[t*1.25,t*.90,t*.62],.55+.4*r(),false);
      else if(s<.90)trozo(r()*n,r()*n,r()*7,18+24*r(),8+9*r(),r()<.3?[.33,.31,.14]:[.36*(.7+.5*r()),.23*(.7+.5*r()),.11],.8,true);
      else trozo(r()*n,r()*n,r()*7,4+7*r(),4+6*r(),[t*1.5,t*1.45,t*1.35],.8,true);
    }
    for(let q=0;q<n*n;q++){for(let k=0;k<3;k++)c[q*4+k]=255*lim(pow(col[q*3+k],.62));c[q*4+3]=255}
    suelo={n,c,normal:relieve(H,n,n,4.5,0)};
  }
  return {map:textura(suelo.c,suelo.n,suelo.n,true,true,ani),normalMap:textura(suelo.normal,suelo.n,suelo.n,false,true,ani)};
}
