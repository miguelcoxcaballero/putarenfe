// Movimiento de los viajeros. No hay ficheros de captura: cada gesto es una función
// que coloca pelvis, tronco, manos y pies, resuelve brazos y piernas por cinemática
// inversa con las medidas de CADA cuerpo y hornea los huesos en una textura.
// Así el pie de apoyo no patina, da igual que quien ande sea un niño o un gigante.
// Ejes: +Y arriba, +Z hacia donde mira, +X su izquierda. Metros y radianes.

const {sin,cos,PI,sqrt,min,max,abs,acos,hypot,atan2}=Math,TAU=PI*2,G=PI/180;
export const HUESOS=['cadera','lumbar','pecho','cuello','cabeza','clavI','brazoI','antebrazoI','manoI','dedosI',
  'clavD','brazoD','antebrazoD','manoD','dedosD','musloI','piernaI','pieI','puntaI','musloD','piernaD','pieD','puntaD',
  'maleta','objeto','mochila','bolso','base'];
export const PADRE=[-1,0,1,2,3,2,5,6,7,8,2,10,11,12,13,0,15,16,17,0,19,20,21];
const I=Object.fromEntries(HUESOS.map((n,i)=>[n,i]));
export const NH=HUESOS.length,CUERPO=23,COLUMNAS=NH*2;

const fijar=(x,a,b)=>x<a?a:x>b?b:x;
const suave=(a,b,x)=>{const t=fijar((x-a)/(b-a),0,1);return t*t*(3-2*t)};
const mezcla=(a,b,t)=>a+(b-a)*t;
const V=(x,y,z)=>[x,y,z],mas=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k],menos=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const cruz=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const punto=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],largo=a=>hypot(a[0],a[1],a[2]);
const uni=a=>{const l=largo(a)||1;return [a[0]/l,a[1]/l,a[2]/l]};
// Cuaterniones [x,y,z,w].
const qy=(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],
  a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]];
const inv=q=>[-q[0],-q[1],-q[2],q[3]];
const eje=(x,y,z,a)=>{const s=sin(a/2);return [x*s,y*s,z*s,cos(a/2)]};
const rx=a=>eje(1,0,0,a),ry=a=>eje(0,1,0,a),rz=a=>eje(0,0,1,a);
const rot=(q,v)=>{const t=cruz(q,v),u=[t[0]+q[3]*v[0],t[1]+q[3]*v[1],t[2]+q[3]*v[2]],w=cruz(q,u);return [v[0]+2*w[0],v[1]+2*w[1],v[2]+2*w[2]]};
const ZERO=[0,0,0,1];
const inter=(a,b,t)=>{let d=a[0]*b[0]+a[1]*b[1]+a[2]*b[2]+a[3]*b[3];const s=d<0?-1:1;const q=[0,1,2,3].map(i=>a[i]*(1-t)+b[i]*t*s);const l=hypot(...q);return q.map(x=>x/l)};
// Giro que lleva el par (dirección, apoyo) de reposo al par pedido.
function marco(d,p){const y=uni(d),x=uni(cruz(y,p)),z=cruz(x,y);return [x,y,z]}
function giroMarcos(a,b){
  const m=[];for(let i=0;i<3;i++)for(let j=0;j<3;j++)m.push(b[0][i]*a[0][j]+b[1][i]*a[1][j]+b[2][i]*a[2][j]);
  const t=m[0]+m[4]+m[8];let q;
  if(t>0){const s=sqrt(t+1)*2;q=[(m[7]-m[5])/s,(m[2]-m[6])/s,(m[3]-m[1])/s,s/4]}
  else if(m[0]>m[4]&&m[0]>m[8]){const s=sqrt(1+m[0]-m[4]-m[8])*2;q=[s/4,(m[1]+m[3])/s,(m[2]+m[6])/s,(m[7]-m[5])/s]}
  else if(m[4]>m[8]){const s=sqrt(1+m[4]-m[0]-m[8])*2;q=[(m[1]+m[3])/s,s/4,(m[5]+m[7])/s,(m[2]-m[6])/s]}
  else{const s=sqrt(1+m[8]-m[0]-m[4])*2;q=[(m[2]+m[6])/s,(m[5]+m[7])/s,s/4,(m[3]-m[1])/s]}
  return q;
}

// Medidas que usan los gestos.
export function medir(J,fin){
  const j=i=>[J[i*3],J[i*3+1],J[i*3+2]];
  const c={J:HUESOS.slice(0,CUERPO).map((_,i)=>j(i)),fin};
  const L=(a,b)=>largo(menos(c.J[I[a]],c.J[I[b]]));
  c.pierna=L('musloI','piernaI')+L('piernaI','pieI');
  c.tibia=L('piernaI','pieI');c.femur=L('musloI','piernaI');
  c.brazo=L('brazoI','antebrazoI')+L('antebrazoI','manoI');
  c.alto=fin[1];c.k=c.alto/1.74;c.kp=c.pierna/.83;
  c.hombro=c.J[I.brazoI][1];c.ancho=c.J[I.brazoI][0];
  c.cad=c.J[I.musloI][0];
  c.pie0=c.J[I.pieI];c.bola=c.J[I.puntaI];
  c.talon=[c.pie0[0],0,c.pie0[2]-.052*c.kp];
  c.bolaS=[c.pie0[0],0,c.bola[2]+.012];
  // Dedos y palma de reposo: la palma mira hacia el muslo.
  for(const [l,s] of [['I',1],['D',-1]]){
    const h=c.J[I['mano'+l]],d=c.J[I['dedos'+l]],f=uni(menos(d,h));
    c['dir'+l]=f;let p=[-s,0,-.25];p=uni(mas(p,f,-punto(p,f)));c['pal'+l]=p;
    c['pal_'+l]=mas(d,p,.028);           // centro del hueco de la mano
    const t=l==='I'?fin.slice(3,6):fin.slice(6,9);c['df'+l]=uni(menos(t,d));
  }
  return c;
}

