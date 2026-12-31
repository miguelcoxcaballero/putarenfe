// Planificación de una línea de viajeros. El problema horizontal usa estados
// (sección, desplazamiento, rumbo) y el vertical (punto kilométrico, cota).
// Todas las distancias internas de las dos optimizaciones están en metros.
import {corridor} from './corredor.js';
import {exposure} from './riesgos.js';
import {RAD,clamp,distance,lengths,mix,pointAt,sampleEvery,thinPath} from './geo.js';

const sq=x=>x*x;
const round=(v,p=1)=>Math.round(v*10**p)/10**p;
export const TYPES=['superficie','túnel','viaducto'];
export const COLORS=['#f5bc50','#9f80ef','#1bbfba'];

export function standard(options){
  const speed=clamp(Math.round(+options.speed||200),60,350);
  // R = 11.8 V²/(peralte + insuficiencia), con 200 mm combinados.
  // El radio objetivo incorpora margen para las curvas de transición.
  const radius=Math.round(Math.max(200,11.8*speed**2/200));
  const grade=options.mixed?15:Math.round(clamp(36-(speed-70)*.047,22,35));
  return {speed,radius,grade,tracks:options.tracks===1?1:2,
    gauge:['std','ib','mixto'].includes(options.gauge)?options.gauge:'std',
    power:['25kv','3kv','no'].includes(options.power)?options.power:'25kv',mixed:!!options.mixed};
}

