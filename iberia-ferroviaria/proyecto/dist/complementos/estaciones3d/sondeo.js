// Luz de una estación que todavía no trae mapas horneados. Con la propia geometría se hace
// una maqueta de cubos (1 m) y desde una rejilla de puntos se mira cuánto cielo, cuánto sol
// rebotado y cuánta lámpara llega a cada uno. El resultado tiene la forma de `sondas.bin`,
// así que el resto del cargador no nota la diferencia: un vestíbulo queda en penumbra, un
// andén abierto recibe el cielo por el costado y bajo una losa hay sombra.
// Es una aproximación gruesa: en cuanto exista `sondas.bin` manda ese fichero.
import {posiciones,copias} from './lector.js';

const CARAS=['+x','-x','+y','-y','+z','-z'];
const SOL=[7.6,7.1,6.2],CIELO=[1.1,1.5,2.2];            // la misma referencia que Luz
const respira=()=>new Promise(r=>setTimeout(r));
const limita=(v,a,b)=>Math.min(b,Math.max(a,v));

export async function sondea({geo:f,catalogo,niveles,signal,rayos=40,tope=2.6e6,pasoMinimo=3}){
  const cab=f.cab,mallas=cab.mallas.filter(m=>m.vertices&&m.indices);
  if(!mallas.length)return null;
  let reloj=performance.now();
  const pausa=async()=>{if(performance.now()-reloj>24){await respira();reloj=performance.now()}return !!signal?.aborted};
  // ---- extensión: la del edificio, sin lo que se vaya muy lejos ----
  const a=[Infinity,Infinity,Infinity],b=[-Infinity,-Infinity,-Infinity];
  const pos=new Map(),cop=new Map();
  for(const m of mallas){
    const p=posiciones(f,m);pos.set(m,p);
    const M=m.copias?copias(f,m):null;if(M)cop.set(m,M);
    if(m.parte==='rails'&&!M)continue;
    const c=caja(p);
    for(const q of M?M.map(k=>mueve(c,k.elements)):[c])for(let i=0;i<3;i++){a[i]=Math.min(a[i],q[i]);b[i]=Math.max(b[i],q[i+3])}
  }
  if(!isFinite(a[0]))return null;
  a[1]=Math.max(a[1],Math.min(...niveles.map(n=>n.y))-3);b[1]=Math.min(b[1],Math.max(...niveles.map(n=>n.y))+45);
  for(const i of [0,2]){const c=(a[i]+b[i])/2,r=Math.min((b[i]-a[i])/2+3,i?330:190);a[i]=c-r;b[i]=c+r}
  let L=1;while((b[0]-a[0])*(b[1]-a[1]+2)*(b[2]-a[2])/(L*L*L)>tope)L*=1.12;
  const X=Math.ceil((b[0]-a[0])/L)+1,Y=Math.ceil((b[1]-a[1])/L)+2,Z=Math.ceil((b[2]-a[2])/L)+1,XY=X*Y;
  const area=new Float32Array(X*Y*Z),lampara=new Map();
  // ---- maqueta ----
  const claseDe=m=>catalogo[m.material]||{};
  const T=(p,e,i,o)=>{const x=p[i*3],y=p[i*3+1],z=p[i*3+2];
    if(!e){o[0]=x;o[1]=y;o[2]=z}else{o[0]=e[0]*x+e[4]*y+e[8]*z+e[12];o[1]=e[1]*x+e[5]*y+e[9]*z+e[13];o[2]=e[2]*x+e[6]*y+e[10]*z+e[14]}};
  const A=[0,0,0],B=[0,0,0],C=[0,0,0];
  for(const m of mallas){
    const r=claseDe(m),p=pos.get(m),idx=indices(f,m),emite=r.clase==='emisor';
    if(r.clase==='pantalla')continue;
    const tapa=r.clase==='vidrio'?.22*(1.2-(r.transmite??.8)):1;
    const c=caja(p),talla=Math.max(c[3]-c[0],c[4]-c[1],c[5]-c[2]);
    if(m.copias&&talla<.7&&!emite)continue;               // lo menudo no tapa el cielo
    let k=0;
    for(const M of cop.get(m)||[null]){
      const e=M?.elements;
      for(let i=0;i<idx.length;i+=3){
        T(p,e,idx[i],A);T(p,e,idx[i+1],B);T(p,e,idx[i+2],C);
        const ux=B[0]-A[0],uy=B[1]-A[1],uz=B[2]-A[2],vx=C[0]-A[0],vy=C[1]-A[1],vz=C[2]-A[2];
        const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,s=Math.hypot(nx,ny,nz)/2;
        if(!(s>0))continue;
        if(emite){
          const x=(A[0]+B[0]+C[0])/3,y=(A[1]+B[1]+C[1])/3,z=(A[2]+B[2]+C[2])/3,q=Math.round(x/3)+'/'+Math.round(y/3)+'/'+Math.round(z/3);
          const l=lampara.get(q)||lampara.set(q,[0,0,0,0,r.color||[1,1,1]]).get(q);
          l[0]+=x*s;l[1]+=y*s;l[2]+=z*s;l[3]+=s;continue;
        }
        const n=Math.max(1,Math.ceil(Math.sqrt(s/(L*L))*2.2)),w=s*tapa/(n*n);
        for(let g=0;g<n;g++)for(let h=0;h<n;h++){
          let q=(g+.5)/n,t=(h+.5)/n;if(q+t>1){q=1-q;t=1-t}
          const x=(A[0]+ux*q+vx*t-a[0])/L|0,y=Math.floor((A[1]+uy*q+vy*t-a[1])/L),z=(A[2]+uz*q+vz*t-a[2])/L|0;
          if(x>=0&&x<X&&y>=0&&y<Y&&z>=0&&z<Z)area[z*XY+y*X+x]+=w;
        }
        if(!(++k&1023)&&await pausa())return null;
      }
    }
  }
  const pasa=new Float32Array(area.length);
  for(let i=0;i<pasa.length;i++)pasa[i]=area[i]?Math.exp(-2.6*area[i]/(L*L)):1;
  // Marcha por la maqueta: cuánto pasa y dónde se queda.
  const punto=[0,0,0];
  const marcha=(x,y,z,dx,dy,dz,largo,salto)=>{
    let t=1;
    for(let s=salto;s<largo;s+=L*.9){
      const i=(x+dx*s-a[0])/L,j=(y+dy*s-a[1])/L,k=(z+dz*s-a[2])/L;
      if(i<0||j<0||k<0||i>=X||j>=Y||k>=Z){punto[0]=NaN;return j<0?0:t}
      const v=pasa[(k|0)*XY+(j|0)*X+(i|0)];
      if(v<1){t*=v;if(t<.06){punto[0]=x+dx*(s-L);punto[1]=y+dy*(s-L);punto[2]=z+dz*(s-L);return 0}}
    }
    punto[0]=NaN;return t;
  };
  // ---- rejilla ----
  const paso=Math.max(pasoMinimo,Math.min(5,Math.max(b[0]-a[0],b[2]-a[2])/90)),nx=Math.ceil((b[0]-a[0])/paso)+1,nz=Math.ceil((b[2]-a[2])/paso)+1;
  const orden=[...niveles].sort((p,q)=>p.y-q.y),alturas=[];
  orden.forEach((n,i)=>{
    const techo=Math.min(12,(orden[i+1]?orden[i+1].y-n.y:99)-1.3),l=techo>6?[1,3.6,techo]:[.9,Math.min(2.4,techo),Math.max(2.6,Math.min(techo,4.6))];
    for(const y of l)alturas.push({nivel:n.id,y:n.y+y});
  });
  const nh=alturas.length,N=nx*nz*nh,cielo=new Float32Array(N*6),dia=new Float32Array(N*18),art=new Float32Array(N*18),valida=new Float32Array(N),alSol=new Float32Array(N);
  // Direcciones repartidas por la esfera (espiral de Fibonacci).
  const D=[];for(let i=0;i<rayos;i++){const y=1-(i+.5)*2/rayos,r=Math.sqrt(1-y*y),g=i*2.399963;D.push([Math.cos(g)*r,y,Math.sin(g)*r])}
  const W=D.map(d=>CARAS.map((_,c)=>{const v=d[c>>1]*(c&1?-1:1);return Math.max(0,v)*4*Math.PI/rayos}));
  const norma=CARAS.map((_,c)=>Math.PI/W.reduce((s,w)=>s+w[c],0));
  const golpe=new Int32Array(N*rayos).fill(-1),se=Math.sin(50*Math.PI/180),ce=Math.cos(50*Math.PI/180),az=200*Math.PI/180,dSol=[Math.sin(az)*ce,se,Math.cos(az)*ce];
  const cual=(x,y,z)=>{
    const i=limita(Math.round((x-a[0])/paso),0,nx-1),k=limita(Math.round((z-a[2])/paso),0,nz-1);
    let h=0,m=1e9;for(let q=0;q<nh;q++){const d=y-alturas[q].y,e=d<-1.4?50-d:Math.abs(d);if(e<m){m=e;h=q}}
    return (h*nz+k)*nx+i;
  };
  for(let h=0;h<nh;h++)for(let k=0;k<nz;k++){
    for(let i=0;i<nx;i++){
      const s=(h*nz+k)*nx+i,x=a[0]+i*paso,y=alturas[h].y,z=a[2]+k*paso;
      const vx=(x-a[0])/L|0,vy=(y-a[1])/L|0,vz=(z-a[2])/L|0;
      const libre=vy<0||vy>=Y?1:pasa[Math.min(Z-1,vz)*XY+vy*X+Math.min(X-1,vx)];
      let cerca=0;
      for(let r=0;r<rayos;r++){
        const d=D[r],t=marcha(x,y,z,d[0],d[1],d[2],160,L*.8);
        if(t>0&&d[1]>-.02){for(let c=0;c<6;c++)cielo[s*6+c]+=W[r][c]*norma[c]*t*(.75+.5*Math.max(0,d[1]))}
        if(t<.5){
          if(punto[0]===punto[0]){golpe[s*rayos+r]=cual(...punto);if(Math.hypot(punto[0]-x,punto[1]-y,punto[2]-z)<L*.6)cerca++}
          else if(d[1]<0)golpe[s*rayos+r]=s;               // cae fuera de la maqueta: suelo a cielo abierto
        }else if(d[1]<-.02)golpe[s*rayos+r]=s;
      }
      valida[s]=libre>.35&&cerca<rayos*.7?1:0;
      if(valida[s])alSol[s]=marcha(x,y,z,dSol[0],dSol[1],dSol[2],160,L);
    }
    if(await pausa())return null;
  }
  // ---- lámparas ----
  let focos=(cab.luces||[]).filter(l=>l.pos).map(l=>({p:l.pos,c:l.color||[1,.95,.88],i:Math.max(1,l.lm||3000)/3000}));
  if(!focos.length)focos=[...lampara.values()].map(l=>({p:[l[0]/l[3],l[1]/l[3]-.15,l[2]/l[3]],c:l[4],i:Math.min(6,.4+l[3])}));
  if(focos.length>1600){const k=focos.length/1600,q=[];for(let i=0;i<1600;i++){const l=focos[i*k|0];q.push({...l,i:l.i*k})}focos=q}
  const R=26,cel=new Map();
  for(const l of focos){const k=Math.floor(l.p[0]/R)+'/'+Math.floor(l.p[2]/R);(cel.get(k)||cel.set(k,[]).get(k)).push(l)}
  if(focos.length)for(let h=0;h<nh;h++)for(let k=0;k<nz;k++){
    for(let i=0;i<nx;i++){
      const s=(h*nz+k)*nx+i;if(!valida[s])continue;
      const x=a[0]+i*paso,y=alturas[h].y,z=a[2]+k*paso,cx=Math.floor(x/R),cz=Math.floor(z/R);
      for(let u=-1;u<2;u++)for(let v=-1;v<2;v++)for(const l of cel.get(cx+u+'/'+(cz+v))||[]){
        let dx=l.p[0]-x,dy=l.p[1]-y,dz=l.p[2]-z;const d=Math.hypot(dx,dy,dz);if(d>R||d<.05)continue;
        dx/=d;dy/=d;dz/=d;
        const t=marcha(x,y,z,dx,dy,dz,d-L*1.3,L*.8);if(t<.05)continue;
        const e=l.i*t/(d*d+1.5)*Math.max(.15,dy)*(1-(d/R)**2);
        for(let c=0;c<6;c++){const q=Math.max(0,[dx,-dx,dy,-dy,dz,-dz][c])*e;for(let j=0;j<3;j++)art[(s*6+c)*3+j]+=q*l.c[j]}
      }
    }
    if(await pausa())return null;
  }
  // Sin una sola lámpara declarada: alumbrado general bajo cubierta, para que de noche se vea.
  if(!focos.length)for(let s=0;s<N;s++){
    const bajo=1-limita(cielo[s*6+2]/Math.PI,0,1)*.9;
    for(let c=0;c<6;c++)for(let j=0;j<3;j++)art[(s*6+c)*3+j]=[1,.94,.86][j]*bajo*(c===2?.34:c===3?.1:.2);
  }
  // ---- rebotes: lo que ve cada rayo devuelve parte de la luz que recibe ----
  for(let s=0;s<N;s++)for(let c=0;c<6;c++)for(let j=0;j<3;j++)dia[(s*6+c)*3+j]=cielo[s*6+c]*CIELO[j]/Math.PI*1.0;
  const albedo=[.44,.42,.39],medio=new Float32Array(N*3),rebote=async(E,sol)=>{
    const base=E.slice();
    for(let v=0;v<3;v++){
      for(let s=0;s<N;s++)for(let j=0;j<3;j++){
        let q=0;for(let c=0;c<6;c++)q+=E[(s*6+c)*3+j]*(c===2?.4:.12);
        medio[s*3+j]=(q+(sol?alSol[s]*SOL[j]*se*.62:0))*albedo[j]/Math.PI;
      }
      E.set(base);
      for(let s=0;s<N;s++)for(let r=0;r<rayos;r++){
        const g=golpe[s*rayos+r];if(g<0)continue;
        const w=W[r];for(let c=0;c<6;c++){const q=w[c]*norma[c];if(q)for(let j=0;j<3;j++)E[(s*6+c)*3+j]+=q*medio[g*3+j]}
      }
      if(await pausa())return;
    }
  };
  await rebote(dia,true);await rebote(art,false);
  if(signal?.aborted)return null;
  return {crudo:true,cab:{version:1,origen:[a[0],a[2]],paso:[paso,paso],nx,nz,alturas,direcciones:CARAS},dia,art,valida,focos:focos.length,cubo:L};
}

const indices=(f,m)=>{const o=f.base+m.idx.en,G=m.idx.tipo==='u32'?Uint32Array:Uint16Array;
  return o%G.BYTES_PER_ELEMENT?new G(f.buf.slice(o,o+m.indices*G.BYTES_PER_ELEMENT)):new G(f.buf,o,m.indices)};
function caja(p){
  const r=[Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity];
  for(let i=0;i<p.length;i++){const k=i%3,v=p[i];if(v<r[k])r[k]=v;if(v>r[k+3])r[k+3]=v}
  return r;
}
function mueve(c,e){
  const r=[Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity];
  for(let i=0;i<8;i++){
    const x=c[i&1?3:0],y=c[i&2?4:1],z=c[i&4?5:2];
    for(let k=0;k<3;k++){const v=e[k]*x+e[4+k]*y+e[8+k]*z+e[12+k];if(v<r[k])r[k]=v;if(v>r[k+3])r[k+3]=v}
  }
  return r;
}