// Postura en construcción: giros locales y raíz; luego se resuelven brazos y piernas.
class Postura{
  constructor(c){this.c=c;this.R=Array.from({length:CUERPO},()=>ZERO);this.raiz=[0,0,0];this.G=[];this.P=[];this.ob={}}
  giro(n,q){this.R[I[n]]=q;return this}
  mundo(hasta=CUERPO){
    const {c,R,G:g,P}=this;
    for(let i=0;i<hasta;i++){
      const p=PADRE[i];
      if(p<0){g[0]=R[0];P[0]=mas(c.J[0],this.raiz);continue}
      g[i]=qy(g[p],R[i]);P[i]=mas(P[p],rot(g[p],menos(c.J[i],c.J[p])));
    }
    return this;
  }
  tronco(){return this.mundo(CUERPO)}
  // Dos huesos hasta `meta`; `polo` indica hacia dónde se dobla la articulación.
  miembro(a,b,e,meta,polo){
    const {c,G:g,P}=this,A=P[a],l1=largo(menos(c.J[b],c.J[a])),l2=largo(menos(c.J[e],c.J[b]));
    let d=menos(meta,A),D=largo(d);const tope=(l1+l2)*.9985;
    if(D>tope){d=d.map(x=>x*tope/D);D=tope}
    D=max(D,abs(l1-l2)+.02);
    const u=uni(d);let p=uni(mas(polo,u,-punto(polo,u)));
    const x=(l1*l1-l2*l2+D*D)/(2*D),h=sqrt(max(0,l1*l1-x*x));
    const K=mas(mas(A,u,x),p,h),E=mas(A,u,D);
    const r1=menos(c.J[b],c.J[a]),r2=menos(c.J[e],c.J[b]);
    // El plano de reposo del miembro mira al mismo lado que el polo.
    const pr=polo._r||[0,0,1];
    const g1=giroMarcos(marco(r1,pr),marco(menos(K,A),p)),g2=giroMarcos(marco(r2,pr),marco(menos(E,K),p));
    this.R[a]=qy(inv(g[PADRE[a]]),g1);g[a]=g1;P[b]=K;
    this.R[b]=qy(inv(g1),g2);g[b]=g2;P[e]=E;
    return this;
  }
  pierna(l,meta,qPie,puntaExtra=0,abre=0){
    const s=l==='I'?1:-1,a=I['muslo'+l],b=I['pierna'+l],e=I['pie'+l];
    const polo=rot(qPie.length?ry(s*abre):ZERO,rot(ry(atan2(rot(this.G[0],[0,0,1])[0],rot(this.G[0],[0,0,1])[2])*.6),[s*.06,0,1]));
    this.miembro(a,b,e,meta,polo);
    this.R[e]=qy(inv(this.G[b]),qPie);this.G[e]=qPie;
    this.R[e+1]=rx(-puntaExtra);this.G[e+1]=qy(qPie,this.R[e+1]);
    this.P[e+1]=mas(this.P[e],rot(qPie,menos(this.c.J[e+1],this.c.J[e])));
    return this;
  }
  // Lleva el hueco de la palma a `meta`, con los dedos hacia `dedos` y la palma hacia `palma`.
  mano(l,meta,dedos,palma,cierre=.6,codo=null,soloMuneca=false){
    const s=l==='I'?1:-1,c=this.c,a=I['brazo'+l],b=I['antebrazo'+l],e=I['mano'+l];
    const qm=giroMarcos(marco(c['dir'+l],c['pal'+l]),marco(dedos,palma));
    const w=soloMuneca?meta:menos(meta,rot(qm,menos(c['pal_'+l],c.J[e])));
    const polo=codo||[s*.55,-.35,-1];
    const po=polo.slice();po._r=[0,0,-1];
    this.miembro(a,b,e,w,po);
    // La mitad del giro de la muñeca la hace el antebrazo.
    const rel=qy(inv(this.G[b]),qm),ax=uni(menos(c.J[e],c.J[b]));
    const pr=rel[0]*ax[0]+rel[1]*ax[1]+rel[2]*ax[2];
    let tw=[ax[0]*pr,ax[1]*pr,ax[2]*pr,rel[3]];const n=hypot(...tw)||1;tw=tw.map(x=>x/n);
    const med=inter(ZERO,tw[3]<0?tw.map(x=>-x):tw,.55);
    this.R[b]=qy(this.R[b],med);this.G[b]=qy(this.G[b],med);
    this.R[e]=qy(inv(this.G[b]),qm);this.G[e]=qm;
    return this.cerrar(l,cierre);
  }
  cerrar(l,k){
    const c=this.c,e=I['mano'+l],x=uni(cruz(c['df'+l],c['pal'+l]));
    this.R[e+1]=eje(...x,k*1.75);this.G[e+1]=qy(this.G[e],this.R[e+1]);
    this.P[e+1]=mas(this.P[e],rot(this.G[e],menos(c.J[e+1],c.J[e])));
    return this;
  }
  // Brazo colgando con giros directos: balanceo, separación, codo.
  colgar(l,vaiven,separa=0,codo=.12,cierre=.28,dentro=0){
    const s=l==='I'?1:-1,a=I['brazo'+l];
    this.R[a]=qy(rz(s*separa),qy(rx(-vaiven),ry(-s*dentro)));
    this.R[a+1]=qy(rx(-codo),rz(-s*codo*.12));
    this.R[a+2]=rx(-codo*.12);
    for(let i=a;i<a+3;i++){this.G[i]=qy(this.G[PADRE[i]],this.R[i]);this.P[i]=mas(this.P[PADRE[i]],rot(this.G[PADRE[i]],menos(this.c.J[i],this.c.J[PADRE[i]])))}
    return this.cerrar(l,cierre);
  }
  palma(l){const e=I['mano'+l];return mas(this.P[e],rot(this.G[e],menos(this.c['pal_'+l],this.c.J[e])))}
  objeto(n,p,q,k=1){this.ob[n]=[p,q,k];return this}
}