// Coste de ocupación aproximado. Se permite atravesar cauces, pero los
// cruces de mar y los centros urbanos penalizan los corredores largos.
function landCost(flags,w){
  return (flags&4?55:flags&1?3.9:0)+(flags&2?2.45*w:0);
}
function cell(ground,p){
  return [ground.at(p[0],p[1]),ground.flags(p[0],p[1])];
}
function leg(ground,a,b,norm){
  const len=distance(a,b)*1000;
  if(len<200)throw Error('Separa los puntos de paso al menos 200 m.');
  const {radius,speed,grade,purpose='balanced',anchors=[],avoid=[]}=norm;
  const direct=purpose==='time',gentle=purpose==='earth',town=purpose==='people';
  const fast=(speed-60)/290;
  const referenceStep=Math.max(ground.resolution?Math.min(450,ground.resolution*2.7):300, radius*.168, len/236);
  const n=clamp(Math.ceil(len/referenceStep),5,240),ds=len/n;
  const dx=(b[0]-a[0])*111195*Math.cos((a[1]+b[1])*.5*RAD),dy=(b[1]-a[1])*111195;
  const dir=Math.atan2(dy,dx),nx=-Math.sin(dir),ny=Math.cos(dir);
  const dl=ds*mix(.188,.112,fast);
  const side=Math.max(4,Math.min(80,Math.ceil(Math.min(len*.29,49000)/dl)));
  const K=side*2+1,M=5,H=M*2+1,F=K*H;
  const fromLocal=(t,o)=>{
    const y=mix(a[1],b[1],t/n)+ny*o/111195;
    return [mix(a[0],b[0],t/n)+nx*o/(111195*Math.cos(y*RAD)),y];
  };
  // Cada intervalo se lee en tres secciones intermedias. Las alternativas
  // comparten las mismas cotas, también al mover el control de velocidad.
  const cols=K*2-1;
  const height=new Float32Array((n*2+1)*cols);
  const land=new Float32Array(height.length),pull=new Float32Array(height.length);
  const widthAt=i=>Math.min(side,M*i,M*(n-i));
  for(let i=0;i<=2*n;i++){
    const extent=Math.ceil(widthAt(i*.5)*2);
    const relief=clamp(Math.min(i,n*2-i)*ds*.5/3600,0,1);
    for(let j=-extent;j<=extent;j++){
      const p=fromLocal(i*.5,j*.5*dl),k=i*cols+j+2*side;
      const [h,mask]=cell(ground,p);
      height[k]=h;
      land[k]=landCost(mask,relief*(town?.32:gentle?1.32:1));
      if(town){
        for(const target of anchors){
          const dt=(i/(2*n)-target.t)*len,off=j*.5*dl-target.d;
          const width=clamp(len*.067,210,6300);
          const deviation=(dt*dt+off*off*3.1)/sq(width);
          if(deviation<18)pull[k]-=5.1*Math.exp(-deviation*.5);
        }
      }
      if(avoid.length){
        // Price the already occupied pass so alternatives find another saddle.
        const width=clamp(len*.03,60,4600);
        const t=i/(2*n),x=j*.5*dl;
        for(const q of avoid){
          const dx=(p[0]-q[0])*111195*Math.cos(q[1]*RAD),dy=(p[1]-q[1])*111195;
          if(Math.abs(dx)+Math.abs(dy)<width*5)pull[k]+=2.6*Math.exp(-.6*(dx*dx+dy*dy)/sq(width));
        }
      }
    }
  }
  let prev=new Float64Array(F),curr=new Float64Array(F);
  prev.fill(Infinity);
  for(let m=0;m<H;m++)prev[side*H+m]=0;
  const links=new Int8Array((n+1)*F);
  const turnCost=new Float64Array(H*H);
  const lengths=new Float64Array(H);
  const gradeCost=new Float64Array(H);
  for(let h=0;h<H;h++){
    const angle=Math.atan((h-M)*dl/ds);
    lengths[h]=ds/Math.cos(angle);
    gradeCost[h]=1000/(grade*lengths[h]);
    for(let g=0;g<H;g++){
      const change=Math.abs(angle-Math.atan((g-M)*dl/ds));
      const ratio=radius*change/lengths[h];
      turnCost[h*H+g]=ds*(sq(change)*(.7+fast*6)+sq(ratio)*(.28+fast*1.3)+sq(Math.max(0,ratio-.88))*21);
    }
  }
  for(let i=1;i<=n;i++){
    curr.fill(Infinity);
    const reach=widthAt(i),lastReach=widthAt(i-1);
    for(let j=-reach;j<=reach;j++){
      const right=(side+j)*H,cell2=2*i*cols+2*(side+j),z2=height[cell2];
      for(let h=0;h<H;h++){
        const d=h-M,q=j-d;
        if(Math.abs(q)>lastReach)continue;
        const left=(side+q)*H;
        let best=Infinity,index=0;
        for(let g=0;g<H;g++){
          const attempt=prev[left+g]+turnCost[h*H+g];
          if(attempt<best){best=attempt;index=g}
        }
        if(!Number.isFinite(best))continue;
        const cell0=cell2-2*(cols+d),cell1=cell2-cols-d;
        const z0=height[cell0],zm=height[cell1];
        const rise=Math.abs(z2-z0)*gradeCost[h];
        const offset=zm-(z2+z0)*.5;
        const terrain=(land[cell0]+land[cell2]+2*land[cell1])*.25;
        const hillside=Math.abs(height[Math.min(cell1+1,height.length-1)]-height[Math.max(0,cell1-1)])/dl;
        const cut=Math.abs(offset)/(offset>0?19:13);
        const structure=Math.min(5.4,(.18*sq(Math.min(1,rise))+.79*Math.max(0,rise-.68)+.82*cut+hillside*2.6));
        const l=lengths[h];
        // Las líneas rápidas sacrifican seguimiento de ladera a cambio de
        // radio, menor tiempo de viaje y menos cambios bruscos de rumbo.
        const environment=direct?.085:gentle?3.75:town?.68:1;
        const bend=direct?11:gentle?.2:town?.53:1;
        const cost=l*(1+terrain+structure*(1.1-.68*fast)*environment)+(l-ds)*(.44+4.4*sq(fast))*bend+ds*pull[cell1];
        curr[right+h]=best+cost;
        links[i*F+right+h]=index;
      }
    }
    const tmp=prev;prev=curr;curr=tmp;
  }
  let h=0;
  for(let m=1;m<H;m++)if(prev[side*H+m]<prev[side*H+h])h=m;
  const path=new Array(n+1);
  let lateral=0;
  for(let i=n;i>=0;i--){
    path[i]=fromLocal(i,lateral*dl);
    if(i===0)break;
    const g=links[i*F+(side+lateral)*H+h];
    lateral-=h-M;h=g;
  }
  path[0]=[...a];path[n]=[...b];
  return path;
}

