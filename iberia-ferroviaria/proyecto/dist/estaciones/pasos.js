// Pasos inferiores y pasarelas. Hay planos en los que las escaleras y el ascensor de un andén ocupan
// todo el ancho del paso y lo cortan: a pie no se llegaba al andén siguiente. Aquí se ensancha el paso
// por su lado más libre hasta dejar un pasillo corrido junto a los desembarcos.
const PASILLO=2.5,MINIMO=1.9,TOPE=7;
const grados=a=>((a||0)%180+180)%180;

export function ensanchaPasos(halls,features){
  const cambios=[];
  for(const h of halls){
    const g=grados(h.angle),recto=g<.5||g>179.5,cruzado=Math.abs(g-90)<.5;
    if(!recto&&!cruzado)continue;
    const W=recto?h.w:h.d,D=recto?h.d:h.w,enX=W>=D;
    const largo=enX?'x':'z',corto=enX?'z':'x',L=Math.max(W,D),A=Math.min(W,D);
    if(L<A*2||A>22)continue;
    const piezas=[];
    for(const f of features){
      if(f.to==null||!['stairs','escalator','lift'].includes(f.kind)||f.level!==h.level&&f.to!==h.level)continue;
      const a=(f.angle||0)*Math.PI/180,c=Math.abs(Math.cos(a)),s=Math.abs(Math.sin(a));
      const mx=(c*f.w+s*f.d)/2,mz=(s*f.w+c*f.d)/2,ml=enX?mx:mz,mc=enX?mz:mx;
      const u=f[largo]-h[largo],v=f[corto]-h[corto];
      if(Math.abs(u)-ml>L/2||Math.abs(v)-mc>A/2-.3)continue;
      piezas.push({u0:u-ml-.25,u1:u+ml+.25,v0:v-mc-.25,v1:v+mc+.25});
    }
    if(piezas.length<2)continue;
    piezas.sort((p,q)=>p.u0-q.u0);
    const grupos=[];
    for(const p of piezas){
      const q=grupos.at(-1);
      if(q&&p.u0<q.u1+.9){q.u1=Math.max(q.u1,p.u1);q.p.push(p)}else grupos.push({u0:p.u0,u1:p.u1,p:[p]});
    }
    // Lo que ocupa cada extremo del paso no corta nada: detrás no hay adónde ir.
    const estorban=grupos.filter((q,i)=>i>0&&i<grupos.length-1||i===0&&q.u0+L/2>4&&grupos.length>1||i===grupos.length-1&&L/2-q.u1>4&&grupos.length>1);
    const borde=[0,0];let falta=false;
    for(const q of estorban){
      const o=q.p.map(p=>[p.v0,p.v1]).sort((a,b)=>a[0]-b[0]);
      let v=-A/2,hueco=0;for(const [a,b] of [...o,[A/2,A/2]]){hueco=Math.max(hueco,a-v);v=Math.max(v,b)}
      if(hueco<MINIMO)falta=true;
      borde[0]=Math.max(borde[0],PASILLO-(o[0][0]+A/2));
      borde[1]=Math.max(borde[1],PASILLO-(A/2-Math.max(...o.map(r=>r[1]))));
    }
    if(!falta)continue;
    const lado=borde[0]<=borde[1]?0:1,mas=borde[lado];
    if(!(mas>.05&&mas<TOPE))continue;
    if(enX===recto)h.d+=mas;else h.w+=mas;
    h[corto]+=(lado?1:-1)*mas/2;
    cambios.push({hall:h,mas,lado});
  }
  return cambios;
}

// En un andén estrecho la escalera deja sitio para pasar por al menos uno de sus lados. Si el plano la
// dibuja casi tan ancha como el andén, lo partía en dos mitades incomunicadas.
const LADO=1.12;
export function estrechaAccesos(platforms,features){
  for(const f of features){
    if(f.to==null||!['stairs','escalator','lift'].includes(f.kind)||grados(f.angle)>.5&&grados(f.angle)<179.5)continue;
    for(const p of platforms){
      if(p.level!==f.level&&p.level!==f.to||p.angle&&grados(p.angle)>.5)continue;
      if(Math.abs(f.x-p.x)>p.w/2||Math.abs(f.z-p.z)>p.d/2)continue;
      const a=f.x-f.w/2-(p.x-p.w/2),b=p.x+p.w/2-f.x-f.w/2;
      if(Math.max(a,b)>=LADO||p.w<(f.kind==='lift'?3.1:2.4))continue;
      const w=Math.min(f.w,f.kind==='lift'?Math.max(1.9,p.w-LADO*2):Math.max(Math.min(1.6,p.w-LADO-.04),p.w-LADO*2));
      f.w=w;if(f.kind==='lift')f.d=Math.min(f.d,Math.max(2.1,w));
      // Centrada si caben los dos pasillos; si no, arrimada a un borde.
      f.x=p.w-w>=LADO*2-.02?p.x:p.x+(a<=b?-1:1)*(p.w/2-w/2-Math.min(.45,Math.max(.03,p.w-w-LADO-.02)));
    }
  }
}