// --- gestos ------------------------------------------------------------------
const PIES=(p,c,{sep=1,abre=.16,dz=[0,0],peso=0}={})=>{
  // Los dos pies plantados; peso>0 descansa en la izquierda y relaja la derecha.
  for(const [l,s] of [['I',1],['D',-1]]){
    const x=s*c.pie0[0]*sep,rel=max(0,-s*peso);
    p.pierna(l,[x+s*.012*rel,c.pie0[1],c.pie0[2]+(l==='I'?dz[0]:dz[1])+.035*rel],ry(s*(abre+.10*rel)),0,abre);
  }
};
function deReposo(c,t,{peso=0,lean=0,mira=[0,0],resp=1,enc=0,baja=0}={}){
  const p=new Postura(c),r=sin(t*TAU*2)*.5+.5;
  p.raiz=[.034*c.k*peso,-(.010+.006*abs(peso)+baja)*c.k,-.004-lean*.08];
  p.giro('cadera',qy(rz(-.055*peso),qy(ry(.05*peso),rx(-.01))));
  p.giro('lumbar',qy(rz(.075*peso),rx(.015+lean*.5+enc*.4)));
  p.giro('pecho',qy(rz(.022*peso),rx(-.012*r*resp+lean*.5+enc*.6)));
  p.giro('clavI',rz(.018*r*resp-.02*peso));p.giro('clavD',rz(-.018*r*resp-.02*peso));
  p.giro('cuello',qy(ry(mira[0]*.4),rx(mira[1]*.35-lean*.3)));
  p.giro('cabeza',qy(ry(mira[0]*.6),qy(rx(mira[1]*.65-lean*.4),rz(-.05*peso))));
  return p.tronco();
}
// Curva periódica suave a partir de unos pocos valores.
const lazo=(t,v)=>{const n=v.length,x=((t%1)+1)%1*n,i=Math.floor(x),f=x-i;const a=v[i%n],b=v[(i+1)%n],k=f*f*(3-2*f);
  return Array.isArray(a)?a.map((q,j)=>mezcla(q,b[j],k)):mezcla(a,b,k)};

function esperar(c,t){
  const w=lazo(t,[.9,1,.2,-.9,-1,-.1]);
  const p=deReposo(c,t,{peso:w,mira:[lazo(t,[.25,.45,-.1,-.4,-.15,0]),lazo(t,[.02,.05,-.03,.04,0,.02])]});
  p.colgar('I',.02+.03*w,.02,.20,.42,.15);p.colgar('D',.05-.03*w,.02,.24,.42,.15);
  PIES(p,c,{peso:w});return p;
}
function brazosCruzados(c,t){
  const w=lazo(t,[-.8,-.9,.3,.8,.7,-.3]);
  const p=deReposo(c,t,{peso:w,lean:-.02,mira:[lazo(t,[-.3,-.1,.35,.5,.1,-.2]),lazo(t,[0,.05,0,-.05,.02,0])]});
  const y=c.hombro-.235*c.k,z=c.J[2][2]+.175*c.k+c.busto,x=.075*c.k;
  p.mano('I',[-x-.04*c.k,y+.018,z],[-1,.10,-.10],[0,-.15,-1],.35,[.8,-1,.2]);
  p.mano('D',[x+.05*c.k,y-.022,z+.03],[1,.14,-.16],[0,-.1,-1],.35,[-.8,-1,.2]);
  PIES(p,c,{peso:w,sep:1.05});return p;
}
function bolsillos(c,t){
  const w=lazo(t,[1,.8,-.2,-.9,-.6,.5]);
  const p=deReposo(c,t,{peso:w,mira:[lazo(t,[0,-.45,-.5,.1,.4,.2]),lazo(t,[.05,0,.04,.08,0,.02])]});
  for(const [l,s] of [['I',1],['D',-1]])p.mano(l,[s*(c.cad+.075*c.k)+.034*w*c.k,c.J[0][1]-.015,c.J[0][2]+.075*c.k],[-s*.22,-1,.30],[-s,-.05,-.35],.25,[s*.9,-.1,-.8]);
  PIES(p,c,{peso:w});return p;
}
function movil(c,t){
  const w=lazo(t,[.7,.8,.75,.1,-.6,-.2]),d=lazo(t,[0,0,1,1,0,1])*.02;
  const p=deReposo(c,t,{peso:w,mira:[-.06,.50+d],lean:.03});
  const m=[-.045*c.k+.02*w,c.hombro-.19*c.k+d*.2,c.J[2][2]+.30*c.k];
  p.mano('D',m,uni([.35,.72,.42]),uni([.25,.35,-.85]),.42,[-.75,-1,-.25]);
  p.objeto('objeto',mas(m,uni([.25,.35,-.85]),.004),giroMarcos([[1,0,0],[0,1,0],[0,0,1]],marco(uni([.10,.86,.48]),uni([.05,.42,-.9]))));
  p.mano('I',mas(m,[.055*c.k,-.045,-.012]),uni([-.75,.5,.4]),uni([.1,.75,-.6]),.45,[.75,-1,-.2]);
  PIES(p,c,{peso:w});return p;
}
function panel(c,t){
  const w=lazo(t,[-.8,-.8,-.9,-.2,.6,.4]);
  const p=deReposo(c,t,{peso:w,lean:-.05,mira:[lazo(t,[-.12,-.05,.10,.16,.05,-.1]),lazo(t,[-.34,-.36,-.38,-.33,-.30,-.34])]});
  p.mano('I',[c.cad+.105*c.k+.034*w*c.k,c.J[0][1]+.085*c.k,c.J[0][2]+.04],[-.55,-.35,.8],[-.75,-.6,-.1],.35,[1,.1,-.7]);
  p.colgar('D',.06,.03,.25,.4,.1);
  PIES(p,c,{peso:w,sep:1.06});return p;
}
function hablar(c,t){
  const w=lazo(t,[.6,.7,.2,-.5,-.6,0]),g=lazo(t,[0,.8,1,.35,.9,.1]),h=lazo(t+.12,[.1,1,.4,.9,.2,0]);
  const p=deReposo(c,t,{peso:w,mira:[lazo(t,[.05,-.15,.1,.2,-.05,0]),lazo(t,[.03,-.03,.06,-.02,.06,.03])],lean:.02+.02*g});
  const y=c.hombro-.36*c.k,z=c.J[2][2]+.25*c.k;
  p.mano('D',[-.17*c.k-.05*h,y+.13*g*c.k,z+.05*h],uni([.25+.3*h,.35+.4*g,.9]),uni([.55,.62,-.1]),.22+.15*(1-g),[-.9,-1,-.3]);
  p.mano('I',[.18*c.k+.04*g,y+.09*h*c.k-.02,z-.02+.04*g],uni([-.35,.25+.4*h,.9]),uni([-.6,.62,-.1]),.25,[.9,-1,-.3]);
  PIES(p,c,{peso:w});return p;
}
function escuchar(c,t){
  const w=lazo(t,[-1,-.9,-.8,-.9,.5,.3]),n=max(0,sin(t*TAU*6))*(suave(.2,.25,t)-suave(.45,.5,t)+suave(.7,.74,t)-suave(.85,.9,t));
  const p=deReposo(c,t,{peso:w,mira:[lazo(t,[.05,.1,0,-.1,.05,.02]),.04+.10*n]});
  p.colgar('I',.02,.02,.2,.4,.15);
  p.mano('D',[-.02*c.k,c.J[0][1]+.10*c.k,c.J[0][2]+.17*c.k+c.busto*.6],[.9,-.25,.25],[.1,-.1,-1],.45,[-1,-.6,-.4]);
  PIES(p,c,{peso:w});return p;
}
function saludar(c,t){
  const o=sin(t*TAU*3);
  const p=deReposo(c,t,{peso:.6,mira:[0,-.06],lean:.02});
  p.mano('D',[-(c.ancho+.12*c.k)-.07*o*c.k,c.alto+.01*c.k,c.J[2][2]+.12*c.k],uni([-.32*o+.05,1,.02]),[0,.05,1],.06,[-1,-.55,.15]);
  p.colgar('I',.05,.03,.25,.35,.1);PIES(p,c,{peso:.6});return p;
}
function abrazo(c,t){
  const m=sin(t*TAU)*.5,p=deReposo(c,t,{peso:.35*m,lean:.13,mira:[.42,.10]});
  const y=c.hombro-.06*c.k,z=c.J[2][2]+.33*c.k;
  p.mano('D',[.06*c.k,y-.13*c.k+.01*m,z+.05],[.92,-.20,-.10],[-.08,0,-1],.12,[-1,-.45,.35]);
  p.mano('I',[-.05*c.k,y+.02*c.k,z+.07],[-.9,.28,-.12],[.1,0,-1],.12,[1,-.25,.35]);
  PIES(p,c,{peso:.35*m,dz:[.10,-.05]});return p;
}
function vigilar(c,t){
  const w=lazo(t,[.25,.3,0,-.3,-.2,0]);
  const p=deReposo(c,t,{peso:w,lean:-.02,mira:[lazo(t,[-.7,-.75,0,.75,.7,.05]),0]});
  const y=c.J[0][1]+.005,z=c.J[0][2]+.165*c.k+c.busto*.4;
  p.mano('D',[-.012,y,z],[.72,-.68,.12],[.2,.1,-1],.35,[-1,-.3,-.45]);
  p.mano('I',[.018,y+.018,z+.032],[-.70,-.70,.05],[-.2,.1,-1],.42,[1,-.3,-.45]);
  PIES(p,c,{peso:w,sep:1.5,abre:.24});return p;
}
function indicar(c,t){
  const g=suave(0,.18,t)-suave(.78,.98,t),o=sin(t*TAU*3)*.02*g;
  const p=deReposo(c,t,{peso:-.5,mira:[mezcla(.1,-.55,g*(t<.45?1:.4)),0],lean:.02*g});
  const a=[-.30*c.k,c.J[0][1]+.02,c.J[0][2]+.10*c.k],b=[-.52*c.k,c.hombro+.03+o,c.J[2][2]+.40*c.k];
  p.mano('D',a.map((x,i)=>mezcla(x,b[i],g)),uni([mezcla(.1,-.62,g),mezcla(-1,.04,g),mezcla(.25,.72,g)]),uni([mezcla(.9,.35,g),mezcla(-.05,.55,g),mezcla(-.3,.35,g)]),.35-.2*g,[-1,-.8,-.4]);
  p.colgar('I',.06,.03,.3,.35,.1);PIES(p,c,{peso:-.5});return p;
}