// Cubic uniform B-spline with reflected end control points. The end
// stations stay fixed; intermediate user points guide the corridor.
function spline(input,sub=6){
  const n=input.length-1,padded=[input[0].map((x,i)=>2*x-input[1][i]),...input,input[n].map((x,i)=>2*x-input[n-1][i])];
  const result=[];
  for(let j=0;j<n;j++){
    const a=padded[j],b=padded[j+1],c=padded[j+2],d=padded[j+3];
    for(let i=0;i<sub;i++){
      const t=i/sub,t2=t*t,t3=t2*t;
      const a0=(1-t)**3,a1=4-6*t2+3*t3,a2=1+3*t+3*t2-3*t3,a3=t3;
      result.push([(a[0]*a0+b[0]*a1+c[0]*a2+d[0]*a3)/6,(a[1]*a0+b[1]*a1+c[1]*a2+d[1]*a3)/6]);
    }
  }
  result[0]=[...input[0]];result.push([...input[n]]);
  return result;
}
export function localRadius(a,b,c){
  const sx=111195*Math.cos(b[1]*RAD),sy=111195;
  const x=(a[0]-b[0])*sx,y=(a[1]-b[1])*sy,u=(c[0]-b[0])*sx,v=(c[1]-b[1])*sy;
  const cross=Math.abs(x*v-y*u);
  return cross<1e-8?Infinity:Math.sqrt((x*x+y*y)*(u*u+v*v)*(sq(x-u)+sq(y-v)))/(2*cross);
}
export function minRadius(pts){
  let r=Infinity;
  for(let i=1;i<pts.length-1;i++)r=Math.min(r,localRadius(pts[i-1],pts[i],pts[i+1]));
  return r;
}
function relax(points,radius){
  // Reduce the curvature of an over-tight bend while protecting the two
  // station coordinates. Apply large-scale deflection before local relaxation.
  const cum=lengths(points),km=cum.at(-1),spacing=clamp(radius*.000110,.13,.8);
  let pts=sampleEvery(points,spacing,5,1200).pts;
  const ds=km*1000/(pts.length-1);
  const offset=.44*ds*ds/radius;
  const times=clamp(Math.ceil(1.7*radius/ds),6,80);
  for(let k=0;k<times;k++){
    let max=0;
    for(let j=1;j<pts.length-1;j++){
      const i=k%2?pts.length-1-j:j,a=pts[i-1],b=pts[i],c=pts[i+1];
      const dx=(a[0]+c[0])/2-b[0],dy=(a[1]+c[1])/2-b[1];
      const d=Math.hypot(dx*Math.cos(b[1]*RAD),dy)*111195;
      if(d<offset)continue;
      max=Math.max(max,d-offset);
      const f=clamp((d-offset)/d,.06,.9);
      b[0]+=dx*f;b[1]+=dy*f;
    }
    if(max<.2)break;
  }
  return spline(pts,5);
}
// Corrección cúbica de cada acceso. El desplazamiento y la primera
// derivada vuelven a cero donde se empalma con el trazado optimizado.
// Limitar el giro en función del radio evita un quiebro al entrar al andén.
function guideEnds(path,axes,radius){
  if(!axes?.some(Boolean))return path;
  const cum=lengths(path),len=cum.at(-1)*1000;
  const span=Math.min(len*.47,Math.max(800,radius*1.35));
  for(let k=0;k<2;k++){
    const axis=axes[k];
    if(!axis)continue;
    const i=k?path.length-1:0,inc=k?-1:1,base=path[i];
    const x=(path[i+inc][0]-base[0])*Math.cos(base[1]*RAD),y=path[i+inc][1]-base[1];
    const size=Math.hypot(x,y);
    if(!(size>1e-10))continue;
    const nx=-y/size,ny=x/size;
    const factor=clamp(axis[0]*nx+axis[1]*ny,-.17*span/radius,.17*span/radius);
    for(let j=i+inc;j>0&&j<path.length-1;j+=inc){
      const offset=(k?len-cum[j]*1000:cum[j]*1000);
      if(offset>=span)break;
      const d=offset*sq(1-offset/span)*factor/111195;
      path[j]=[path[j][0]+d*nx/Math.cos(path[j][1]*RAD),path[j][1]+d*ny];
    }
  }
  return path;
}

