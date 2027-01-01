// Búsqueda del corredor. Decide a la vez por dónde va la vía y a qué cota:
// así una línea lenta rodea el monte siguiendo el valle y una rápida lo cruza.
// Primera pasada ancha y gruesa, segunda pasada fina alrededor de la primera.
import {clamp,mix,distance,RAD} from './geo.js';
import {landChoice,landPrice} from './suelo.js';
const sq=x=>x*x;
const LOW=-260,HIGH=1700,LEVELS=HIGH-LOW+1;

// Millones por kilómetro, con los mismos precios que usa el presupuesto.
function prices(norm){
  const {speed,purpose='balanced'}=norm,fast=(speed-60)/290,single=norm.tracks===1,factor=single?.68:1;
  const base=(3.25+sq(speed/130)*.82+(norm.power==='no'?.62:norm.power==='3kv'?1.24:1.75)+(speed>200?1.18:.45))*factor+.52;
  const time=60/(speed*.7)*(5+34*fast)*({time:4,earth:.3,people:.7}[purpose]||1);
  const works=({time:.55,earth:1.6,people:.9}[purpose]||1),civil=single?.72:1;
  const table=new Float32Array(LEVELS);
  for(let i=0;i<LEVELS;i++){
    const d=i+LOW,h=Math.abs(d);
    table[i]=works*(d>14?civil*(24+Math.min(12,d*.023))+2:
      d< -10?civil*(12+.18*h)+2+.012*sq(Math.max(0,h-55)):
      h*((single?8:14)+1.4*h)/1000*6.6);
  }
  return {table,length:base+time,urban:purpose==='people'?.66:purpose==='earth'?1.5:purpose==='time'?.8:1,fast};
}

