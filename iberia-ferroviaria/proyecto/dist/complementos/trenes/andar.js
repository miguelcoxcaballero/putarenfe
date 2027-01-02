// Por dónde se pisa dentro de un coche. Sale de la misma malla que se ve: el suelo, los escalones y las
// rampas son triángulos casi horizontales con sitio para una persona encima; las paredes, mamparas,
// mesas y butacas, lo que queda a la altura del cuerpo. Se guarda en casillas de cinco centímetros,
// una vez por tipo de coche, y se levanta a trozos para no quitarle tiempo a ningún cuadro.
export const CASILLA=.05,ALTURA=1.697;
export const CUERPO=.12;
const CAPAS=3,TRAMO=.07,SUBE=.43,BAJA=.5,LIBRE=1.6;
// La chapa y el bastidor no cuentan: por dentro todo va forrado.
const clases=new Set(['tapizado','satinado','metal','vidrio','vidrio_claro','interior_luz','luz_puerta']);
const {floor,ceil,min,max,abs,hypot}=Math;

// Recorta un polígono [x,y,z,…] por un plano de X (0) o Z (2).
function corta(P,eje,cota,s){
  const r=[];let n=P.length;if(!n)return r;
  let a=n-3,da=(P[a+eje]-cota)*s;
  for(let b=0;b<n;b+=3){
    const db=(P[b+eje]-cota)*s;
    if(da<0!==db<0){const t=da/(da-db);r.push(P[a]+(P[b]-P[a])*t,P[a+1]+(P[b+1]-P[a+1])*t,P[a+2]+(P[b+2]-P[a+2])*t)}
    if(db>=0)r.push(P[b],P[b+1],P[b+2]);
    a=b;da=db;
  }
  return r;
}