// En un corredor corto y llano varios rumbos caen en la misma celda del
// optimizador. Se comparan entonces arcos continuos de radio admisible
// bajo el mismo relieve y con las mismas cabeceras, a ambos lados del eje.
function localVariants(ground,path,norm,settings,previous){
  const cum=lengths(path),km=cum.at(-1),len=km*1000;
  const a=path[0],b=path.at(-1),cos=Math.cos((a[1]+b[1])*.5*RAD);
  const x=(b[0]-a[0])*cos,y=b[1]-a[1],size=Math.hypot(x,y);
  if(size<1e-8)return path;
  const nx=-y/size,ny=x/size;
  const landform=path.reduce((max,p)=>Math.max(max,Math.abs((p[0]-a[0])*cos*nx+(p[1]-a[1])*ny)*111195),0);
  const duplicate=collision(path,previous,km).length;
  if(!duplicate&&landform>Math.min(15,len*.002))return path;
  const count=clamp(Math.ceil(km*3),50,250);
  const centre=sampleEvery(path,km/count,count,count).pts;
  const alternatives=previous.map(q=>sampleEvery(q.pts,km/count,count,count).pts);
  const t=settings.purpose,fast=t==='time';
  const scale=Math.min(850,len*(fast?.013:t==='earth'?.055:.035),len*len/(norm.radius*24));
  let best=Infinity,chosen=path;
  for(const band of [1,-1,.48,-.48,1.52,-1.52,2,-2]){
    const amplitude=scale*band;
    const candidate=centre.map((p,i)=>{
      if(!i||i===count)return p;
      const wave=amplitude*sq(Math.sin(Math.PI*i/count))/111195;
      return [p[0]+wave*nx/Math.cos(p[1]*RAD),p[1]+wave*ny];
    });
    if(minRadius(candidate)<norm.radius*.994)continue;
    let score=.025*Math.abs(band);
    let z=ground.at(...candidate[0]);
    for(let i=1;i<=count;i++){
      const p=candidate[i],h=ground.at(...p),slope=Math.abs(h-z)*count/km;
      const mask=ground.flags(...p);
      score+=(Math.min(6,sq(slope/norm.grade))*(fast?.14:1)+landCost(mask,t==='people'?.3:1))/count;
      z=h;
    }
    for(const other of alternatives){
      let gap=0;
      for(let j=1;j<count;j++)gap=Math.max(gap,distance(candidate[j],other[j]));
      score+=gap*1000<Math.min(.4*scale,95)?100:Math.min(2,.035*scale/(gap*1000+.01));
    }
    if(score<best){best=score;chosen=candidate}
  }
  return chosen;
}
export function horizontal(ground,points,norm,settings={}){
  if(points.length<2||points.length>14)throw Error('Indica los dos extremos y hasta doce puntos de paso.');
  for(const p of points){
    if(!Array.isArray(p)||!Number.isFinite(p[0]+p[1])||!ground.contains(p))throw Error('Elige los puntos de paso dentro de la región activa.');
  }
  let path=[];
  for(let i=1;i<points.length;i++){
    if(i!==1)path.pop();
    const a=points[i-1],b=points[i];
    const anchors=settings.purpose==='people'?settings.towns?.anchors(a,b)||[]:[];
    const wanted={...norm,...settings,anchors};
    path.push(...(corridor(ground,a,b,wanted)||leg(ground,a,b,wanted)));
  }
  path=relax(spline(path,5),norm.radius);
  path=guideEnds(path,settings.axes,norm.radius);
  // A single short corner can remain below design radius after several
  // manual waypoints. Additional B-spline passes smooth the transitions.
  for(let k=0;k<7&&minRadius(path)<norm.radius*.993;k++){
    path=relax(path,norm.radius*(1.08+.11*k));
  }
  return path;
}