function search(ground,a,b,norm,cost,{n,ratio,side,centre=null,rail=null,band=0,units}){
  const {radius,anchors=[],avoid=[]}=norm,town=norm.purpose==='people';
  const len=distance(a,b)*1000,ds=len/n,dl=ds*ratio,M=Math.round(1/ratio);
  const dx=(b[0]-a[0])*111195*Math.cos((a[1]+b[1])*.5*RAD),dy=(b[1]-a[1])*111195;
  const dir=Math.atan2(dy,dx),nx=-Math.sin(dir),ny=Math.cos(dir);
  const shift=t=>centre?centre(t):0;
  const place=(t,o)=>{
    const y=mix(a[1],b[1],t)+ny*o/111195;
    return [mix(a[0],b[0],t)+nx*o/(111195*Math.cos(y*RAD)),y];
  };
  const za=ground.at(...a),zb=ground.at(...b),dz=(zb-za)/n;
  // Se reserva un margen de pendiente: al redondear las curvas la vía se acorta.
  const grade=Math.max(norm.grade*.9/1000,Math.abs(dz)/(ds*1.18)),unit=Math.max(1,grade*ds/units);
  const K=2*side+1,H=2*M+1,reach=i=>Math.min(side,M*i,M*(n-i));
  // Cotas y ocupación en cada nudo y a mitad de cada intervalo.
  const cols=2*K-1,height=new Float32Array((2*n+1)*cols),land=new Float32Array(height.length);
  let floor=Math.min(za,zb);
  for(let i=0;i<=2*n;i++){
    const t=i/(2*n),extent=Math.min(2*side,2*M*Math.min(i,2*n-i)),near=clamp(Math.min(i,2*n-i)*ds*.5/3600,0,1);
    for(let j=-extent;j<=extent;j++){
      const o=shift(t)+j*.5*dl,p=place(t,o),k=i*cols+j+2*side,mask=ground.flags(p[0],p[1]);
      const inside=!ground.contains||ground.contains(p);
      height[k]=ground.at(p[0],p[1]);
      if(height[k]<floor&&!(mask&4))floor=height[k];
      let v=!inside?900:mask&4?170:mask&1?13:0;
      const urban=landPrice(p[0],p[1],mask);
      if(urban>0)v+=cost.urban*Math.max(.15,near)*landChoice(urban,norm).penalty;
      if(town)for(const q of anchors){
        const width=clamp(len*.067,210,6300),off=(sq((t-q.t)*len)+3.1*sq(o-q.d))/sq(width);
        if(off<18)v-=.45*cost.length*Math.exp(-off*.5);
      }
      if(avoid.length){
        const width=clamp(len*.03,60,4600);
        for(const q of avoid){
          const ex=(p[0]-q[0])*111195*Math.cos(q[1]*RAD),ey=(p[1]-q[1])*111195;
          if(Math.abs(ex)+Math.abs(ey)<width*5)v+=1.6*cost.length*Math.exp(-.6*(ex*ex+ey*ey)/sq(width));
        }
      }
      land[k]=v;
    }
  }
  floor-=30;
  // El eje de referencia de la pasada fina ya trae su propio rumbo, así que
  // longitudes, rampas y giros se calculan para cada intervalo.
  const bearing=(i,h)=>Math.atan((shift(i/n)-shift((i-1)/n))/ds+(h-M)*ratio);
  const step=i=>{
    const spans=Array.from({length:H},(_,h)=>ds/Math.cos(bearing(i,h)));
    const rises=spans.map(l=>[Math.ceil((-grade*l-dz)/unit-1e-6),Math.floor((grade*l-dz)/unit+1e-6)]);
    const climbs=rises.map(([lo,hi],h)=>Float32Array.from({length:Math.max(0,hi-lo+1)},(_,q)=>
      .5*sq((dz+(lo+q)*unit)/(grade*spans[h]))*spans[h]/1000));
    const turns=new Float32Array(H*(H+1));
    if(i>1)for(let h=0;h<H;h++)for(let g=0;g<H;g++){
      const r=radius*Math.abs(bearing(i,h)-bearing(i-1,g))/spans[h];
      turns[h*(H+1)+g]=spans[h]/1000*cost.length*(sq(r)*(.05+.16*cost.fast)+sq(Math.max(0,r-.9))*9);
    }
    return {spans,rises,climbs,turns};
  };
  const steps=Array.from({length:n+1},(_,i)=>i?step(i):null);
  // Niveles alcanzables desde las dos cabeceras.
  const all=steps.slice(1).flatMap(q=>q.rises),up=Math.max(1,...all.map(r=>r[1])),down=Math.min(-1,...all.map(r=>r[0]));
  let top=0,bottom=0;
  for(let i=1;i<n;i++){
    top=Math.max(top,Math.min(i*up,(n-i)*-down));bottom=Math.min(bottom,Math.max(i*down,-(n-i)*up));
  }
  top=Math.min(top,Math.ceil(2600/unit));bottom=Math.max(bottom,Math.floor((floor-Math.max(za,zb))/unit));
  const E=top-bottom+1,F=K*E;
  let prev=new Float32Array(F).fill(Infinity),curr=new Float32Array(F);
  let from=new Uint8Array(F).fill(H),into=new Uint8Array(F);
  prev[side*E-bottom]=0;
  const link=new Int16Array((n+1)*F);
  const table=cost.table,half=unit*.5,nodes=new Float32Array(E);
  const price=d=>d<=LOW?table[0]:d>=HIGH?table[LEVELS-1]:table[(d-LOW+.5)|0];
  const order=Array.from({length:H},(_,h)=>h).sort((x,y)=>Math.abs(x-M)-Math.abs(y-M));
  for(let i=1;i<=n;i++){
    curr.fill(Infinity);
    const {spans,rises,climbs,turns}=steps[i];
    const wide=reach(i),before=reach(i-1),ramp=za+i*dz,old=ramp-dz;
    const low=Math.max(bottom,i*down,-(n-i)*up),high=Math.min(top,i*up,(n-i)*-down);
    const goal=rail?Math.round((rail(i/n)-ramp)/unit):0;
    for(let j=-wide;j<=wide;j++){
      const c2=2*i*cols+2*(side+j),z2=height[c2],land2=land[c2],row=(side+j)*E-bottom;
      const first=Math.max(low,Math.ceil((floor-ramp)/unit),rail?goal-band:-1e9);
      const last=Math.min(high,Math.max(i===n?0:-1e9,Math.floor((z2+130-ramp)/unit)),rail?goal+band:1e9);
      if(last<first)continue;
      for(let k=first;k<=last;k++)nodes[k-bottom]=price(z2-ramp-k*unit);
      for(let g=0;g<H;g++){
        // Primero los rumbos suaves: dan pronto una buena cota y descartan antes.
        const h=order[g],q=j-h+M;
        if(q<-before||q>before)continue;
        const c0=c2-2*(cols+h-M),c1=c2-cols-h+M,z0=height[c0]-old,zm=height[c1]-(ramp+old)*.5;
        const l=spans[h]/1000,quarter=l*.25,plain=l*cost.length+quarter*(land[c0]+land2+2*land[c1]);
        const source=(side+q)*E-bottom,[lo,hi]=rises[h],climb=climbs[h],turn=h*(H+1);
        for(let k=first;k<=last;k++){
          const at=row+k,fixed=plain+quarter*nodes[k-bottom];
          let best=curr[at];
          const r0=Math.max(lo,k-top),r1=Math.min(hi,k-bottom);
          for(let r=r0;r<=r1;r++){
            const e=k-r,s=source+e;
            let total=prev[s]+fixed+climb[r-lo];
            if(total>=best)continue;
            total+=turns[turn+from[s]];
            if(total>=best)continue;
            total+=quarter*(price(z0-e*unit)+2*price(zm-(e+k)*half));
            if(total<best){best=total;curr[at]=total;into[at]=h;link[i*F+at]=(r-lo)*32+h}
          }
        }
      }
    }
    [prev,curr]=[curr,prev];[from,into]=[into,from];
  }
  const end=side*E-bottom;
  if(prev[end]===Infinity)return null;
  const offsets=new Float64Array(n+1),levels=new Float64Array(n+1);
  let j=0,k=0;
  for(let i=n;i>=0;i--){
    offsets[i]=shift(i/n)+j*dl;levels[i]=za+i*dz+k*unit;
    if(!i)break;
    const v=link[i*F+(side+j)*E-bottom+k],h=v&31;
    k-=(v>>5)+steps[i].rises[h][0];j-=h-M;
  }
  const sample=list=>t=>{
    const x=clamp(t,0,1)*n,p=Math.min(n-1,Math.floor(x));
    return mix(list[p],list[p+1],x-p);
  };
  const path=Array.from(offsets,(o,i)=>place(i/n,o));
  path[0]=[...a];path[n]=[...b];
  return {path,cost:prev[end],offsets:sample(offsets),levels:sample(levels)};
}