// --- sentarse -----------------------------------------------------------------
const ASIENTO=.492;
function base_sentada(c,t,k=1,{lean=0,mira=[0,0],altura=ASIENTO,pies=null,cruce=0}={}){
  const p=new Postura(c),r=sin(t*TAU*2)*.5+.5;
  const y=altura+.083*c.k+.012*c.busto*10,bajo=y-c.J[15][1];
  // k=0 de pie, k=1 sentado: la pelvis baja y va hacia atrás.
  const s=suave(0,1,k),av=sin(PI*fijar(k,0,1));
  p.raiz=[0,mezcla(-.01,bajo,s),mezcla(0,-.30*c.kp,s)];
  const inc=.62*av+lean*s;
  p.giro('cadera',rx(inc*.55-.16*s));
  p.giro('lumbar',rx(inc*.3+.10*s));
  p.giro('pecho',rx(inc*.15+.05*s-.012*r));
  p.giro('cuello',qy(ry(mira[0]*.4),rx(mira[1]*.4-inc*.3+.02*s)));
  p.giro('cabeza',qy(ry(mira[0]*.6),rx(mira[1]*.6-inc*.3)));
  p.tronco();
  return p;
}
function piesSentados(p,c,k=1,{ad=[.06,.10],abre=.18,cuelga=false}={}){
  const colg=c.alto<1.42;
  for(const [i,[l,s]] of [['I',1],['D',-1]].entries()){
    const h=p.P[I['muslo'+l]],z=mezcla(c.pie0[2],colg?h[2]+c.femur*.93+.10:c.pie0[2]+ad[i],k),y=mezcla(c.pie0[1],colg?h[1]-c.tibia*.96:c.pie0[1],k);
    p.pierna(l,[s*(c.pie0[0]*1.05+.015),y,z],qy(ry(s*abre),rx(colg?.35*k:0)),0,abre*1.2);
  }
}
function sentado(c,t){
  const p=base_sentada(c,t,1,{mira:[lazo(t,[.35,.5,.1,-.4,-.5,0]),lazo(t,[.05,0,.08,.02,0,.1])],lean:-.02});
  piesSentados(p,c,1);
  for(const [l,s] of [['I',1],['D',-1]]){
    const r=p.P[I['pierna'+l]],h=p.P[I['muslo'+l]];
    const m=h.map((x,i)=>mezcla(x,r[i],.72));
    p.mano(l,[m[0]-s*.015,m[1]+.092*c.k,m[2]],[-s*.25,-.18,1],[0,-1,-.1],.22,[s*1,-.4,-.7]);
  }
  return p;
}
function movilSentado(c,t){
  const p=base_sentada(c,t,1,{mira:[-.04,.55+.03*sin(t*TAU)],lean:.10});
  piesSentados(p,c,1,{ad:[.02,.16]});
  const m=[-.035*c.k,p.P[2][1]+.075*c.k,p.P[2][2]+.31*c.k];
  p.mano('D',m,uni([.35,.62,.62]),uni([.25,.45,-.8]),.42,[-.8,-1,-.1]);
  p.objeto('objeto',mas(m,uni([.25,.45,-.8]),.004),giroMarcos([[1,0,0],[0,1,0],[0,0,1]],marco(uni([.10,.80,.58]),uni([.05,.52,-.8]))));
  p.mano('I',mas(m,[.055*c.k,-.045,-.012]),uni([-.75,.5,.4]),uni([.1,.75,-.6]),.45,[.8,-1,-.1]);
  return p;
}
function sentarse(c,t){
  const k=t,p=base_sentada(c,.1,k,{mira:[0,.1*sin(PI*k)]});
  piesSentados(p,c,k);
  for(const [l,s] of [['I',1],['D',-1]]){
    const r=p.P[I['pierna'+l]],h=p.P[I['muslo'+l]],m=h.map((x,i)=>mezcla(x,r[i],.72));
    const a=[s*(c.cad+.13*c.k),c.J[0][1]-.02,c.J[0][2]+.05],b=[m[0]-s*.015,m[1]+.092*c.k,m[2]];
    p.mano(l,a.map((x,i)=>mezcla(x,b[i],suave(.15,.8,k))),uni([-s*.2,mezcla(-1,-.18,k),mezcla(.2,1,k)]),uni([-s*(1-k),-k,-.25]),.25,[s*1,-.4,-.7]);
  }
  return p;
}

