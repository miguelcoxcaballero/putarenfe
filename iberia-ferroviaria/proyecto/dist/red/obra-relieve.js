// El trazado que se proyecta, levantado sobre el relieve: tablero y pilas donde va en viaducto,
// terraplén donde la rasante sube sobre el terreno y boca de piedra donde entra en la montaña.
import {toX,toY,clamp,mix,lengths,pointAt} from './geo.js';
import {line} from './carta.js';

const tablas=new WeakMap();
// Muestra el eje cada pocos metros con la diferencia entre rasante y terreno del perfil.
function tabla(r){
  let t=tablas.get(r);if(t)return t;
  const len=lengths(r.pts),L=len.at(-1),P=r.profile,n=clamp(Math.ceil(r.km/.05),40,5200),x=new Float64Array(n+1),y=new Float64Array(n+1),d=new Float32Array(n+1),q=new Uint8Array(n+1);
  for(let i=0,k=1;i<=n;i++){
    const s=r.km*i/n;while(k<P.length-1&&P[k][0]<s)k++;
    const a=P[k-1],b=P[k],u=clamp((s-a[0])/Math.max(1e-6,b[0]-a[0]),0,1),p=pointAt(r.pts,len,L*i/n);
    x[i]=toX(p[0]);y[i]=toY(p[1]);d[i]=mix(a[2]-a[1],b[2]-b[1],u);q[i]=(u<.5?a:b)[3];
  }
  tablas.set(r,t={n,x,y,d,q,paso:r.km/n});return t;
}
// De lejos las obras se exageran para que se lean; de cerca van a escala.
const ALTO=45;
export function aumento(c){
  const m=c.factor*c.st*c.scale,k=clamp(19/(ALTO*m),1,9);
  return {m,k,vale:ALTO*m*k>5};
}
const cierra=(p,a,b)=>{p.moveTo(...a[0]);for(let i=1;i<a.length;i++)p.lineTo(...a[i]);for(let i=b.length-1;i>=0;i--)p.lineTo(...b[i]);p.closePath()};

