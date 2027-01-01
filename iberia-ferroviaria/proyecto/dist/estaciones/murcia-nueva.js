// Estación nueva de Murcia del Carmen, sobre la losa del soterramiento. Medida en la planta del concurso de la plaza y
// en las fotos de la obra: nave de 56 × 104 m con dos filas de seis lucernarios, anillo de panel blanco, ventanal corrido
// bajo unas cerchas tubulares y, hacia la plaza, una losa quebrada que se levanta en punta.
import {span} from './geometry.js';
import {contains,worldPoint,paired,glazedSide} from './structure.js';
const blanco=0xf1f0ec,panelB=0xe7e7e3,tubo=0xece9df,canto=0xf6f5f1,sofito=0xc79c64,marco=0x8c9497,gris=0x5d666a;

const resta=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
// Triángulo que mira hacia arriba o hacia abajo, se den como se den sus puntos.
function cara(b,P,color,arriba=true){
  for(let i=2;i<P.length;i++){
    const t=[P[0],P[i-1],P[i]],u=resta(t[1],t[0]),v=resta(t[2],t[0]),ny=u[2]*v[0]-u[0]*v[2];
    b.panel((ny>0)===arriba?t:[t[0],t[2],t[1]],color,'paint');
  }
}
function losaQuebrada(b){
  const c=1.55,V={A:[37.3,18.4,-55.5],B:[34.6,15.4,-22],C:[31.4,14.8,-16.5],D:[31.4,13.4,53],E:[19.6,13.2,53],F:[19.6,13.9,-43],G:[-3,12.9,-49]};
  const baja=(p,k=c)=>[p[0],p[1]-k,p[2]],caras=['ABF','BCF','CDEF','AFG'],borde='ABCDEFG';
  // El canto adelgaza hacia la punta y el techo de madera sube con ella.
  const fondo={A:baja(V.A,1.9),B:baja(V.B,1.7),C:baja(V.C),D:baja(V.D,1.2),E:baja(V.E,1.2),F:[19.6,11.7,-43],G:baja(V.G,1.1)};
  for(const f of caras){cara(b,[...f].map(k=>V[k]),blanco);cara(b,[...f].map(k=>fondo[k]),sofito,false)}
  for(let i=0;i<borde.length;i++){
    const p=borde[i],q=borde[(i+1)%borde.length],L=[fondo[p],fondo[q],V[q],V[p]];
    b.panel(L,canto,'paint');b.panel([...L].reverse(),canto,'paint');
  }
  // Juntas del sofito y luces empotradas.
  for(let z=-38;z<52;z+=5.2){b.box(25.4,11.95-.0045*(z+38),z,10.6,.05,.07,0x9c7848,'paint');for(const x of [22.5,28.3])b.column(x,11.93-.0045*(z+38),z+2.6,.13,.04,0xfff1d6,'light')}
}
// Cercha tubular de canto constante: cordones, montantes y diagonales alternas.
function cercha(b,largo,y0,y1,paso){
  const n=Math.max(2,Math.round(largo/paso)),d=largo/n;
  for(const y of [y0,y1])b.box(0,y,0,largo,.2,.2,tubo,'paint');
  for(let i=0;i<=n;i++){
    const x=-largo/2+i*d;
    if(i%2===0)b.box(x,(y0+y1)/2,0,.13,y1-y0,.13,tubo,'paint');
    if(i<n)b.tube([x,i%2?y1:y0,0],[x+d,i%2?y0:y1,0],.06,tubo,'paint');
  }
}
export function murciaNueva(base,cover,layout,r){
  const {w,d}=r,h=12,tier=layout.byId.get(r.level),ring=[4.5,5.9],ocupa=(x,z,m)=>{const p=worldPoint(r,x,z);return tier.features.some(f=>contains(f,p.x,p.z,m))};
  paired(base,cover,r,()=>{
    for(const x of [-w*.25,w*.07,w*.35])span(-d/2+12,d/2-12,16,z=>{
      if(ocupa(x,z,1.1))return;
      base.column(x,5,z,.56,10,0xdfe0dd,'paint');base.column(x,.1,z,.66,.2,gris,'metal');base.contact(x,0,z,3.2,3.2,.8);
    });
    for(const [x,z,len,yaw] of [[0,d/2,w,0],[0,-d/2,w,Math.PI],[w/2,0,d,Math.PI/2],[-w/2,0,d,-Math.PI/2]])cover.at(x,0,z,yaw,()=>{
      const paso=t=>{
        const p=cover.point(t,0,.226);
        return tier.halls.some(q=>q!==r&&contains(q,p[0],p[2],.75))||tier.features.some(f=>(f.kind==='entry'||f.kind==='gate')&&contains(f,p[0],p[2],1.85))||tier.platforms.some(f=>contains(f,p[0],p[2],.72));
      };
      // Hacia la plaza y en las puertas, vidrio; el resto de la planta baja es panel blanco.
      const plaza=yaw===Math.PI/2||yaw===Math.PI;
      if(plaza)glazedSide(cover,len,ring[0],{spacing:2.4,frame:marco,perforate:paso,tint:0xa5b7bc,low:.2});
      else span(-len/2,len/2,3,t=>{
        if(paso(t)){cover.box(t,3.9,0,3,1.2,.2,panelB,'paint');return}
        cover.box(t,ring[0]/2,0,2.97,ring[0],.2,panelB,'paint');cover.box(t,1.5,.11,2.97,.03,.02,0xb9bbb8,'metal');
      });
      cover.box(0,(ring[0]+ring[1])/2,.04,len+.3,ring[1]-ring[0],.42,blanco,'paint');
      cover.box(0,(ring[0]+ring[1])/2,.262,len+.3,.03,.02,0xb9bbb8,'metal');cover.box(0,ring[0]-.03,.1,len,.05,.24,0xfff4df,'light');
      // Ventanal corrido en retícula.
      const a=ring[1],n=Math.round(len/1.9),dx=len/n;
      cover.wall(0,(a+h-.5)/2,0,len,h-.5-a,0xb9cdd2,'glass');
      for(let i=0;i<=n;i++)cover.box(-len/2+i*dx,(a+h-.5)/2,0,i%3?.07:.11,h-.5-a,.15,marco,'aluminium');
      for(let k=1;k<4;k++)cover.box(0,a+(h-.5-a)*k/4,0,len,.065,.13,marco,'aluminium');
      cover.box(0,h-.28,.06,len+.5,.62,.5,canto,'paint');
    });
    // Cerchas en las dos direcciones bajo la chapa de la cubierta.
    span(-d/2,d/2,8.7,z=>cover.at(0,0,z,0,()=>cercha(cover,w-.6,9.7,11.45,2.6)));
    span(-w/2,w/2,11.2,x=>cover.at(x,0,0,Math.PI/2,()=>cercha(cover,d-.6,9.7,11.45,2.9)));
    const filas=6,paso=6.6,x0=-19,luz=[[-18,29],[31,29]];
    cover.box(0,h-.06,0,w+.3,.14,d+.3,0xd9d8d2,'paint');cover.floor(0,h+.03,0,w+.28,d+.28,0xf2f1ed,'corrugated');
    for(const s of [-1,1]){cover.box(s*(w/2+.1),h+.3,0,.3,.72,d+.5,canto,'paint');cover.box(0,h+.3,s*(d/2+.1),w+.5,.72,.3,canto,'paint')}
    // Lucernarios en diente de sierra: el vidrio mira al norte y la espalda es chapa blanca.
    for(const [zc,l] of luz)for(let i=0;i<filas;i++){
      const x=x0+i*paso,a=zc-l/2,c=zc+l/2,alto=2.3,fondo=3.9,y=h+.05;
      cover.panel([[x,y,c],[x,y+alto,c],[x,y+alto,a],[x,y,a]],0x9fb6bf,'glass');cover.panel([[x,y,a],[x,y+alto,a],[x,y+alto,c],[x,y,c]],0x9fb6bf,'glass');
      cara(cover,[[x,y+alto,a],[x,y+alto,c],[x+fondo,y,c],[x+fondo,y,a]],blanco);
      for(const z of [a,c]){const t=[[x,y,z],[x+fondo,y,z],[x,y+alto,z]];cover.panel(t,canto,'paint');cover.panel([t[0],t[2],t[1]],canto,'paint')}
      for(let k=0;k<=8;k++)cover.box(x,y+alto/2,a+(c-a)*k/8,.08,alto,.08,marco,'aluminium');
      cover.box(x+fondo*.42,h-.15,zc,fondo*.62,.05,l-.8,0xfbfdff,'skylight');
    }
    losaQuebrada(cover);
    for(const z of [-47,-36,-20,-4,12,28,44])if(!ocupa(29,z,1)){const y=z<-40?14.6:12-.0045*(z+38);base.tube([29,0,z],[28.6,y,z],.16,0xdfe0dd,'paint');base.column(29,.06,z,.3,.12,gris,'metal')}
  });
}