// --- andar ---------------------------------------------------------------------
// Pie en el marco del cuerpo. S = zancada (dos pasos). El punto de contacto retrocede
// exactamente a S por ciclo: es lo que evita el patinazo.
function pie(c,s,f,o){
  const {S,ap,z0,talon,punta,alza}=o,A=c.pie0,x=s*o.via;
  const enSuelo=u=>{
    const a=u<.16*ap/.62?-talon*(1-suave(0,.16*ap/.62,u)):punta*Math.pow(suave(.52*ap,ap*1.02,u),1.25);
    const zp=z0-S*u;                                   // tobillo si el pie estuviera plano
    const piv=a<0?[0,0,c.talon[2]-A[2]]:[0,0,c.bolaS[2]-A[2]];
    const r=rot(rx(a),[0,A[1]-piv[1],-piv[2]]);
    return [zp+piv[2]+r[2],piv[1]+r[1],a];
  };
  if(f<ap){const [z,y,a]=enSuelo(f);return {p:[x,y,z],a,dedo:max(0,a)*.86}}
  const u=(f-ap)/(1-ap),e=1e-3;
  const A0=enSuelo(ap-1e-6),A1=enSuelo(ap-e),B0=enSuelo(0),B1=enSuelo(e);
  const T=(1-ap)/e,va=[(A0[0]-A1[0])*T,(A0[1]-A1[1])*T],vb=[(B1[0]-B0[0])*T,(B1[1]-B0[1])*T];
  const h=(p0,m0,p1,m1)=>{const t=u,a=t*t,b=a*t;return (2*b-3*a+1)*p0+(b-2*a+t)*m0+(3*a-2*b)*p1+(b-a)*m1};
  const z=h(A0[0],va[0]*.55,B0[0],vb[0]*.35),y=h(A0[1],va[1]*.6,B0[1],vb[1])+alza*sin(PI*Math.pow(u,.8))**2;
  const a=u<.12?mezcla(A0[2],A0[2]*1.12,u/.12):mezcla(A0[2]*1.12,-talon,suave(.12,.88,u));
  return {p:[x,y,z],a,dedo:max(0,A0[2])*.86*(1-suave(0,.25,u))};
}
// Paso de una persona de verdad. Ángulos de muslo y rodilla medidos en marcha normal,
// cada 5 % del ciclo desde que apoya el talón: mandan mientras el pie va por el aire.
const MUSLO=[27,26,23,18,12,6,0,-6,-11,-14,-14,-10,-2,8,17,24,28,30,30,28].map(x=>x*PI/180);
const RODILLA=[5,11,17,18,15,11,7,5,6,10,18,30,43,55,62,60,49,33,16,6].map(x=>x*PI/180);
const curva=(v,f)=>{                                   // Catmull-Rom periódica
  const n=v.length,x=(f%1+1)%1*n,i=Math.floor(x),u=x-i,a=v[(i+n-1)%n],b=v[i%n],c=v[(i+1)%n],d=v[(i+2)%n];
  return b+.5*u*(c-a+u*(2*a-5*b+4*c-d+u*(3*(b-c)+d-a)));
};
function pieReal(c,s,f,o){
  const {S,ap,z0}=o,A=c.pie0,x=s*o.via,w=o.brio,fin=.95*w+.05;
  const gira=(a,atras)=>{const pz=(atras?c.talon[2]:c.bolaS[2])-A[2],r=rot(rx(a),[0,A[1],-pz]);return [pz+r[2],r[1]]};
  const suelo=u=>{
    const a=u<.12?-.33*w*(1-suave(0,.12,u)):u>.34?fin*Math.pow((u-.34)/(ap-.34),2.7):0,[dz,y]=gira(a,a<0);
    return [z0-S*u+dz,y,a];
  };
  if(f<ap){const [z,y,a]=suelo(f);return {p:[x,y,z],a,dedo:max(0,a)*.84}}
  // En el aire: tobillo según muslo y rodilla, llevado a casar con los dos apoyos.
  const aire=g=>{const m=curva(MUSLO,g)*w,r=curva(RODILLA,g)*mezcla(1,w,.6);
    return [c.femur*sin(m)+c.tibia*sin(m-r),-c.femur*cos(m)-c.tibia*cos(m-r)]};
  const u=(f-ap)/(1-ap),e=.004,A0=suelo(ap-1e-6),A1=suelo(ap-e),B0=suelo(0),B1=suelo(e),a0=aire(ap),a1=aire(ap-e),b0=aire(1),b1=aire(1+e),q=[0,0];
  for(let i=0;i<2;i++){
    // La corrección sale y llega con la velocidad del pie apoyado: ni tirón ni patinazo.
    const p0=A0[i]-a0[i],p1=B0[i]-b0[i],T=(1-ap)/e,m0=(p0-(A1[i]-a1[i]))*T*.5,m1=((B1[i]-b1[i])-p1)*T*.5,t2=u*u,t3=t2*u;
    q[i]=aire(f)[i]+(2*t3-3*t2+1)*p0+(t3-2*t2+u)*m0+(3*t2-2*t3)*p1+(t3-t2)*m1;
  }
  const g=A0[2],a=u<.14?mezcla(g,g*1.14,sin(u/.14*PI/2)):u<.60?mezcla(g*1.14,-.02,suave(.14,.60,u)):mezcla(-.02,-.33*w,suave(.60,.95,u));
  return {p:[x,max(q[1]+.036*w*sin(PI*fijar(u/.6,0,1))**2,A[1]+.012+.03*w*sin(PI*fijar((u-.5)/.5,0,1))),q[0]],a,dedo:max(0,g)*.84*(1-suave(0,.22,u))};
}
function andando(c,t,o){
  const ciclo=TAU*t;
  const real=!o.talon;
  o={ap:.61,via:.046*c.k+c.busto*.12,z0:0,lean:.010,baja:.017,bote:.018,balanceo:.30,codo:.20,mira:[0,.03],brio:1,...o};
  o.z0=real?c.pie0[2]+o.S*.238:c.pie0[2]+o.S*(o.ap*.5)-.02*c.kp+(o.adelanta||0);
  const p=new Postura(c);
  const P=real?pieReal:pie,L=P(c,1,t%1,o),D=P(c,-1,(t+.5)%1,o);
  // Pelvis: bote dos veces por ciclo, vaivén hacia la pierna de apoyo, giro y caída.
  const med=t-.30,ap=o.ap;
  p.raiz=[.017*c.k*cos(TAU*(t-.31)),(-o.baja+o.bote*cos(2*TAU*med))*c.kp,o.lean*.10];
  const gp=.085*o.S*cos(ciclo),caida=.045*cos(TAU*(t-.20));
  p.giro('cadera',qy(ry(-gp),qy(rz(-caida),rx(o.lean*.3+.02))));
  const cad=o.raizY||0;p.raiz[1]+=cad;
  // Alcance: si una pierna no llega, la pelvis baja lo justo.
  p.mundo(1);
  for(const [q,l] of [[L,'I'],[D,'D']]){
    const h=mas(p.P[0],rot(p.G[0],menos(c.J[I['muslo'+l]],c.J[0]))),d=hypot(h[0]-q.p[0],h[2]-q.p[2]),r=c.pierna*.9965;
    const tope=q.p[1]+sqrt(max(.01,r*r-d*d));if(h[1]>tope)p.raiz[1]-=h[1]-tope;
  }
  const gt=1.75*gp*(o.torso??1);
  p.giro('lumbar',qy(ry(gt*.45),qy(rz(caida*.75),rx(o.lean*.35))));
  p.giro('pecho',qy(ry(gt*.55),qy(rz(caida*.35),rx(o.lean*.35+.006*cos(2*ciclo)))));
  p.giro('cuello',qy(ry((gp-gt)*.45+o.mira[0]*.4),rx(o.mira[1]*.4-o.lean*.35)));
  p.giro('cabeza',qy(ry((gp-gt)*.5+o.mira[0]*.6),rx(o.mira[1]*.6-o.lean*.35-.010*cos(2*ciclo+.6))));
  p.tronco();
  p.pierna('I',L.p,qy(ry(.09),rx(L.a)),L.dedo,.06);p.pierna('D',D.p,qy(ry(-.09),rx(D.a)),D.dedo,.06);
  // Brazos: contrarios a la pierna de su lado.
  for(const [l,s] of [['I',-1],['D',1]]){
    if(o.sin===l||o.sin==='ID')continue;
    const v=s*cos(ciclo-.12)*o.balanceo,w=s*cos(ciclo-.55);      // el antebrazo llega un poco después
    if(real)p.colgar(l,v-.02,.02+c.busto*.25,o.codo+.55*o.balanceo*(1+w),.40,.12);
    else p.colgar(l,v*(v>0?1:.72)+.03,.015+c.busto*.25,o.codo+max(0,v)*.55,.40,.12);
  }
  p.L=L;p.D=D;return p;
}
const zancada=(c,S)=>S*c.kp;
const andar=(c,t)=>andando(c,t,{S:zancada(c,1.30)});
const pasear=(c,t)=>andando(c,t,{S:zancada(c,1.06),brio:.84,ap:.63,balanceo:.19,bote:.014,baja:.014,lean:.012,codo:.18,mira:[.12*sin(TAU*t),.02]});
const correr=(c,t)=>{
  const o={S:zancada(c,2.35),ap:.35,talon:.10,punta:.80,alza:.20*c.kp,lean:.20,baja:.055,bote:-.034,balanceo:.85,codo:1.45,via:.035*c.k+c.busto*.1,torso:1.1,adelanta:-.02};
  return andando(c,t,o);
};

