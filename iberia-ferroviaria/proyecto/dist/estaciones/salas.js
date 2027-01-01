// El cubo del modo construir. La planta se divide en salas: cada trozo de suelo llega hasta la pared,
// el cristal, la puerta o el torno que lo cierra. Tocar una sala la llena entera, y la mancha se
// guarda con sus bordes: los que dan a una pared quedan como están y los abiertos se cierran.
import {rad} from './layout.js';
export const PASO=.25;            // lado de la celda, en metros
const ISLA=14;                    // m²: una columna, un banco o un mostrador no dejan agujero

// losas: [{x,z,w,d,angle,clase}] · barreras: tramos [x0,z0,x1,z1…] · cierres: rectángulos que también cortan
export class Salas{
  constructor({losas,barreras=[],cierres=[],mitades=[],segura=()=>false}){
    let x0=1e9,z0=1e9,x1=-1e9,z1=-1e9;
    for(const r of losas){const a=rad(r.angle||0),c=Math.abs(Math.cos(a)),s=Math.abs(Math.sin(a)),w=(r.w*c+r.d*s)/2,d=(r.w*s+r.d*c)/2;x0=Math.min(x0,r.x-w);x1=Math.max(x1,r.x+w);z0=Math.min(z0,r.z-d);z1=Math.max(z1,r.z+d)}
    const I0=this.I0=Math.floor(x0/PASO)-1,J0=this.J0=Math.floor(z0/PASO)-1,W=this.W=Math.ceil(x1/PASO)+1-I0,H=this.H=Math.ceil(z1/PASO)+1-J0;
    const n=this.n=Math.max(0,W*H),suelo=this.suelo=new Uint8Array(n),muro=this.muro=new Uint8Array(n);
    losas.forEach(r=>this.rect(r,(k)=>{if(!suelo[k]||r.clase===1)suelo[k]=r.clase||1},0));
    // Detrás de una fila de tornos empieza otra sala, aunque a los lados no haya pared.
    for(const m of mitades)this.rect(m.sala,k=>{if(suelo[k]===1&&(this.X(k)-m.x)*m.s+(this.Z(k)-m.z)*m.c>.1)suelo[k]=11},0);
    for(const t of barreras)for(let i=0;i+3<t.length;i+=4)this.linea(t[i],t[i+1],t[i+2],t[i+3],k=>{muro[k]=1});
    this.puertas();
    for(const r of cierres)this.rect(r,k=>{muro[k]=1},PASO*.5);
    // Los tramos sueltos de suelo de otra clase (del vestíbulo al andén) también cierran.
    const S=this.S=new Uint8Array(n);
    for(let k=0;k<n;k++)if(suelo[k]&&segura(this.X(k),this.Z(k)))S[k]=1;
    this.etiqueta();
  }
  X(k){return (this.I0+k%this.W+.5)*PASO}
  Z(k){return (this.J0+Math.floor(k/this.W)+.5)*PASO}
  en(x,z){const i=Math.floor(x/PASO)-this.I0,j=Math.floor(z/PASO)-this.J0;return i<0||j<0||i>=this.W||j>=this.H?-1:j*this.W+i}
  rect(r,f,pad){
    const a=rad(r.angle||0),c=Math.cos(a),s=Math.sin(a),w=r.w/2+pad,d=r.d/2+pad,dx=Math.abs(c)*w+Math.abs(s)*d,dz=Math.abs(s)*w+Math.abs(c)*d;
    const i0=Math.max(0,Math.floor((r.x-dx)/PASO)-this.I0),i1=Math.min(this.W-1,Math.floor((r.x+dx)/PASO)-this.I0),j0=Math.max(0,Math.floor((r.z-dz)/PASO)-this.J0),j1=Math.min(this.H-1,Math.floor((r.z+dz)/PASO)-this.J0);
    for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const x=(this.I0+i+.5)*PASO-r.x,z=(this.J0+j+.5)*PASO-r.z;if(Math.abs(x*c-z*s)<=w&&Math.abs(x*s+z*c)<=d)f(j*this.W+i)}
  }
  // Todas las celdas que toca el tramo, sin dejar pasos en diagonal.
  linea(ax,az,bx,bz,f){
    let x=ax/PASO-this.I0,z=az/PASO-this.J0;const X=bx/PASO-this.I0,Z=bz/PASO-this.J0,dx=X-x,dz=Z-z;
    let i=Math.floor(x),j=Math.floor(z);const fi=Math.floor(X),fj=Math.floor(Z),si=Math.sign(dx),sj=Math.sign(dz);
    let tx=dx?((si>0?i+1:i)-x)/dx:1e9,tz=dz?((sj>0?j+1:j)-z)/dz:1e9;const ex=dx?Math.abs(1/dx):1e9,ez=dz?Math.abs(1/dz):1e9;
    for(let n=Math.abs(fi-i)+Math.abs(fj-j);n>=0;n--){
      if(i>=0&&j>=0&&i<this.W&&j<this.H)f(j*this.W+i);
      if(tx<tz){tx+=ex;i+=si}else{tz+=ez;j+=sj}
    }
  }
  // Entre dos tramos de la misma pared, un hueco de hasta cuatro metros es una puerta: cierra la sala.
  puertas(){
    const {W,H,muro,suelo}=this,pon=[];
    const mira=(A,B,en)=>{
      for(let a=0;a<A;a++)for(let b=0,fin=-1,largo=0;b<B;){
        if(!muro[en(a,b)]){b++;continue}
        const ini=b;while(b<B&&muro[en(a,b)])b++;
        const n=b-ini;if(n<3)continue;
        const h=ini-fin;if(fin>=0&&largo>=3&&h>2&&h<=16){let si=true;for(let q=fin;q<ini;q++)if(!suelo[en(a,q)])si=false;if(si)for(let q=fin;q<ini;q++)pon.push(en(a,q))}
        fin=b;largo=n;
      }
    };
    mira(H,W,(j,i)=>j*W+i);mira(W,H,(i,j)=>j*W+i);
    for(const k of pon)muro[k]=1;
  }
  etiqueta(){
    const {W,H,n,suelo,muro,S}=this,E=this.E=new Int32Array(n),pila=new Int32Array(n);this.areas=[0];
    let id=0;
    for(let s=0;s<n;s++){
      if(E[s]||!suelo[s]||muro[s])continue;
      id++;let a=0,p=0;pila[p++]=s;E[s]=id;const t=suelo[s],q=S[s];
      while(p){
        const k=pila[--p],i=k%W;a++;
        if(i>0)ve(k-1);if(i<W-1)ve(k+1);if(k>=W)ve(k-W);if(k<n-W)ve(k+W);
      }
      this.areas.push(a*PASO*PASO);
      function ve(k){if(!E[k]&&suelo[k]===t&&!muro[k]&&S[k]===q){E[k]=id;pila[p++]=k}}
    }
  }
  // Sala bajo un punto. Si se toca justo una columna o una pared, la de al lado.
  sala(x,z){
    const k=this.en(x,z);if(k<0)return 0;if(this.E[k])return this.E[k];
    for(let r=1;r<5;r++)for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++){const q=this.en(x+i*PASO,z+j*PASO);if(q>=0&&this.E[q])return this.E[q]}
    return 0;
  }
  // La mancha de una sala: rectángulos enteros en celdas y los bordes que no cierra ninguna pared.
  mancha(id){
    const {W,H,n,E,muro,suelo,S}=this,M=new Uint8Array(n);let t=0,q=0;
    for(let k=0;k<n;k++)if(E[k]===id){M[k]=1;t=suelo[k];q=S[k]}
    if(!t)return null;
    // La mancha llega hasta el centro de la pared.
    const borde=[];for(let k=0;k<n;k++)if(muro[k]&&suelo[k]&&!M[k]){const i=k%W;if(i&&M[k-1]===1||i<W-1&&M[k+1]===1||k>=W&&M[k-W]===1||k<n-W&&M[k+W]===1)borde.push(k)}
    for(const k of borde)M[k]=2;
    // Lo que queda rodeado y es pequeño (columnas, mostradores) entra también.
    const v=new Uint8Array(n),pila=new Int32Array(n);
    for(let s=0;s<n;s++){
      if(M[s]||v[s]||!suelo[s])continue;
      let p=0,f=0,fuera=false;pila[p++]=s;v[s]=1;const g=[];
      while(p){
        const k=pila[--p],i=k%W;if(f++<ISLA/PASO/PASO+1)g.push(k);
        for(const u of [i?k-1:-1,i<W-1?k+1:-1,k-W,k+W]){if(u<0||u>=n||!suelo[u]){fuera=true;continue}if(!M[u]&&!v[u]){v[u]=1;pila[p++]=u}}
      }
      if(!fuera&&f*PASO*PASO<=ISLA)for(const k of g)M[k]=1;
    }
    // Filas iguales seguidas se juntan en un rectángulo.
    const r=[],abre=new Map();let area=0;
    for(let j=0;j<=H;j++){
      const ya=new Set();
      if(j<H)for(let i=0;i<W;){
        if(!M[j*W+i]){i++;continue}
        let a=i;while(i<W&&M[j*W+i])i++;
        const k=a+'/'+(i-a);ya.add(k);area+=i-a;const u=abre.get(k);if(u)u[3]++;else{const c=[a+this.I0,j+this.J0,i-a,1];abre.set(k,c)}
      }
      for(const [k,c] of abre)if(!ya.has(k)){r.push(...c);abre.delete(k)}
    }
    // Bordes abiertos: celda de la mancha junto a suelo que no es mancha, sin pared de por medio.
    const b=[],libre=(k,u)=>M[k]&&!M[u]&&suelo[u]&&!(muro[k]||muro[u]);
    for(const vert of [true,false]){
      const A=vert?W:H,B=vert?H:W;
      for(let a=1;a<A;a++)for(let c=0,ini=-1;c<=B;c++){
        let si=false;
        if(c<B){const k=vert?c*W+a-1:(a-1)*W+c,u=vert?k+1:k+W;si=libre(k,u)||libre(u,k)}
        if(si&&ini<0)ini=c;else if(!si&&ini>=0){b.push(...(vert?[a+this.I0,ini+this.J0,a+this.I0,c+this.J0]:[ini+this.I0,a+this.J0,c+this.I0,a+this.J0]));ini=-1}
      }
    }
    let x0=1e9,z0=1e9,x1=-1e9,z1=-1e9;for(let i=0;i<r.length;i+=4){x0=Math.min(x0,r[i]);z0=Math.min(z0,r[i+1]);x1=Math.max(x1,r[i]+r[i+2]);z1=Math.max(z1,r[i+1]+r[i+3])}
    return {x0:x0*PASO,z0:z0*PASO,x1:x1*PASO,z1:z1*PASO,celdas:r,abierto:b,area:Math.round(area*PASO*PASO*10)/10,segura:!!q,clase:t};
  }
}

