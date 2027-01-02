// Puertas a los andenes. Los edificios con fachada propia se levantan enteros, con sus ventanas y su
// zócalo, y a pie no había por dónde salir al andén. Aquí se busca dónde toca cada edificio con un andén
// o con la sala contigua, se abre el hueco de verdad en el muro, sea cual sea, y se coloca la puerta.
import * as T from './vendor/three.js';
import {contains,worldPoint} from './structure.js';
import {gradasDe} from './gradas.js';

const PI=Math.PI,cerrados=new Set(['atocha-historic','classic','campo-grande','murcia','toledo','murcia-mza','valencia-nord']);
const ANCHO=3.3,ALTO=2.72,FONDO=.95,VUELO=2.3; // VUELO: cuerpos que se adelantan hacia el andén

const lados=r=>[[0,r.d/2,r.w,0],[0,-r.d/2,r.w,PI],[r.w/2,0,r.d,PI/2],[-r.w/2,0,r.d,-PI/2]];
export function puertasDe(layout,l,propia){
  const puertas=[];
  const cerrada=r=>!!propia(layout,r)||cerrados.has(r.style);
  for(const [i,r] of l.halls.entries()){
    const giro=(r.angle||0)*PI/180,mia=cerrada(r);
    for(const [cx,cz,largo,yaw] of lados(r)){
      const c=Math.cos(yaw),s=Math.sin(yaw),en=(t,n)=>worldPoint(r,cx+c*t+s*n,cz-s*t+c*n);
      const tramos=new Map();
      const n=Math.floor(largo/.5);
      for(let k=0;k<=n;k++){
        const t=-largo/2+(k+.5)*largo/(n+1),dentro=en(t,-1.3);
        let vecino=null,salto=0;
        // Hasta dos metros y medio de acera entre el muro y el andén.
        for(const fuera of [.5,1.1,1.8,2.5]){
          const p=en(t,fuera);
          const a=l.platforms.find(q=>contains(q,p.x,p.z,.1));
          // Un vestíbulo abierto no necesita puerta, solo la acera que salva la distancia.
          const h=!a&&l.halls.find((q,j)=>j!==i&&(mia?j>i||!cerrada(q):false)&&contains(q,p.x,p.z,.1));
          if(a&&(mia||fuera>.5)||h){vecino=a||h;salto=fuera;break}
        }
        if(!vecino)continue;
        const fuera=en(t,salto+.9);
        if(!contains(vecino,fuera.x,fuera.z,.1))continue;
        if(l.features.some(f=>!['entry','gate'].includes(f.kind)&&(contains(f,dentro.x,dentro.z,.75)||contains(f,fuera.x,fuera.z,.75))))continue;
        const g=tramos.get(vecino)||tramos.set(vecino,[]).get(vecino),u=g.at(-1);
        if(u&&t-u.b<.8)Object.assign(u,{b:t,salto:Math.max(u.salto,salto)});else g.push({a:t,b:t,salto});
      }
      for(const [vecino,g] of tramos)for(const {a,b,salto} of g){
        const L=b-a;if(L<ANCHO+.5)continue;
        const m=L<14?1:L<45?2:L<90?3:4;
        for(let k=0;k<m;k++){
          const t=a+L*(k+.5)/m,p=en(t,0),q=en(t,salto/2);
          puertas.push({abierta:!mia&&!(l.halls.includes(vecino)&&cerrada(vecino)),x:p.x,z:p.z,giro:giro+yaw,w:ANCHO,h:Math.min(ALTO,(r.h||4)-.35),y:l.y,
            acera:{x:q.x,z:q.z,w:ANCHO-.5,d:salto+1.5,angle:(giro+yaw)*180/PI,y:l.y,level:l.id,puerta:true},
            andenes:l.platforms.includes(vecino)});
        }
      }
    }
  }
  for(const p of l.extra||[])puertas.push({x:p.x,z:p.z,giro:p.giro*PI/180,w:ANCHO,h:ALTO,y:l.y,andenes:true,
    acera:{x:p.x,z:p.z,w:ANCHO-.5,d:1.6,angle:p.giro,y:l.y,level:l.id,puerta:true}});
  // Entradas de la calle cuya fachada tenía ahí una ventana: el muro se abre y la puerta la pone el acceso.
  for(const g of gradasDe(layout,l))if(g.puerta.hueco)puertas.push({x:g.x+Math.sin(g.giro)*.3,z:g.z+Math.cos(g.giro)*.3,giro:g.giro,w:g.puerta.hueco,h:ALTO,y:l.y,abierta:true});
  return puertas;
}