// Maleta de cabina: el tirador (0,98 m) va de la mano a las ruedas, siempre en el suelo.
export const TIRADOR=.985;
function atarMaleta(p,c,m,gx=0){
  const L=TIRADOR,r=.045,h=min(m[1]-r,L*.999),d=sqrt(max(0,L*L-h*h));
  // Eje local -Y: del asa a las ruedas; +Z local: frente de la maleta.
  const y=uni([0,h,d]);
  p.objeto('maleta',m,giroMarcos([[1,0,0],[0,1,0],[0,0,1]],marco(y,uni([0,-d,h]))).map(x=>x));
}
function andarMaleta(c,t){
  const p=andando(c,t,{S:zancada(c,1.25),sin:'D',balanceo:.27,brio:.97});
  const y=min(c.J[13][1]-.025,.90*c.k),b=p.raiz[1]+.02;
  const m=[-(c.ancho+.10*c.k),y+b*.6,-.20*c.k+.012*sin(TAU*2*t)];
  p.mano('D',m,uni([.12,-.80,-.55]),uni([.95,-.05,.30]),.92,[-.6,-.1,-1]);
  atarMaleta(p,c,m);return p;
}
function correrMaleta(c,t){
  const p=andando(c,t,{S:zancada(c,2.05),ap:.38,talon:.12,punta:.8,alza:.15*c.kp,lean:.18,baja:.05,bote:-.028,balanceo:.8,codo:1.35,via:.04*c.k,sin:'D'});
  const m=[-(c.ancho+.12*c.k),min(c.J[13][1],.9*c.k)+p.raiz[1]*.5,-.26*c.k+.03*sin(TAU*2*t)];
  p.mano('D',m,uni([.12,-.75,-.62]),uni([.95,-.05,.30]),.92,[-.6,-.1,-1]);
  atarMaleta(p,c,m);return p;
}
function esperarMaleta(c,t){
  const w=lazo(t,[-.7,-.9,-.5,.6,.8,0]);
  const p=deReposo(c,t,{peso:w,mira:[lazo(t,[.4,.5,-.1,-.5,-.2,.1]),lazo(t,[.02,0,.06,0,-.05,.02])]});
  const m=[-(c.ancho+.13*c.k),TIRADOR+.045,.04];
  p.mano('D',[m[0],min(m[1]+.012,c.hombro-.12),m[2]],uni([.25,-.35,.9]),uni([.1,-1,-.25]),.75,[-1,-.3,-.7]);
  p.colgar('I',.03,.02,.22,.42,.15);
  p.objeto('maleta',m,ZERO);PIES(p,c,{peso:w});return p;
}
function carrito(c,t){
  const p=andando(c,t,{S:zancada(c,1.14),sin:'ID',lean:.07,torso:.45,brio:.9});
  for(const [l,s] of [['I',1],['D',-1]])p.mano(l,[s*.19,1.02,.42+.02],uni([-s*.15,-.15,1]),uni([0,-1,-.1]),.85,[s,-.8,-.5]);
  p.objeto('base',[0,0,.42],ZERO);return p;
}
function escalera(c,t){
  const w=lazo(t,[.3,.35,.4,.3,.2,.25]);
  const p=deReposo(c,t,{peso:w,mira:[lazo(t,[.1,.35,.3,-.2,-.3,0]),lazo(t,[-.05,0,-.08,-.1,0,-.05])]});
  p.mano('D',[-(c.ancho+.16*c.k),1.10,.20*c.k],uni([.1,.15,1]),uni([.25,-1,0]),.35,[-1,-.4,-.7]);
  p.colgar('I',.04,.02,.25,.4,.12);PIES(p,c,{peso:w,dz:[.03,-.03]});return p;
}

