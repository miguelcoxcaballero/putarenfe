// Zancas de las escaleras fijas exentas: dos gualderas de hormigón con zócalo de acero y un
// pasamanos doble de inoxidable. El tramo del modelo solo trae los peldaños y una losa fina,
// y de lado parecía de papel.
import * as T from '../../estaciones/vendor/three.js';

const CON_ZANCA=new Set(['71801']);
export function zancas(layout,taller,capaDe){
  if(!CON_ZANCA.has(String(layout?.id)))return 0;
  let n=0;
  for(const f of (layout.levels||[]).flatMap(l=>(l.features||[]).filter(q=>q.kind==='stairs').map(q=>({...q,y0:l.y})))){
    const hasta=layout.levels.find(l=>l.id===f.to);if(!hasta)continue;
    const h=hasta.y-f.y0,L=f.d-.4,g=capaDe(f.level||f.nivel);if(h<1.5||!g)continue;
    const p=h/L,a=-L/2,b=L/2,c=Math.hypot(1,p);
    // Perfil en (z, y): por arriba asoma 14 cm sobre los peldaños; por abajo, 46 cm de canto.
    const alto=.14*c+.17,canto=.46*c,s=new T.Shape();
    s.moveTo(a-.16,0);s.lineTo(a-.16,Math.min(.3,alto*.8));s.lineTo(a+.05,alto+.03);s.lineTo(b,h+.14*c);s.lineTo(b,h-canto-.12);s.lineTo(a+canto/p,0);s.closePath();
    const geo=new T.ExtrudeGeometry(s,{depth:.11,bevelEnabled:true,bevelThickness:.008,bevelSize:.008,bevelSegments:1});
    const m=new T.Group();m.position.set(f.x,f.y0,f.z);m.rotation.y=(f.angle||0)*Math.PI/180;
    const muro=taller.material({material:'hormigon-liso',luz:null,zona:null,tinte:[.80,.80,.79]}),inox=taller.material({material:'acero-inox',luz:null,zona:null});
    const prep=q=>taller.prepara?taller.prepara(q):q,pieza=(q,mat)=>{const k=new T.Mesh(prep(q),mat);k.castShadow=k.receiveShadow=true;m.add(k);return k};
    geo.rotateY(-Math.PI/2);                                   // (z, y) → plano lateral, grosor hacia −x
    const w=f.w/2,ang=Math.atan(p),largo=(L+.1)*c;
    for(const lado of [-1,1]){
      const q=geo.clone();q.translate(lado<0?-w+.055:w+.055,0,0);pieza(q,muro);
      const x=lado*(w-.075);
      for(const [y,r] of [[.94,.021],[.68,.016]]){
        const t=new T.CylinderGeometry(r,r,largo,14);t.rotateX(Math.PI/2-ang);t.translate(x,h/2+.17+y*1,0);pieza(t,inox);
        for(const [z,yy] of [[a-.02,.17+y],[b+.02,h+.17+y]]){const e=new T.SphereGeometry(r,12,8);e.translate(x,yy-(z<0?0:0),z);pieza(e,inox)}
      }
      // Remate plano de acero sobre el canto.
      const r=new T.BoxGeometry(.125,.012,(L-.04)*c);r.rotateX(-ang);r.translate(lado<0?-w:w,h/2+.14*c+.17*.5+.022,0);pieza(r,inox);
    }
    geo.dispose();
    // Losa inclinada bajo los peldaños, para que el tramo sea macizo también desde abajo.
    const losa=new T.BoxGeometry(f.w-.12,.2,(L-1)*c*.985);losa.rotateX(-ang);losa.translate(0,h/2-.30*c,.30);pieza(losa,muro);
    m.name='zancas';g.add(m);m.updateMatrixWorld(true);n++;
  }
  return n;
}