// Recorte de lo que se dibuja: cajas y paños que tapan el vano de una puerta se parten a su alrededor.
const M=new T.Matrix4(),P=new T.Vector3();
export function prepara(puertas){
  return puertas.map(p=>{const m=new T.Matrix4().makeRotationY(p.giro).setPosition(p.x,p.y,p.z);return {...p,m,inv:m.clone().invert()}});
}
// Devuelve null si no toca ningún vano, o las matrices de los trozos que quedan.
export function parteCaja(huecos,world){
  const e=world.elements;
  for(const h of huecos){
    if(Math.abs(e[12]-h.x)+Math.abs(e[14]-h.z)>260)continue;
    const a=M.multiplyMatrices(h.inv,world).elements;
    const ejes=[0,4,8].map(k=>[a[k],a[k+1],a[k+2]]),tam=ejes.map(v=>Math.hypot(...v));
    const medio=[0,1,2].map(j=>ejes.reduce((s,v)=>s+Math.abs(v[j]),0)/2),c=[a[12],a[13],a[14]];
    if(Math.abs(c[0])-medio[0]>=h.w/2-.01||c[1]-medio[1]>=h.h-.01||c[1]+medio[1]<=.07||c[2]-medio[2]>=VUELO||c[2]+medio[2]<=-FONDO)continue;
    // Los tabiques que llegan de frente y los suelos no se tocan.
    if(medio[2]>1.3)continue;
    const de=[0,1,2].map(j=>ejes.findIndex((v,i)=>Math.abs(v[j])>tam[i]*.9995));
    if(de[0]<0||de[1]<0||de[2]<0)return Math.abs(c[0])<h.w/2&&c[1]<h.h?[]:null;
    const r=[],u0=c[0]-medio[0],u1=c[0]+medio[0],v0=c[1]-medio[1],v1=c[1]+medio[1],W=h.w/2;
    const pon=(a0,a1,b0,b1)=>{
      if(a1-a0<.012||b1-b0<.012)return;
      const q=new T.Matrix4().fromArray(a),x=q.elements,ku=(a1-a0)/(u1-u0),kv=(b1-b0)/(v1-v0);
      for(let k=0;k<3;k++){x[de[0]*4+k]*=ku;x[de[1]*4+k]*=kv}
      x[12]=(a0+a1)/2;x[13]=(b0+b1)/2;r.push(q.premultiply(h.m));
    };
    pon(u0,Math.min(u1,-W),v0,v1);pon(Math.max(u0,W),u1,v0,v1);
    pon(Math.max(u0,-W),Math.min(u1,W),Math.max(v0,h.h),v1);pon(Math.max(u0,-W),Math.min(u1,W),v0,Math.min(v1,.03));
    return r.flatMap(q=>parteCaja(huecos,q)||[q]);
  }
  return null;
}
export function partePano(huecos,pts,uv){
  for(const h of huecos){
    if(Math.abs(pts[0][0]-h.x)+Math.abs(pts[0][2]-h.z)>320)continue;
    const q=pts.map(p=>P.fromArray(p).applyMatrix4(h.inv).toArray()),W=h.w/2;
    const u0=Math.min(...q.map(p=>p[0])),u1=Math.max(...q.map(p=>p[0])),v0=Math.min(...q.map(p=>p[1])),v1=Math.max(...q.map(p=>p[1]));
    if(u0>=W-.01||u1<=-W+.01||v0>=h.h-.01||v1<=.07||v1-v0<.05)continue;
    const n0=Math.min(...q.map(p=>p[2])),n1=Math.max(...q.map(p=>p[2]));
    if(n0>=VUELO||n1<=-FONDO||n1-n0>.05)continue;
    const recto=q.length===4&&q.every(p=>(Math.abs(p[0]-u0)<.01||Math.abs(p[0]-u1)<.01)&&(Math.abs(p[1]-v0)<.01||Math.abs(p[1]-v1)<.01));
    if(!recto)return (u0+u1)/2>-W&&(u0+u1)/2<W&&(v0+v1)/2<h.h?[]:null;
    const r=[];
    const pon=(a0,a1,b0,b1)=>{
      if(a1-a0<.012||b1-b0<.012)return;
      const f=q.map(p=>[Math.abs(p[0]-u0)<.01?a0:a1,Math.abs(p[1]-v0)<.01?b0:b1,p[2]]);
      // Interpolación bilineal de la textura a partir de la esquina inferior izquierda.
      const i=q.findIndex(p=>Math.abs(p[0]-u0)<.01&&Math.abs(p[1]-v0)<.01),j=q.findIndex(p=>Math.abs(p[0]-u1)<.01&&Math.abs(p[1]-v0)<.01),k=q.findIndex(p=>Math.abs(p[0]-u0)<.01&&Math.abs(p[1]-v1)<.01);
      const t=uv&&f.map(p=>{const a=(p[0]-u0)/(u1-u0),b=(p[1]-v0)/(v1-v0);return [0,1].map(c=>uv[i][c]+(uv[j][c]-uv[i][c])*a+(uv[k][c]-uv[i][c])*b)});
      r.push({pts:f.map(p=>P.fromArray(p).applyMatrix4(h.m).toArray()),uv:t});
    };
    pon(u0,Math.min(u1,-W),v0,v1);pon(Math.max(u0,W),u1,v0,v1);pon(Math.max(u0,-W),Math.min(u1,W),Math.max(v0,h.h),v1);
    return r.flatMap(x=>partePano(huecos,x.pts,x.uv)||[x]);
  }
  return null;
}

// Marco de aluminio, hojas correderas recogidas a los lados y rótulo. Siempre de par en par.
export function dibujaPuertas(b,puertas){
  const acero=0x59646a,alu=0xb9c0c2;
  for(const p of puertas)if(!p.abierta)b.at(p.x,p.y,p.z,p.giro,()=>{
    const W=p.w,H=p.h;
    for(const s of [-1,1]){
      b.box(s*(W/2-.06),H/2,0,.12,H,.62,acero,'aluminium');
      b.wall(s*(W/2-.38),H/2-.05,.07,.52,H-.16,0xa9c4c8,'glass');
      for(const k of [.13,.63])b.box(s*(W/2-k),H/2-.05,.07,.035,H-.14,.05,alu,'aluminium');
      b.box(s*(W/2-.38),.08,.07,.52,.1,.055,alu,'aluminium');b.box(s*(W/2-.38),1.05,.085,.5,.05,.012,0xf2f5f4,'paint');
    }
    b.box(0,H-.05,0,W,.14,.66,acero,'aluminium');b.box(0,H-.14,0,W-.2,.03,.5,0xfff2da,'light');
    b.floor(0,.016,0,W-.2,.9,0x454c4e,'floor');
    if(p.andenes)b.sign(0,H+.19,-.36,1.9,.26,'Andenes   Platforms',PI,{bg:'#22343a',fg:'#ffffff',fontSize:.56,weight:600});
  });
}