export class Planta{
  constructor(v){
    this.v=v;this.x0=-(v.ancho||3)/2-.1;this.nx=ceil(-2*this.x0/CASILLA);this.nz=ceil(v.largo/CASILLA)+1;
    const n=this.nx*this.nz;
    this.bajo=new Uint32Array(n);this.alto=new Uint32Array(n);this.suelos=new Float32Array(n*CAPAS).fill(NaN);
    this.posibles=new Map();this.cristales=[];this.paso={ini:null,fin:null};this.lista=false;
  }
  marca(k,y0,y1){
    const a=max(0,floor(y0/TRAMO)),b=min(63,floor(y1/TRAMO));
    for(let i=a;i<=b;i++)if(i<32)this.bajo[k]|=1<<i;else this.alto[k]|=1<<i-32;
  }
  // ¿Hay algo entre esas dos alturas?
  lleno(k,y0,y1){
    const a=max(0,ceil(y0/TRAMO-.001)),b=min(63,floor(y1/TRAMO)-1);
    if(a>b)return false;
    const bits=(i,j)=>i>j?0:(j-i===31?0xffffffff:(1<<j-i+1)-1<<i)>>>0;
    return !!(a<32&&this.bajo[k]&bits(a,min(31,b))||b>=32&&this.alto[k]&bits(max(0,a-32),b-32));
  }
  triangulo(T,pisa){
    const {nx,nz,x0}=this,h=CASILLA;
    const ya=min(T[1],T[4],T[7]),yb=max(T[1],T[4],T[7]);if(yb<.3||ya>4.3)return;
    // La puerta de vidrio de la sala es automática: ni ella ni su tirador cortan el paso.
    for(const q of this.cristales)if(ya>q.y-.03&&yb>q.y+.14&&yb<q.y+1.995&&abs(T[0])<.455&&abs(T[3])<.455&&abs(T[6])<.455&&
      abs(T[2]-q.z)<.19&&abs(T[5]-q.z)<.19&&abs(T[8]-q.z)<.19)return;
    const ux=T[3]-T[0],uy=T[4]-T[1],uz=T[5]-T[2],vx=T[6]-T[0],vy=T[7]-T[1],vz=T[8]-T[2];
    const ex=uy*vz-uz*vy,ey=uz*vx-ux*vz,ez=ux*vy-uy*vx,l=hypot(ex,ey,ez);if(l<1e-9)return;
    if(this.libres&&yb-ya>.1&&this.libres.some(([a,b,c,d])=>min(T[0],T[3],T[6])>a&&max(T[0],T[3],T[6])<b&&min(T[2],T[5],T[8])>c&&max(T[2],T[5],T[8])<d))return;
    const llano=pisa&&abs(ey)/l>.83,tumbado=abs(ey)/l>.25,vuelo=(abs(ex)+abs(ez))/abs(ey)*h*.5;let celdas=0;
    const i0=max(0,floor((min(T[0],T[3],T[6])-x0)/h)),i1=min(nx-1,floor((max(T[0],T[3],T[6])-x0)/h));
    const k0=max(0,floor(min(T[2],T[5],T[8])/h)),k1=min(nz-1,floor(max(T[2],T[5],T[8])/h));
    for(let k=k0;k<=k1;k++){
      let q=k0===k1?T:corta(corta(T,2,k*h,1),2,(k+1)*h,-1);if(q.length<9&&k0!==k1)continue;
      let xa=Infinity,xb=-Infinity;for(let j=0;j<q.length;j+=3){xa=min(xa,q[j]);xb=max(xb,q[j])}
      const a=max(i0,floor((xa-x0)/h)),b=min(i1,floor((xb-x0)/h));celdas+=b-a+1;
      let qa=Infinity,qb=-Infinity;if(tumbado)for(let j=1;j<q.length;j+=3){qa=min(qa,q[j]);qb=max(qb,q[j])}
      for(let i=a;i<=b;i++){
        let lo=Infinity,hi=-Infinity;
        if(tumbado){
          // El plano del triángulo en el centro de la casilla y lo que sube o baja hasta sus bordes.
          const y=T[1]-(ex*(x0+(i+.5)*h-T[0])+ez*((k+.5)*h-T[2]))/ey;
          lo=max(qa,y-vuelo);hi=min(qb,y+vuelo);if(lo>hi)lo=hi=y<qa?qa:qb;
        }else{
          const p=a===b?q:corta(corta(q,0,x0+i*h,1),0,x0+(i+1)*h,-1);if(!p.length)continue;
          for(let j=1;j<p.length;j+=3){lo=min(lo,p[j]);hi=max(hi,p[j])}
        }
        const c=k*nx+i;this.marca(c,lo,hi);
        if(llano){const s=this.posibles.get(c);if(s)s.push(hi);else this.posibles.set(c,[hi])}
      }
    }
    return celdas;
  }
  *malla(grupos,M=null,pisa=true){
    const T=new Float64Array(9);let n=0;
    for(const g of grupos||[]){
      if(!clases.has(g.clase))continue;
      const {pos:p,ind:t}=g;
      for(let i=0;i<t.length;i++){
        const a=t[i]*3,j=i%3*3,x=p[a],y=p[a+1],z=p[a+2];
        if(M){T[j]=M[0]*x+M[4]*y+M[8]*z+M[12];T[j+1]=M[1]*x+M[5]*y+M[9]*z+M[13];T[j+2]=M[2]*x+M[6]*y+M[10]*z+M[14]}
        else{T[j]=x;T[j+1]=y;T[j+2]=z}
        if(i%3===2&&(n+=12+(this.triangulo(T,pisa)||0))>6000){n=0;yield}
      }
    }
  }
  // Las puertas de vidrio entre vestíbulo y sala, y si el testero de cada extremo está abierto.
  *huecos(grupos){
    const v=this.v;const tapa={ini:[0,0],fin:[0,0]};let n=0;
    for(const g of grupos||[]){
      const {pos:p,ind:t}=g,vidrio=g.clase==='vidrio_claro';if(!vidrio&&g.clase!=='carroceria')continue;
      for(let i=0;i<t.length;i+=3){
        const a=t[i]*3,b=t[i+1]*3,c=t[i+2]*3,z=p[a+2];if(++n%8000===0)yield;
        if(abs(p[b+2]-z)>.012||abs(p[c+2]-z)>.012)continue;
        if(vidrio){
          const y0=min(p[a+1],p[b+1],p[c+1]),y1=max(p[a+1],p[b+1],p[c+1]),x0=min(p[a],p[b],p[c]),x1=max(p[a],p[b],p[c]);
          if(y1-y0>1.9&&y1-y0<2.06&&abs(x0+.42)<.02&&abs(x1-.42)<.02&&!this.cristales.some(q=>abs(q.z-z)<.02))this.cristales.push({z,y:y0});
        }else if(z<.12||z>v.largo-.12){
          // ¿Cubre este triángulo el centro del paso, en el piso normal o en el alto?
          for(const [k,y] of [[0,2.2],[1,3.1]]){
            const s=(i,j)=>p[i]*(p[j+1]-y)-p[j]*(p[i+1]-y),d=s(a,b),e=s(b,c),f=s(c,a);
            if(d>=0&&e>=0&&f>=0||d<=0&&e<=0&&f<=0)tapa[z<.12?'ini':'fin'][k]=1;
          }
        }
      }
    }
    this.tapa={ini:tapa.ini[0]&&tapa.ini[1],fin:tapa.fin[0]&&tapa.fin[1]};
  }
  // Los suelos buenos son los que dejan pasar a alguien de pie.
  cierra(){
    // El falso techo del vestíbulo cruza el hueco de la escalera: ahí no cuenta.
    for(const [a,b,c,d,y0,y1] of this.libres||[])if(y1)for(let z=c;z<d;z+=CASILLA)for(let x=a;x<b;x+=CASILLA){
      const k=this.casilla(x,z);if(k>=0)for(let i=ceil(y0/TRAMO);i<=y1/TRAMO;i++)if(i<32)this.bajo[k]&=~(1<<i);else this.alto[k]&=~(1<<i-32);
      const s=this.posibles.get(k);if(s)this.posibles.set(k,s.filter(y=>y<y1-.1||y>y1));
    }
    for(const [k,s] of this.posibles){
      s.sort((a,b)=>b-a);let n=0,ultimo=Infinity;
      for(const y of s){
        if(n===CAPAS||ultimo-y<.12)continue;
        if(y>2.95||this.lleno(k,y+.16,y+LIBRE))continue;      // ni el tejado ni donde no se cabe de pie
        this.suelos[k*CAPAS+n++]=y;ultimo=y;
      }
    }
    const busca=(z,d)=>{
      for(let i=0;i<16;i++,z+=d)for(const y of [1.45,1.15,.85,.55,2.5]){const s=this.suelo(0,z,y);if(s>0&&!this.choca(0,z,s))return {z,y:s}}
      return null;
    };
    if(!this.tapa.ini)this.paso.ini=busca(.075,CASILLA);
    if(!this.tapa.fin)this.paso.fin=busca(this.v.largo-.075,-CASILLA);
    this.posibles=null;this.lista=true;
  }
  casilla(x,z){
    const i=floor((x-this.x0)/CASILLA),k=floor(z/CASILLA);
    return i<0||k<0||i>=this.nx||k>=this.nz?-1:k*this.nx+i;
  }
  // El suelo al que se llega desde la altura y: se sube un peldaño o se baja, no se salta de piso.
  suelo(x,z,y){
    const c=this.casilla(x,z);if(c<0)return NaN;
    let mejor=NaN;
    for(let i=0;i<CAPAS;i++){const s=this.suelos[c*CAPAS+i];if(s<=y+SUBE&&s>=y-BAJA&&!(mejor>=s))mejor=s}
    return mejor;
  }
  choca(x,z,y,r=CUERPO){
    if(this.libres?.some(([a,b,c,d])=>x>a&&x<b&&z>c&&z<d))r*=.55;
    const {nx,nz,x0}=this,h=CASILLA,a=max(0,floor((x-r-x0)/h)),b=min(nx-1,floor((x+r-x0)/h)),c=max(0,floor((z-r)/h)),d=min(nz-1,floor((z+r)/h));
    for(let k=c;k<=d;k++)for(let i=a;i<=b;i++){
      const dx=max(0,x0+i*h-x,x-x0-(i+1)*h),dz=max(0,k*h-z,z-(k+1)*h);
      if(dx*dx+dz*dz<r*r&&this.lleno(k*nx+i,y+SUBE+.02,y+1.36))return true;
    }
    return false;
  }
  // Aire sobre la cabeza, para agacharse bajo un dintel.
  techo(x,z,y){
    let t=y+2.2;
    for(const [a,b] of [[0,0],[.12,0],[-.12,0],[0,.12],[0,-.12]]){
      const c=this.casilla(x+a,z+b);if(c<0)continue;
      for(let i=ceil((y+1.45)/TRAMO);i*TRAMO<t&&i<64;i++)if(i<32?this.bajo[c]>>>i&1:this.alto[c]>>>i-32&1){t=i*TRAMO;break}
    }
    return t;
  }
}
// Jambas y barandas que en la maqueta estrechan la escalera de los coches de dos pisos: no cortan el paso.
const entornos={ouigo:v=>v.puertas?.length?[[-1.3,-.28,1.3,4.06],[-1.3,-.56,1.3,3.75,2.15,2.75],[-.52,.52,1.9,3.75,2.5,2.75]].map(([a,b,c,d,...y])=>v.id==='extremo'?[a,b,v.largo-d,v.largo-c,...y]:[a,b,c,d,...y]):null,
  s452:v=>v.id==='doble'?[[-1.2,-.04,4.6,5.1],[-1.2,-.04,13.03,13.54]]:null};