// Mancha guardada, lista para preguntar si un punto está dentro y por dónde se cruza.
export class Mancha{
  constructor({celdas,abierto}){
    let a=1e9,b=1e9,c=-1e9,d=-1e9;
    for(let i=0;i<celdas.length;i+=4){a=Math.min(a,celdas[i]);b=Math.min(b,celdas[i+1]);c=Math.max(c,celdas[i]+celdas[i+2]);d=Math.max(d,celdas[i+1]+celdas[i+3])}
    const W=this.W=c-a,H=this.H=d-b,M=this.M=new Uint8Array(W*H);this.I=a;this.J=b;
    for(let i=0;i<celdas.length;i+=4)for(let j=celdas[i+1]-b,m=celdas[i+3];m--;j++)M.fill(1,j*W+celdas[i]-a,j*W+celdas[i]-a+celdas[i+2]);
    this.x=(a+c)/2*PASO;this.z=(b+d)/2*PASO;this.w=W*PASO;this.d=H*PASO;
    this.tramos=this.contorno(abierto||[]);
  }
  celda(i,j){return i>=0&&j>=0&&i<this.W&&j<this.H&&this.M[j*this.W+i]===1}
  dentro(x,z){return this.celda(Math.floor(x/PASO)-this.I,Math.floor(z/PASO)-this.J)}
  // Instantes (0…1) del tramo a→b en que se entra o se sale.
  cortes(a,b){
    const r=[],ax=a.x/PASO-this.I,az=a.z/PASO-this.J,dx=(b.x-a.x)/PASO,dz=(b.z-a.z)/PASO;
    if(Math.max(ax,ax+dx)<0||Math.min(ax,ax+dx)>this.W||Math.max(az,az+dz)<0||Math.min(az,az+dz)>this.H)return r;
    const t=[];
    if(dx)for(let i=Math.ceil(Math.min(ax,ax+dx));i<=Math.max(ax,ax+dx);i++)if(i>=0&&i<=this.W)t.push((i-ax)/dx);
    if(dz)for(let j=Math.ceil(Math.min(az,az+dz));j<=Math.max(az,az+dz);j++)if(j>=0&&j<=this.H)t.push((j-az)/dz);
    t.sort((p,q)=>p-q);let u=0,va=null;
    for(const v of [...t,1]){
      if(v-u<1e-9)continue;
      const m=(u+v)/2,si=this.celda(Math.floor(ax+dx*m),Math.floor(az+dz*m));
      if(va!==null&&si!==va)r.push(u);va=si;u=v;
    }
    return r;
  }
  contorno(abierto){
    const A=new Set(),r=[];
    for(let i=0;i<abierto.length;i+=4){const [x0,z0,x1,z1]=abierto.slice(i,i+4);if(x0===x1)for(let z=z0;z<z1;z++)A.add('v'+x0+'/'+z);else for(let x=x0;x<x1;x++)A.add('h'+x+'/'+z0)}
    for(const vert of [true,false]){
      const P=vert?this.W:this.H,Q=vert?this.H:this.W;
      for(let p=0;p<=P;p++){
        let ini=-1,tipo=0;
        for(let q=0;q<=Q;q++){
          let t=0;
          if(q<Q){const a=vert?this.celda(p-1,q):this.celda(q,p-1),b=vert?this.celda(p,q):this.celda(q,p);if(a!==b)t=(A.has(vert?'v'+(p+this.I)+'/'+(q+this.J):'h'+(q+this.I)+'/'+(p+this.J))?1:2)*(a?1:-1)}
          if(t===tipo)continue;
          if(tipo){const k=(vert?this.J:this.I),e=(p+(vert?this.I:this.J))*PASO,s=(ini+k)*PASO,f=(q+k)*PASO;r.push({a:vert?{x:e,z:s}:{x:s,z:e},b:vert?{x:e,z:f}:{x:f,z:e},abierto:Math.abs(tipo)===1,angle:vert?90:0})}
          tipo=t;ini=q;
        }
      }
    }
    return r;
  }
}
