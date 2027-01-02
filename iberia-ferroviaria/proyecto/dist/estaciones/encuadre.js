// Encuadre de la fachada: tres cuartos hacia la entrada principal, desde la calle. Es el mismo
// punto de vista con el que se hacen las fotos de las listas, así la ficha y la visita coinciden.
import {localPoint,worldPoint} from './structure.js';
import {surfacePlan} from './subsuelo.js';

// Dos edificios cuya calle obliga a colocarse a mano.
const AMANO={'08223':[[-62,9,-262],[6,8,-186]],'37200':[[-96,7,-4],[-46,7.5,-20]]};

// Lo que queda entre la cámara y la fachada no se planta: un árbol a dos metros tapaba el edificio entero.
// Estas once llevan sus propias cámaras.
const MEDIDAS=new Set(['03216','04040','13200','17000','18000','51003','54413','60000','65000','71801','79400','92102']);
export function despejado(layout){
  const f=!MEDIDAS.has(layout.id)&&frente(layout);if(!f)return()=>true;
  const [[x,,z],[u,,w]]=f,L=Math.hypot(u-x,w-z)||1,dx=(u-x)/L,dz=(w-z)/L;
  return (px,pz)=>{const a=(px-x)*dx+(pz-z)*dz,b=Math.abs((px-x)*dz-(pz-z)*dx);return a<-5||a>L-3||b>5+Math.max(0,a)*.5};
}

export function frente(layout,aspecto=16/9){
  if(AMANO[layout.id])return AMANO[layout.id];
  const aleja=Math.min(2.1,Math.max(1,1.6/aspecto)),{street,portals}=surfacePlan(layout);
  if(portals.length&&!layout.byId.has('P0')){
    const p=portals.find(p=>/Sol$/.test(p.entry))||portals[0],a=p.angle*Math.PI/180;
    const q=(x,z)=>[p.x+Math.cos(a)*x+Math.sin(a)*z,p.z-Math.sin(a)*x+Math.cos(a)*z],c=q(8,p.d/2+13*aleja),t=q(0,-2);
    return [[c[0],street+4,c[1]],[t[0],street+1.6,t[1]]];
  }
  const superficie=layout.halls.filter(r=>r.y>-1);let mejor=null;
  for(const f of layout.features){
    if(f.kind!=='entry')continue;
    for(const r of superficie){
      if(r.level!==f.level)continue;
      const q=localPoint(r,f.x,f.z),dx=Math.abs(Math.abs(q.x)-r.w/2),dz=Math.abs(Math.abs(q.z)-r.d/2);
      const X=dx<3&&Math.abs(q.z)<r.d/2,Z=dz<3&&Math.abs(q.x)<r.w/2;
      if(!X&&!Z)continue;
      const lado=X&&(!Z||dx<dz),L=lado?r.d:r.w,s=Math.sign(lado?q.x:q.z);
      const P=(t,n)=>{const k=lado?worldPoint(r,s*(r.w/2+n),q.z+t):worldPoint(r,q.x+t,s*(r.d/2+n));return [k.x,k.z]};
      // Mejor una fachada sin vías en superficie entre la cámara y la puerta.
      const libre=[6,14,22].every(n=>{const [x,z]=P(0,n);return !layout.levels.some(v=>v.y>-1&&v.tracks.some(t=>Math.abs(t.x-x)<4&&z>t.z0&&z<t.z1))});
      const nota=Math.min(L,60)*Math.min(r.h,14)*(libre?3:1)*(/principal|plaza|hist/i.test(f.name)?1.4:1);
      if(!mejor||nota>mejor.nota)mejor={nota,r,q,L,P};
    }
  }
  if(mejor){
    const {r,q,L,P}=mejor,M=Math.min(L,48),c=(Math.abs(q.z)<r.d/2&&L===r.d?-q.z:-q.x)*.35,S=c>=0?1:-1;
    const ojo=P(c-S*M*.38*aleja,(M*.62+8)*aleja),mira=P(c,0);
    return [[ojo[0],r.y+Math.min(6.5,2.6+r.h*.28),ojo[1]],[mira[0],r.y+Math.max(2.6,r.h*.42),mira[1]]];
  }
  if(superficie.length){
    const r=superficie[0],k=worldPoint(r,-r.w/2-26*aleja,r.d*.3);
    return [[k.x,r.y+7,k.z],[r.x,r.y+3,r.z]];
  }
  // Apeadero sin edificio: el andén visto desde un extremo, con su marquesina.
  const v=[...layout.levels].filter(v=>v.platforms?.length).sort((a,b)=>b.y-a.y)[0];
  if(!v)return null;
  const p=[...v.platforms].sort((a,b)=>b.w*b.d-a.w*a.d)[0],s=Math.sign(p.x)||1;
  return [[p.x+s*(p.w/2+9),v.y+4.6,p.z+30],[p.x,v.y+2,p.z+4]];
}