export function corridor(ground,a,b,norm){
  const len=distance(a,b)*1000;
  if(len<200)throw Error('Separa los puntos de paso al menos 200 m.');
  const cost=prices(norm),{radius}=norm,resolution=Math.min(450,(ground.resolution||110)*2.7);
  const wide=norm.purpose==='time'?.18:.3;
  // Los informes interactivos resuelven cuatro variantes por cada tramo.
  // Limitamos solo la malla exploratoria, conservando la pasada fina.
  const coarse=norm.anchored?46:84;
  const n1=clamp(Math.ceil(len/Math.max(resolution*1.4,radius*.25,len/coarse)),5,coarse),ratio=.25;
  const side1=clamp(Math.ceil(Math.min(len*wide,60000)/(len/n1*ratio)),4,102);
  const first=search(ground,a,b,norm,cost,{n:n1,ratio,side:side1,units:2});
  if(!first)return null;
  const n2=clamp(Math.ceil(len/Math.max(resolution,radius*.168,len/250)),5,250);
  if(n2<n1*1.3)return first.path;
  // La pasada fina respeta el rumbo general: solo mueve el eje unas celdas.
  const fine=search(ground,a,b,norm,cost,{n:n2,ratio:.2,side:14,units:2,centre:first.offsets,rail:first.levels,band:7});
  return (fine||first).path;
}