// --- bastón ---------------------------------------------------------------------
function conBaston(p,c,punta,mano){
  const L=.80*c.k+.05,y=uni(menos(mano,punta));
  p.mano('D',mano,uni([.20,-.30,.93]),uni([.05,-1,-.2]),.85,[-.8,-.2,-1]);
  p.objeto('objeto',mano,giroMarcos([[1,0,0],[0,1,0],[0,0,1]],marco(y,[0,0,1])),L/.85);
}
function bastonAndar(c,t){
  const S=zancada(c,.86),p=andando(c,t,{S,ap:.68,talon:.16,punta:.40,alza:.008,lean:.20,baja:.028,bote:.008,balanceo:.20,codo:.45,sin:'D',mira:[0,.10],via:.065*c.k+c.busto*.1});
  // La contera acompaña al pie contrario (izquierdo) y tampoco patina.
  const f=(t+.02)%1,ap=.66;let z,y=.0;
  const z0=.40*c.k;
  if(f<ap)z=z0-S*f;else{const u=(f-ap)/(1-ap);z=mezcla(z0-S*ap,z0,suave(0,1,u));y=.045*sin(PI*u)}
  const L=.80*c.k+.05,x=-(c.ancho+.085*c.k),q=[x-.02,y,z];
  const hz=.17*c.k+(z-.12)*.42,h=sqrt(max(.2,L*L-(z-hz)**2));
  conBaston(p,c,q,[x,y+h,hz]);return p;
}
function bastonEsperar(c,t){
  const w=lazo(t,[-.5,-.6,-.4,0,.3,-.1]);
  const p=deReposo(c,t,{peso:w,lean:.14,mira:[lazo(t,[.3,.4,0,-.4,-.3,0]),.02]});
  const L=.80*c.k+.05,x=-(c.ancho+.06*c.k);
  conBaston(p,c,[x-.03,0,.23*c.k],[x,L-.002,.19*c.k]);
  p.colgar('I',.10,.02,.45,.4,.12);PIES(p,c,{peso:w,sep:1.1});return p;
}

// --- silla de ruedas --------------------------------------------------------------
const RUEDA=.305;
function enSilla(c,t,lean,mira){
  const p=base_sentada(c,t,1,{altura:.50,lean,mira});
  p.raiz[2]=-.02;p.tronco();
  const colg=c.alto<1.3;
  for(const [l,s] of [['I',1],['D',-1]])p.pierna(l,[s*.095,c.pie0[1]+.135,p.P[I['muslo'+l]][2]+c.femur*.90+.14],rx(-.12),0,.05);
  p.objeto('base',[0,0,p.P[0][2]],ZERO);return p;
}
function rodar(c,t){
  const e=t<.45?suave(0,.45,t):1-suave(.45,1,t);           // empuje y recobro
  const p=enSilla(c,t,.06+.12*e,[0,.02-.05*e]);
  const a=mezcla(-.55,.75,e),r=t<.45?0:.055*sin(PI*(t-.45)/.55),z0=p.P[0][2]+.01;
  for(const [l,s] of [['I',1],['D',-1]]){
    const m=[s*(.295+r*.5),RUEDA+(RUEDA-.012+r)*cos(a),z0+(RUEDA-.012+r)*sin(a)];
    p.mano(l,m,uni([-s*.15,-sin(a)*.9-.35,cos(a)]),uni([-s*.75,-.6*cos(a),-.6*sin(a)]),t<.45?.7:.35,[s*.9,.25,-1]);
  }
  return p;
}
function rodarParado(c,t){
  const p=enSilla(c,t,.0,[lazo(t,[.4,.5,.1,-.4,-.5,0]),lazo(t,[0,-.08,-.1,0,.05,.02])]);
  for(const [l,s] of [['I',1],['D',-1]]){
    const r=p.P[I['pierna'+l]],h=p.P[I['muslo'+l]],m=h.map((x,i)=>mezcla(x,r[i],.62));
    p.mano(l,[m[0]-s*.045,m[1]+.095*c.k,m[2]],[-s*.55,-.12,1],[0,-1,-.1],.25,[s*1,-.2,-.7]);
  }
  return p;
}