function worksAt(z,rail,mask){
  const cut=z-rail;
  if(mask&8&&cut>=5)return 1;
  if(cut>14)return 1;
  if(cut< -10||(mask&5))return 2;
  return 0;
}
function verticalCost(z,rail,mask){
  const cut=z-rail;
  // En casco consolidado la ocupación a cielo abierto exige expropiar
  // y reponer calles y conducciones. Se favorece el soterramiento.
  if(mask&8&&!(mask&5)){
    if(cut>14)return 2.55+Math.min(1.3,(cut-14)*.007);
    return 2.55+Math.min(7.5,sq((14-cut)/5.5));
  }
  if(cut>14)return 2.45+Math.min(1.45,(cut-14)*.002)+(mask&4?7:0);
  if(cut< -10||(mask&5)){
    const height=Math.max(0,-cut);
    return 1.65+.014*height+.00035*sq(Math.max(0,height-65))+(mask&4?3:0);
  }
  return .011*sq(cut)+(mask&2?.85:0);
}

// A slope-constrained shortest path in section. The reference line connects
// both platforms and the state is an integer deviation from that straight
// vertical reference. This always permits an exact end elevation when
// the average ramp is feasible; heights are never snapped at a station.
function gradeLine(z,mask,km,norm){
  const len=km*1000,m=z.length-1,span=len/m,za=z[0],zb=z[m];
  const n=clamp(Math.round(len/(140+norm.speed*.36)),5,Math.min(m,1320));
  const ds=len/n;
  const dz=(zb-za)/n,grade=norm.grade/1000;
  const permitted=Math.max(grade*ds,Math.abs(dz)),unit=Math.max(.65,permitted/4.5);
  const low=Math.ceil((-permitted-dz)/unit-1e-7),high=Math.floor((permitted-dz)/unit+1e-7);
  const maxK=Math.max(0,Math.ceil(Math.min(3200,len*grade*.5)/unit));
  const count=2*maxK+1,history=new Int8Array(count*(n+1));
  let prev=new Float64Array(count).fill(Infinity),curr=new Float64Array(count);
  prev[maxK]=0;
  let previousFirst=0,previousLast=0;
  for(let i=1;i<=n;i++){
    const ramp=za+i*dz,ix=Math.round(i*m/n);
    const first=Math.max(-maxK,i*low,-(n-i)*high);
    const last=Math.min(maxK,i*high,-(n-i)*low);
    curr.fill(Infinity);
    for(let k=first;k<=last;k++){
      const left=Math.max(previousFirst,k-high),right=Math.min(previousLast,k-low),v=ramp+k*unit;
      if(left>right)continue;
      let min=Infinity,step=0;
      for(let q=left;q<=right;q++){
        const change=k-q;
        const changeBefore=history[(i-1)*count+q+maxK];
        const cost=prev[q+maxK]+.009*sq(change-changeBefore)+.004*sq(change+dz/unit);
        if(cost<min){min=cost;step=change}
      }
      const price=verticalCost(z[ix],v,mask[ix]);
      curr[maxK+k]=min+price;
      history[i*count+maxK+k]=step;
    }
    const tmp=prev;prev=curr;curr=tmp;
    previousFirst=first;previousLast=last;
  }
  const route=new Float64Array(n+1);let k=0;
  for(let i=n;i>=0;i--){
    route[i]=za+dz*i+k*unit;
    k-=history[i*count+maxK+k];
  }
  let rail=new Float64Array(m+1),scratch=new Float64Array(m+1);
  for(let i=0;i<=m;i++){
    const f=i*n/m,p=Math.floor(f);
    rail[i]=mix(route[p],route[Math.min(p+1,n)],f-p);
  }
  // Symmetric convolution with reflected linear ends rounds vertical
  // grade changes into smooth ramps without moving terminal altitudes.
  const length=Math.max(150,2*grade*sq(norm.speed/3.6)/.31);
  const rad=clamp(Math.ceil(length/(2*span)),1,Math.floor(m/2));
  for(let pass=0;pass<2;pass++){
    const h=i=>i<0?2*za-rail[-i]:i>m?2*zb-rail[2*m-i]:rail[i];
    let sum=0;
    for(let j=-rad;j<=rad;j++)sum+=h(j);
    for(let i=0;i<=m;i++){
      scratch[i]=sum/(2*rad+1);
      if(i<m)sum+=h(i+rad+1)-h(i-rad);
    }
    scratch[0]=za;scratch[m]=zb;
    const tmp=rail;rail=scratch;scratch=tmp;
  }
  return rail;
}
function smoothStructures(kind,step){
  // Join adjacent portals and remove slivers below the spacing of the DEM.
  const size=kind.length;
  for(let pass=0;pass<2;pass++){
    let i=1;
    while(i<size-1){
      let j=i+1;
      while(j<size&&kind[j]===kind[i])j++;
      if(j<size-1&&kind[i-1]===kind[j]&&(j-i)*step<.108)kind.fill(kind[j],i,j);
      i=j;
    }
  }
  kind[0]=kind[kind.length-1]=0;
}
export function design(ground,path,norm,remote=null,observed=null){
  const interval=remote?.step||5;
  // Los perfiles de 2 m pueden superar el medio millón de puntos.
  // Muestreamos el eje sin retener otra matriz de pares en memoria.
  const radius=minRadius(path),cumulative=lengths(path),km=cumulative.at(-1);
  const spacing=remote?interval/1000:Math.min(.075,Math.max(.012,(ground.resolution||230)*.0004));
  const m=clamp(Math.ceil(km/spacing),32,remote?1500000:5700);
  const step=km/m;
  const z=new Float64Array(m+1),mask=new Uint8Array(m+1);
  let min=Infinity,max=-Infinity,sea=0,seaMax=0;
  for(let i=0;i<=m;i++){
    const p=pointAt(path,cumulative,i*step),e=remote?.at(i/m);
    z[i]=Number.isFinite(e)&&e> -12&&e<4200?e:ground.at(...p);
    mask[i]=ground.flags(...p);
    if((mask[i]&4)&&z[i]>3)mask[i]&=~4;
    if((mask[i]&4)&&i&&i<m)sea+=step;else sea=0;
    seaMax=Math.max(seaMax,sea);
    min=Math.min(min,z[i]);max=Math.max(max,z[i]);
  }
  // La delimitación urbana del atlas es aproximada. Se descartan
  // manchas aisladas y se reserva distancia para las rampas de acceso.
  if(!observed){
    for(let i=1;i<m;i++){
      if(!(mask[i]&2))continue;
      let j=i+1;
      while(j<m&&mask[j]&2)j++;
      if((j-i)*step>=1.55){
        const inset=Math.ceil(.24/step);
        for(let k=i+inset;k<j-inset;k++)mask[k]|=8;
      }
      i=j-1;
    }
  }
  const average=Math.abs(z[m]-z[0])/km;
  // Un tramo existente o en construcción puede traer estructuras
  // levantadas en cartografía. La rasante no debe intentar subir a la
  // cumbre en mitad de un túnel cuya longitud ya conocemos.
  let guide=z;
  if(observed){
    guide=z.slice();
    for(let i=1;i<m;i++){
      const type=observed((i-.5)*step);
      if(type<1)continue;
      let j=i+1;
      while(j<m&&observed((j-.5)*step)===type)j++;
      for(let k=i;k<j;k++)guide[k]=mix(z[i-1],z[j],(k-i+1)/(j-i+1));
      i=j-1;
    }
  }
  const rail=gradeLine(guide,mask,km,norm);
  const kind=new Uint8Array(m+1);
  for(let i=1;i<m;i++)kind[i]=worksAt(z[i],rail[i],mask[i]);
  smoothStructures(kind,step);
  if(observed)for(let i=1;i<=m;i++){
    const mapped=observed((i-.5)*step);
    if(mapped>=0)kind[i]=mapped;
  }
  let tunnels=0,bridges=0,urban=0,maxGrade=0,biggest=0,deepest=0,earth=0,structureCost=0;
  const structures=[];
  let urbanBore=0,urbanCover=0;
  for(let i=1;i<=m;i++){
    const t=kind[i],delta=rail[i]-z[i],grade=Math.abs((rail[i]-rail[i-1])/step);
    maxGrade=Math.max(maxGrade,grade);
    if(mask[i]&2){
      if(t===0)urban+=step;
      if(t===1){urbanBore+=step;structureCost+=step*14.8}
      if(mask[i]&8)urbanCover+=step;
    }
    if(t===0){
      const depth=Math.abs(delta);
      earth+=depth*((norm.tracks===1?8:14)+1.4*depth)*step/1000;
    }else{
      if(t===1){tunnels+=step;deepest=Math.max(deepest,-delta)}
      else{bridges+=step;biggest=Math.max(biggest,delta)}
      if(kind[i-1]!==t||!structures.length)structures.push({type:t,from:round((i-1)*step,3),max:0});
      const item=structures.at(-1);
      item.to=round(i*step,3);item.max=Math.max(item.max,round(Math.abs(delta)));
      item.length=round(item.to-item.from,3);
      structureCost+=step*(t===1?24+Math.min(12,Math.abs(delta)*.023):12+Math.max(0,delta)*.18);
    }
  }
  const single=norm.tracks===1,factor=single?.68:1;
  const platform=km*(3.25+sq(norm.speed/130)*.82)*factor;
  const equipment=km*((norm.power==='no'?.62:norm.power==='3kv'?1.24:1.75)+(norm.gauge==='mixto'?1.15:0)+(norm.speed>200?1.18:.45))*factor;
  const civil=structureCost*(single?.72:1)+structures.length*(single?1.7:2.6);
  const land=km*.52+urban*4.4+earth*6.6;
  const construction=round(platform+equipment+civil+land);
  const cost=round(construction*1.14);
  const months=Math.ceil(4+Math.sqrt(km)*2.1+Math.sqrt(tunnels)*4.7+Math.sqrt(bridges)*2+Math.min(28,urban*.65));
  // Uniform sampling for the game. Store a smaller, separately simplified
  // centreline and annotated longitudinal profile for future inspection.
  const stride=Math.max(1,Math.ceil(m/1300));
  const profile=[];
  for(let i=0;i<=m;i++){
    if(i===m||i%stride===0||kind[i]!==kind[i-1]||kind[i]!==kind[i+1]){
      profile.push([round(i*step,3),round(z[i]),round(rail[i]),kind[i]]);
    }
  }
  const polyline=thinPath(path,Math.min(.018,km/2600)).map(p=>p.map(c=>round(c,7)));
  const errors=[],warnings=[];
  if(km<.5)errors.push('Separa las cabeceras al menos 500 m.');
  if(average>norm.grade+.001)errors.push(`Se necesitan al menos ${round(Math.abs(z[m]-z[0])/norm.grade)} km para salvar el desnivel. Añade un rodeo.`);
  if(seaMax>4)errors.push('El corredor atraviesa más de 4 km seguidos de mar. Añade un punto de paso en tierra.');
  if(radius<norm.radius*.98)errors.push('Curva demasiado cerrada para la velocidad elegida. Separa los puntos de paso o baja la velocidad.');
  if(norm.speed>200&&norm.power!=='25kv')errors.push('Por encima de 200 km/h se requiere catenaria de 25 kV en esta simulación.');
  if(norm.speed>250&&norm.gauge==='ib')errors.push('Selecciona ancho estándar o mixto para superar los 250 km/h.');
  if(biggest>125)warnings.push(`El viaducto más alto salvaría ${Math.round(biggest)} m. Prueba otro paso por el valle.`);
  if(deepest>600)warnings.push(`El túnel más profundo alcanzaría ${Math.round(deepest)} m de cobertura.`);
  if(urbanBore>.2)warnings.push(`Se proyectan ${round(urbanBore)} km de túnel urbano con un suplemento por protección de edificios y servicios.`);
  if(urban>5)warnings.push(`Se atraviesan ${round(urban)} km de suelo urbanizado.`);
  return {...norm,km:round(km,3),pts:polyline,profile,min:Math.floor(min),max:Math.ceil(max),
    minRadius:radius<1e7?Math.round(radius):null,maxGrade:round(maxGrade,2),gradeMean:round(average,2),
    surface:round(km-tunnels-bridges,2),tunnels:round(tunnels,2),bridges:round(bridges,2),
    structures,urban:round(urban,2),urbanBore:round(urbanBore,2),urbanCover:round(urbanCover,2),earth:round(earth,2),height:round(biggest),depth:round(deepest),
    cost,breakdown:[round(platform),round(equipment),round(civil),round(land),round(cost-construction)],months,
    minutes:Math.max(2,Math.ceil(km/(norm.speed*.7)*60+norm.speed/90)),
    errors,warnings,valid:errors.length===0,survey:ground.survey||{level:'atlas',step:Math.round(ground.resolution||230)}};
}
export function alignment(ground,points,options){
  const norm=standard(options);
  return design(ground,horizontal(ground,points,norm),norm);
}