// Levanta la planta de un tipo de coche paso a paso: for(const _ of levanta(…)) cede el hilo cuando convenga.
export function* levanta(v,nivel,tren='',planta=new Planta(v)){
  planta.libres=entornos[tren]?.(v)||null;
  yield* planta.huecos(nivel.mallas[v.id]);
  yield* planta.malla(nivel.mallas[v.id]);
  const d=nivel.vehiculos[v.id];
  for(const i of d.instancias){
    if(i.movil!==undefined||i.union||i.bogie||i.radio||i.partes||i.rotor)continue;
    yield* planta.malla(nivel.mallas[i.pieza],i.M?.elements,false);
  }
  planta.cierra();return planta;
}

// El tren entero en recto: z desde el morro, x a la derecha. Entre coche y coche se pasa por el fuelle
// y a la calle se sale por el hueco de una puerta abierta.
export class Andable{
  constructor(coches,nivel,tren=''){
    this.coches=coches;this.nivel=nivel;this.tren=tren;
    // Las plantas son del modelo: las comparten todos los trenes de la serie.
    this.plantas=nivel.plantas||=new Map();this.obras=nivel.obras||=new Map();
    this.puertas=coches.flatMap((c,i)=>(c.v.puertas||[]).flatMap(p=>(p.lados==='ambos'?[1,-1]:[p.lados==='derecho'?1:-1])
      .map(l=>({coche:i,z:c.girado?c.z1-p.z:c.z0+p.z,lado:c.girado?-l:l,medio:p.ancho/2,y:p.y0,fuera:c.v.ancho/2}))));
  }
  get listo(){return this.coches.every(c=>this.plantas.get(c.v.id)?.lista)}
  hay(z){return !!this.plantas.get(this.coches[this.coche(z)].v.id)}
  // Avanza lo que quepa en esos milisegundos, empezando por el coche más cercano a z.
  prepara(z=0,ms=Infinity){
    const t=performance.now();
    while(!this.listo){
      const i=this.coche(z),faltan=this.coches.map((c,k)=>({c,d:abs(k-i)})).filter(q=>!this.plantas.get(q.c.v.id)).sort((a,b)=>a.d-b.d),v=faltan[0].c.v;
      let g=this.obras.get(v.id);if(!g)this.obras.set(v.id,g=levanta(v,this.nivel,this.tren));
      let r;do r=g.next();while(!r.done&&performance.now()-t<ms);
      if(!r.done)return false;
      this.plantas.set(v.id,r.value);this.obras.delete(v.id);
      if(performance.now()-t>=ms)return this.listo;
    }
    return true;
  }
  techo(x,z,y){
    const c=this.coches[this.coche(z)],p=this.plantas.get(c.v.id);
    return p?p.techo(c.girado?-x:x,c.girado?c.z1-z:z-c.z0,y):y+2.2;
  }
  coche(z){
    let i=this.coches.findIndex(c=>z<c.z1);if(i<0)i=this.coches.length-1;
    if(i&&z<(this.coches[i-1].z1+this.coches[i].z0)/2)i--;
    return i;
  }
  extremo(i,cola){
    const c=this.coches[i];if(!c)return null;
    const p=this.plantas.get(c.v.id)?.paso?.[cola!==c.girado?'fin':'ini'];
    return p&&{z:c.girado?c.z1-p.z:c.z0+p.z,y:p.y};
  }
  puerta(x,z,holgura=CUERPO){
    return this.puertas.find(p=>p.lado*x>0&&abs(z-p.z)<p.medio-holgura);
  }
  // Altura del suelo en ese punto, o NaN si no se cabe. abre(lado) dice si esas puertas dejan pasar.
  pisa(x,z,y,abre,anden=.68){
    const i=this.coche(z),c=this.coches[i],a=abs(x),medio=c.v.ancho/2;
    if(a>medio-.3){
      const p=this.puerta(x,z);if(!p||!abre?.(p.lado))return NaN;
      if(a>medio+.06)return anden;
      const s=this.plantas.get(c.v.id).suelo(c.girado?-(medio-.34)*p.lado:(medio-.34)*p.lado,c.girado?c.z1-z:z-c.z0,max(y,p.y-.2));
      return s>0?s:p.y;
    }
    for(const k of [i-1,i]){
      const A=this.extremo(k,true),B=this.extremo(k+1,false);
      if(!A||!B||z<A.z||z>B.z)continue;
      if(a>.25)return NaN;
      const s=A.y+(B.y-A.y)*(z-A.z)/(B.z-A.z);
      return abs(s-y)<.55?s:NaN;
    }
    const pl=this.plantas.get(c.v.id),lx=c.girado?-x:x,lz=c.girado?c.z1-z:z-c.z0;
    if(!pl?.lista||lz<0||lz>c.v.largo)return NaN;
    const s=pl.suelo(lx,lz,y);
    return s>0&&!pl.choca(lx,lz,s)?s:NaN;
  }
}