// Devuelve false si a esta escala no se distingue: entonces se dibuja la línea plana de siempre.
export function levanta(ctx,c,v,route,{color,size=1,night=false,quick=false,hits=null}){
  if(!route.profile?.length||route.profile.length<3||!c.factor)return false;
  const {m,k,vale}=aumento(c);if(!vale)return false;
  const t=tabla(route),pxPaso=t.paso*c.scale/c.latitudeScale,salto=Math.max(1,Math.round((quick?5:2.2)/pxPaso));
  const fuera=i=>t.x[i]<v.w||t.x[i]>v.e||t.y[i]<v.n||t.y[i]>v.s;
  // Tramos seguidos del mismo tipo que caen en pantalla.
  const tramos=[];let T=null;
  for(let i=0;i<=t.n;i+=salto){
    const tipo=t.q[i];
    if(fuera(i)){if(T){T=null}continue}
    const h=c.heightAt(t.x[i],t.y[i]),d=tipo===1?0:t.d[i],s=c.xy(t.x[i],t.y[i],h),a=Math.abs(d)<1.5||d<0?s:[s[0],s[1]-Math.max(d*m,17*Math.tanh(d*m*k/17))];
    if(!T||T.tipo!==tipo){
      const de=T;T={tipo,suelo:[],via:[],d:[],i:[]};tramos.push(T);
      if(de){T.suelo.push(de.suelo.at(-1));T.via.push(de.via.at(-1));T.d.push(de.d.at(-1));T.i.push(de.i.at(-1))}
    }
    T.suelo.push(s);T.via.push(a);T.d.push(d);T.i.push(i);
  }
  const sombra=new Path2D(),tunel=new Path2D(),tierra=new Path2D(),zanja=new Path2D(),pilas=new Path2D(),tablero=new Path2D(),via=new Path2D(),bocas=[];
  const ancho=clamp(.013*c.scale/c.latitudeScale,3.5,11)*size,traza=(p,L)=>{p.moveTo(...L[0]);for(let i=1;i<L.length;i++)p.lineTo(...L[i])};
  for(const [n,r] of tramos.entries()){
    if(r.suelo.length<2)continue;
    if(r.tipo===1){
      traza(tunel,r.suelo);
      const p=r.suelo[0],q=r.suelo.at(-1);if(Math.hypot(p[0]-q[0],p[1]-q[1])<ancho*7)continue;
      if(n)bocas.push([r.suelo[0],r.suelo[1]]);if(n<tramos.length-1)bocas.push([r.suelo.at(-1),r.suelo.at(-2)]);
      continue;
    }
    traza(via,r.via);
    if(r.tipo===2){
      traza(sombra,r.suelo);traza(tablero,r.via);
      // Una pila cada cincuenta metros, o las que quepan sin tocarse.
      let u=0;const aire=Math.max(ancho*2.3,.05*c.scale/c.latitudeScale);
      for(let i=1;i<r.suelo.length-1;i++){
        u+=Math.hypot(r.suelo[i][0]-r.suelo[i-1][0],r.suelo[i][1]-r.suelo[i-1][1]);
        if(u<aire||r.suelo[i][1]-r.via[i][1]<2.5)continue;
        u=0;pilas.moveTo(r.via[i][0],r.via[i][1]+ancho*.3);pilas.lineTo(...r.suelo[i]);
      }
    }else{
      let a=[],b=[];const suelta=()=>{if(a.length>1)cierra(tierra,a,b);a=[];b=[]};
      for(let i=0;i<r.via.length;i++){if(r.d[i]>2.5){a.push(r.via[i]);b.push([r.suelo[i][0],r.suelo[i][1]+ancho*.55])}else suelta()}suelta();
      let Z=[];for(let i=0;i<r.via.length;i++){if(r.d[i]<-3)Z.push(r.suelo[i]);else{if(Z.length>1)traza(zanja,Z);Z=[]}}if(Z.length>1)traza(zanja,Z);
    }
  }
  const claro=night?'#b9b2a6':'#ece5d6',oscuro='#1b2026';
  ctx.save();
  if(!quick){ctx.save();ctx.translate(ancho*.9,ancho*.5);line(ctx,sombra,ancho*1.7,'#07121a5c');ctx.restore()}
  line(ctx,zanja,ancho*2.5,night?'#4a3b2b':'#8d7350');
  ctx.fillStyle=night?'#57503a':'#9a8a58';ctx.fill(tierra);ctx.lineWidth=.8;ctx.strokeStyle='#3b32208c';ctx.stroke(tierra);
  // Bajo tierra, la traza se adivina.
  line(ctx,tunel,ancho*1.5,'#10182acc');line(ctx,tunel,ancho*.72,'#cbb6ff',[ancho*1.7,ancho*1.5],'butt');
  line(ctx,pilas,ancho*1.02,oscuro,null,'butt');line(ctx,pilas,ancho*.62,claro,null,'butt');
  ctx.save();ctx.translate(0,ancho*.34);line(ctx,tablero,ancho*1.66,oscuro,null,'butt');line(ctx,tablero,ancho*1.28,night?'#8f897e':'#c4bba8',null,'butt');ctx.restore();
  line(ctx,via,ancho*1.66,oscuro);line(ctx,via,ancho*1.28,claro);line(ctx,via,ancho*.86,color);
  for(const [p,q] of bocas)boca(ctx,p,q,ancho*1.35,claro,oscuro);
  ctx.restore();
  return true;
}
// Embocadura: arco de hormigón con el hueco negro, de pie sobre el terreno.
function boca(ctx,p,q,r,claro,oscuro){
  if(Math.hypot(q[0]-p[0],q[1]-p[1])<.05)return;
  const arco=e=>{const w=r*e,h=r*e*1.22;ctx.beginPath();ctx.moveTo(p[0]-w,p[1]+r*.45);ctx.lineTo(p[0]-w,p[1]-h*.35);ctx.ellipse(p[0],p[1]-h*.35,w,h*.9,0,Math.PI,0);ctx.lineTo(p[0]+w,p[1]+r*.45);ctx.closePath()};
  arco(1.34);ctx.fillStyle=oscuro;ctx.fill();arco(1.16);ctx.fillStyle=claro;ctx.fill();arco(.74);ctx.fillStyle='#0a0d12';ctx.fill();
}