export const ALTERNATIVES=[
  {id:'balanced',name:'Equilibrada',color:'#f9a825',description:'Reparte el peso entre coste de obra y tiempo de viaje.'},
  {id:'time',name:'Directa',color:'#16b9cf',description:'Busca el recorrido más corto sin relajar el radio de las curvas.'},
  {id:'people',name:'De cercanía',color:'#ca648c',description:'Busca núcleos intermedios que admitan nuevas paradas.'},
  {id:'earth',name:'De valle',color:'#57b88f',description:'Penaliza cambios de cota, desmontes y suelos urbanizados.'}
];
export function annotate(route,towns,purpose){
  const area=towns?.catchment(route.pts)??{residents:0,places:0,radius:5,stops:[]};
  const stops=area.stops.filter(s=>!route.structures.some(t=>s.km>=t.from-.15&&s.km<=t.to+.15));
  route.catchment={...area,stops};
  route.purpose=purpose;
  const risk=exposure(route);
  route.risk=risk.probability;
  route.reserve=risk.reserve;
  return route;
}
function collision(pts,previous,len){
  const samples=sampleEvery(pts,Math.max(.03,len/14),14,14).pts;
  const tolerance=clamp(len*.004,.02,.36);
  for(const other of previous){
    const fixed=sampleEvery(other.pts,Math.max(.03,len/14),14,14).pts;
    const offsets=fixed.map((p,i)=>distance(p,samples[i]));
    if(Math.max(...offsets)<tolerance*1.6){
      return [fixed[4],fixed[7],fixed[10]];
    }
  }
  return [];
}
export function solution(ground,points,options,towns,purpose,previous=[]){
  const norm=standard(options),settings={purpose,towns,axes:options.axes};
  let path=horizontal(ground,points,norm,settings);
  const avoid=collision(path,previous,lengths(path).at(-1));
  if(avoid.length){
    const different=horizontal(ground,points,norm,{...settings,avoid});
    if(minRadius(different)>=norm.radius*.98)path=different;
  }
  path=localVariants(ground,path,norm,settings,previous);
  return {route:annotate(design(ground,path,norm),towns,purpose),path};
}
export function alternatives(ground,points,options,towns){
  const out=[];
  for(const variant of ALTERNATIVES){
    out.push(solution(ground,points,options,towns,variant.id,out).route);
  }
  return out;
}