// nombre, función, fotogramas, segundos por vuelta (0 = lo marca la velocidad), zancada
const D=(nombre,fn,n,seg,S=0,una=false)=>({nombre,fn,n,seg,S,una});
export const GESTOS=[
  D('inspeccion',inspeccion,48,8.65),D('bulto',bulto,20,1.1,0,true),
  D('esperar',esperar,44,7.4),D('bolsillos',bolsillos,44,8.1),D('cruzados',brazosCruzados,44,7.8),D('movil',movil,40,7.1),
  D('panel',panel,44,7.6),D('hablar',hablar,48,5.6),D('escuchar',escuchar,48,6.4),D('saludar',saludar,36,2.4),
  D('abrazo',abrazo,24,3.4),D('vigilar',vigilar,44,9.5),D('indicar',indicar,40,4.2),D('sentado',sentado,44,8.4),
  D('movilSentado',movilSentado,24,6.2),D('sentarse',sentarse,16,1.35,0,true),D('esperarMaleta',esperarMaleta,44,7.7),
  D('escalera',escalera,40,7),D('andar',andar,32,0,1.30),D('pasear',pasear,32,0,1.06),D('andarMaleta',andarMaleta,32,0,1.25),
  D('correr',correr,24,0,2.35),D('correrMaleta',correrMaleta,24,0,2.05),D('carrito',carrito,32,0,1.14),
  D('bastonAndar',bastonAndar,32,0,.86),D('bastonEsperar',bastonEsperar,40,8.2),D('rodar',rodar,32,0,1.05),D('rodarParado',rodarParado,40,8.6),
  D('escanear',escanear,48,4.4)
];
{let f=0;for(const g of GESTOS){g.fila=f;f+=g.n}}
export const FILAS=GESTOS.at(-1).fila+GESTOS.at(-1).n;
export const GESTO=Object.fromEntries(GESTOS.map(g=>[g.nombre,g]));

export function posturaDe(c,nombre,t){const g=GESTO[nombre];return completar(g.fn(c,t),c)}
function completar(p,c){
  const kq=c.k;
  // Mochila y bolso: siguen al pecho, con el tamaño de cada espalda.
  const pe=p.P[2],g=p.G[2],k=c.alto<1.45?.74:mezcla(1,c.k,.6);
  if(!p.ob.mochila)p.objeto('mochila',mas(pe,rot(g,[0,.085*c.k,-c.espalda])),g,k);
  if(!p.ob.bolso){const cd=p.G[0];p.objeto('bolso',mas(p.P[0],rot(cd,[c.flanco,.02*c.k,.0])),qy(cd,rx(.05)),k)}
  if(!p.ob.maleta)p.objeto('maleta',[0,-9,0],ZERO,0);
  if(!p.ob.objeto)p.objeto('objeto',mas(p.palma('D'),[0,0,0]),p.G[13],1);
  if(!p.ob.base)p.objeto('base',[0,0,0],ZERO,1);
  return p;
}

// Escribe un cuerpo en `sal` (RGBA por texel): giro y traslación de cada hueso.
export function hornear(c,sal,ancho,columna,filas=FILAS){
  for(const g of GESTOS)for(let f=0;f<g.n;f++){
    const t=g.una?f/(g.n-1):f/g.n,p=completar(g.fn(c,t),c);
    let o=((g.fila+f)*ancho+columna)*4;
    for(let i=0;i<NH;i++){
      let q,x,e=1;
      if(i<CUERPO){q=p.G[i];x=menos(p.P[i],rot(q,c.J[i]))}
      else{const b=p.ob[HUESOS[i]];x=b[0];q=b[1];e=b[2]}
      sal[o++]=q[0];sal[o++]=q[1];sal[o++]=q[2];sal[o++]=q[3];
      sal[o++]=x[0];sal[o++]=x[1];sal[o++]=x[2];sal[o++]=e;
    }
  }
}

function inspeccion(c,t){
  const u=lazo(t,[0,0,.08,.54,.97,.66,.05,0]);
  const p=deReposo(c,t,{peso:.26-u*.55,mira:[-.22+.27*u,.08+.27*u],lean:.12*u});
  p.mano('D',[-.27*c.k,c.J[0][1]+.05+.25*u,.18+.21*u],uni([.84,-.23,.14]),uni([.5,.1,-.8]),.88,[-1,-1,-.34]);
  p.objeto('objeto',p.palma('D'),giroMarcos([[1,0,0],[0,1,0],[0,0,1]],marco([.08,-.75+.88*u,.68],[1,0,0])));
  p.colgar('I',.05,.03,.22,.33,.13);PIES(p,c,{peso:.26-u*.55});return p;
}

// Pasa un billete por el lector: lo acerca, espera el pitido, mira la pantalla y da paso.
function escanear(c,t){
  const u=lazo(t,[.15,1,1,.25,0,0,0,.05]),pasa=lazo(t,[0,0,0,0,.5,1,.55,0]),w=lazo(t,[.5,.4,.3,.5,.1,-.3]);
  const p=deReposo(c,t,{peso:w,mira:[.10-.34*pasa,.30+.12*u-.34*pasa],lean:.03+.09*u});
  const m=[-.085*c.k-.02*u,c.hombro-.27*c.k-.05*u,c.J[2][2]+(.27+.17*u)*c.k];
  p.mano('D',m,uni([.20,.42,.80]),uni([.45,.30,-.60]),.55,[-.85,-1,-.25]);
  p.objeto('objeto',mas(p.palma('D'),[.012,.03,.022]),giroMarcos([[1,0,0],[0,1,0],[0,0,1]],marco(uni([.06,.72,.62]),uni([.04,.62,-.72]))));
  p.mano('I',[mezcla(.13,.34,pasa)*c.k,c.hombro-(.33-.08*pasa)*c.k,c.J[2][2]+mezcla(.24,.34,pasa)*c.k],uni([mezcla(-.5,.55,pasa),.25,.75]),uni([mezcla(-.3,-.1,pasa),.9,-.2]),.28-.12*pasa,[.9,-1,-.3]);
  PIES(p,c,{peso:w});return p;
}

function bulto(c,t){
  const p=deReposo(c,t,{lean:.32*t,mira:[.32,.37]});
  const m=[-.22+.54*t,TIRADOR+.045+.11*t,.065+.31*t];
  p.mano('D',m,[.25,-.35,.9],[.1,-1,-.25],.78,[-1,-.3,-.56]);
  p.colgar('I',.1,.04,.3,.44,.17);p.objeto('maleta',m,ZERO);PIES(p,c,{peso:.27*t});return p;
}
