// Atmósfera física calculada en la CPU: dispersión de Rayleigh y de Mie, absorción
// del ozono y una estimación de la dispersión múltiple. De aquí salen TODOS los
// colores de la escena: cielo, luz del sol, luz ambiente y bruma, así que siempre
// casan entre sí. Sin dependencias; se puede probar en Node.
//
// Unidades: kilómetros; la irradiancia solar fuera de la atmósfera es SOL.
export const SOL=10;
const RT=6360,RA=6460;
const BR=[5.802e-3,13.558e-3,33.1e-3],BM=3.996e-3,BMX=4.44e-3,OZ=[.65e-3,1.881e-3,.085e-3];
const HR=8,HM=1.2,G=.78,PI=Math.PI;
export const AZ=48,EL=40;

const NT=64,NH=24;
let tabla=null;
// Espesor óptico hacia el espacio desde la altura h con coseno cenital m.
function opaco(h,m,pasos,sale){
  const r=RT+h,b=r*m,disc=b*b-r*r+RA*RA,largo=-b+Math.sqrt(Math.max(0,disc));
  // Rayo que choca con la Tierra: sin sol, con una transición suave.
  let ry=0,mi=0,oz=0;const dt=largo/pasos;
  for(let i=0;i<pasos;i++){
    const t=(i+.5)*dt,a=Math.max(0,Math.sqrt(r*r+t*t+2*r*t*m)-RT);
    ry+=Math.exp(-a/HR);mi+=Math.exp(-a/HM);oz+=Math.max(0,1-Math.abs(a-25)/15);
  }
  for(let c=0;c<3;c++)sale[c]=Math.exp(-(BR[c]*ry+BMX*turbidez*mi+OZ[c]*oz)*dt);
}
let turbidez=1;
function prepara(t){
  if(tabla&&turbidez===t)return;
  turbidez=t;tabla=new Float32Array(NT*NH*3);
  const s=[0,0,0];
  for(let j=0;j<NH;j++){
    const h=100*(j/(NH-1))**2;
    for(let i=0;i<NT;i++){
      const u=i/(NT-1)*2-1,m=Math.sign(u)*u*u;            // más resolución en el horizonte
      opaco(h,Math.max(m,-Math.sqrt(1-(RT/(RT+h))**2)-.012),40,s);
      tabla.set(s,(j*NT+i)*3);
    }
  }
}
function transmite(h,m,sale){
  const hz=-Math.sqrt(Math.max(0,1-(RT/(RT+h))**2));
  const visible=Math.min(1,Math.max(0,(m-hz+.0055)/.011));  // medio disco solar
  if(visible<=0){sale[0]=sale[1]=sale[2]=0;return}
  const u=(Math.sign(m)*Math.sqrt(Math.abs(m))+1)*.5*(NT-1),v=Math.sqrt(Math.min(1,Math.max(0,h/100)))*(NH-1);
  const i=Math.min(NT-2,Math.floor(u)),j=Math.min(NH-2,Math.floor(v)),a=u-i,b=v-j;
  for(let c=0;c<3;c++){
    const q=(x,y)=>tabla[(y*NT+x)*3+c];
    sale[c]=visible*((q(i,j)*(1-a)+q(i+1,j)*a)*(1-b)+(q(i,j+1)*(1-a)+q(i+1,j+1)*a)*b);
  }
}
export const elevacionDe=v=>PI*.5*v*v;                    // fila de la tabla → altura
export const filaDe=el=>Math.sqrt(Math.max(0,el)/(PI*.5));

// Devuelve la tabla de radiancia del cielo (azimut relativo al sol × altura), el
// color del sol en el suelo y las irradiancias que usa la luz ambiente.
export function atmosfera({elevacion,turbio=1.15,suelo=.2,pasos=22}){
  prepara(turbio);
  const h0=.45,r0=RT+h0,ms=Math.sin(elevacion),ce=Math.cos(elevacion);
  const datos=new Float32Array(AZ*EL*4),T=[0,0,0],media=[0,0,0];
  const recorre=(multiple)=>{
    let peso=0;const suma=[0,0,0];
    for(let j=0;j<EL;j++){
      const el=elevacionDe((j+.5)/EL),se=Math.sin(el),co=Math.cos(el);
      const b=r0*se,largo=-b+Math.sqrt(b*b-r0*r0+RA*RA);
      const dw=co*((elevacionDe((j+1)/EL)-elevacionDe(j/EL)))*se;
      for(let i=0;i<AZ;i++){
        const az=PI*(i+.5)/AZ,nu=se*ms+co*ce*Math.cos(az);
        const pr=3/(16*PI)*(1+nu*nu);
        const pm=3/(8*PI)*((1-G*G)*(1+nu*nu))/((2+G*G)*Math.pow(1+G*G-2*G*nu,1.5));
        let tr=1,tg=1,tb=1,R=0,V=0,A=0,prev=0;
        for(let k=0;k<pasos;k++){
          const f=(k+1)/pasos,t1=largo*f*f,dt=t1-prev,t=prev+dt*.5;prev=t1;
          const r=Math.sqrt(r0*r0+t*t+2*r0*t*se),a=Math.max(0,r-RT);
          const dr=Math.exp(-a/HR),dm=Math.exp(-a/HM)*turbidez,doz=Math.max(0,1-Math.abs(a-25)/15);
          // coseno del sol en ese punto: (r0·cenit + t·dir)·sol / r
          transmite(a,(r0*ms+t*nu)/r,T);
          const s0=BR[0]*dr,s1=BR[1]*dr,s2=BR[2]*dr,sm=BM*dm;
          const e0=Math.exp(-(s0+BMX*dm+OZ[0]*doz)*dt),e1=Math.exp(-(s1+BMX*dm+OZ[1]*doz)*dt),e2=Math.exp(-(s2+BMX*dm+OZ[2]*doz)*dt);
          const m0=multiple?multiple[0]:0,m1=multiple?multiple[1]:0,m2=multiple?multiple[2]:0;
          R+=tr*(1-e0)/Math.max(1e-9,s0+BMX*dm+OZ[0]*doz)*((s0*pr+sm*pm)*T[0]*SOL+(s0+sm)*m0);
          V+=tg*(1-e1)/Math.max(1e-9,s1+BMX*dm+OZ[1]*doz)*((s1*pr+sm*pm)*T[1]*SOL+(s1+sm)*m1);
          A+=tb*(1-e2)/Math.max(1e-9,s2+BMX*dm+OZ[2]*doz)*((s2*pr+sm*pm)*T[2]*SOL+(s2+sm)*m2);
          tr*=e0;tg*=e1;tb*=e2;
        }
        const q=(j*AZ+i)*4;datos[q]=R;datos[q+1]=V;datos[q+2]=A;datos[q+3]=1;
        suma[0]+=R*dw;suma[1]+=V*dw;suma[2]+=A*dw;peso+=dw;
      }
    }
    return suma.map(v=>v/peso);
  };
  const una=recorre(null),sol=[0,0,0];
  transmite(h0,ms,sol);
  // La luz ya dispersada (y la que devuelve el suelo) vuelve a dispersarse.
  const k=[0,1,2].map(c=>una[c]*.95+suelo*(una[c]+sol[c]*SOL*Math.max(0,ms)/PI)*.45);
  const dos=recorre(k);
  for(let c=0;c<3;c++)media[c]=dos[c];
  const horizonte=[0,0,0];
  for(let i=0;i<AZ;i++)for(let c=0;c<3;c++)horizonte[c]+=datos[(3*AZ+i)*4+c]/AZ;
  return {datos,sol:sol.map(v=>v*SOL),cielo:media,horizonte};
}
