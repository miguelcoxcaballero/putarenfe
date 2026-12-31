// Cinemática en planta y alzado. La abscisa z se mide desde el morro en
// metros de vía. Las cajas son rígidas, con apoyo en la cuerda entre los
// pivotes. Cada bogie y cada eje, en cambio, siguen la tangente local.
import * as T from '../../estaciones/vendor/three.js';

// De coordenadas del tren recto al plano tangente de la vía. Ángulos en
// radianes en orden intrínseco Y,X. Una rampa hacia +Z tiene X negativo.
function situar(M,s,x,y,z,giro,pendiente) {
  const sg=Math.sin(giro),cg=Math.cos(giro),sp=Math.sin(pendiente),cp=Math.cos(pendiente);
  return M.set(cg,sg*sp,sg*cp,x-s*sg*cp,
               0, cp,   -sp, y+s*sp,
              -sg,cg*sp,cg*cp,z-s*cg*cp,
               0,0,0,1);
}

function apoyos(c,i,coches) {
  const lo=c.z0,hi=c.z1;
  let a=lo-Math.min(.45,(lo-(coches[i-1]?.z1??lo))*.5);
  let b=hi+Math.min(.45,((coches[i+1]?.z0??hi)-hi)*.5);
  // En las cajas articuladas los rodales se montan por separado y están
  // en el centro de la intercirculación. Sustituimos el apoyo correspondiente
  // sólo si la caja tiene su propio bogie en ese extremo.
  for(const q of c.v.bogies||[]) {
    const z=c.girado?hi-q.z:lo+q.z;
    if(z<(lo+hi)*.5)a=z;else b=z;
  }
  return {a,b};
}

export class Trazado {
  constructor(coches,largo) {
    this.coches=coches;this.largo=largo;
    this.activo=false;this.version=0;this.puntos=new Map();
  }
  muestra(z) {
    const s=Math.max(0,Math.min(this.largo,z));
    let p=this.puntos.get(s);
    if(!p) {
      p={M:new T.Matrix4(),version:-1};
      this.puntos.set(s,p);
    }
    if(p.version===this.version)return p;
    const q=this.eje(s);
    // Las muestras en los extremos pueden quedar fuera de la polilínea
    // mientras se incorpora un tren. Se pide el punto del extremo y se
    // prolonga la última tangente al aplicar la matriz.
    p.x=Number.isFinite(q?.x)?q.x:0;
    p.y=Number.isFinite(q?.y)?q.y:0;
    p.z=Number.isFinite(q?.z)?q.z:s;
    const giro=Number.isFinite(q?.giro)?q.giro:0;
    const pendiente=Number.isFinite(q?.pendiente)?q.pendiente:0;
    situar(p.M,s,p.x,p.y,p.z,giro,pendiente);
    p.version=this.version;
    return p;
  }
  situar(eje) {
    if(typeof eje!=='function') {
      if(!this.activo)return false;
      this.activo=false;this.eje=null;this.version++;
      for(const c of this.coches) {
        c.M.copy(c.base); c.curva=null;
      }
      return true;
    }
    this.eje=eje;this.activo=true;this.version++;
    for(const [i,c] of this.coches.entries()) {
      if(!c.base) {
        c.base=c.M.clone();c.inversa=new T.Matrix4();
        c.apoyos=apoyos(c,i,this.coches);c.ojo=new T.Vector3();
      }
      c.curva??=new T.Matrix4();
      const {a,b}=c.apoyos;
      const A=this.muestra(a),B=this.muestra(b);
      const x=B.x-A.x,y=B.y-A.y,z=B.z-A.z;
      const h=Math.hypot(x,z);
      if(h>.001) {
        situar(c.curva,(a+b)*.5,(A.x+B.x)*.5,(A.y+B.y)*.5,(A.z+B.z)*.5,
          Math.atan2(x,z),-Math.atan2(y,h));
      } else c.curva.copy(this.muestra((a+b)*.5).M);
      c.M.multiplyMatrices(c.curva,c.base);
      c.inversa.copy(c.curva).invert();
    }
    return true;
  }
  apoyar(M) {
    if(this.activo)M.premultiply(this.muestra(M.elements[14]).M);
  }
  // Basta una proyección por caja para el recorte de los ocupantes y
  // para la selección de los tres niveles de detalle del tren.
  observador(p) {
    if(!this.activo)return p;
    let cerca=Infinity,mejor=p;
    for(const c of this.coches) {
      const o=c.ojo.copy(p).applyMatrix4(c.inversa);
      const dz=Math.max(c.z0-o.z,o.z-c.z1,0);
      const d=o.x*o.x+(o.y-2)**2+dz*dz;
      if(d<cerca){cerca=d;mejor=o;}
    }
    return mejor.clone();
  }
  proyectarVista(v) {
    if(!this.activo||!v?.ojo||!v?.mira)return v;
    const z=v.ojo[2];
    const c=this.coches.find(c=>z>=c.z0&&z<=c.z1);
    const M=c?.curva||this.muestra(z).M;
    const punto=a=>new T.Vector3().fromArray(a).applyMatrix4(M).toArray();
    const r={...v,ojo:punto(v.ojo),mira:punto(v.mira)};
    if(v.viaje)r.viaje=this.proyectarVista(v.viaje);
    return r;
  }
}
