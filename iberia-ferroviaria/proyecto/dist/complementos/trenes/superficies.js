// Acabados de primer plano. Se comparten entre los trenes activos y se
// liberan al salir del visor. Son texturas procedurales de datos lineales.
import * as T from '../../estaciones/vendor/three.js';

const N=256;
function mapa(datos,nombre,channel=0) {
  const t=new T.DataTexture(datos,N,N,T.RGBAFormat);
  t.name=nombre;t.wrapS=t.wrapT=T.RepeatWrapping;t.channel=channel;
  t.generateMipmaps=true;t.anisotropy=4;
  t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;
  t.needsUpdate=true;
  return t;
}
function relieve(h,fuerza) {
  const p=new Uint8Array(N*N*4);
  const a=(x,y)=>h[(y&(N-1))*N+(x&(N-1))];
  for(let y=0,k=0;y<N;y++)for(let x=0;x<N;x++,k+=4) {
    const u=fuerza*(a(x-1,y)-a(x+1,y));
    const v=fuerza*(a(x,y-1)-a(x,y+1));
    const c=127/Math.sqrt(1+u*u+v*v);
    p[k]=128+Math.round(u*c);p[k+1]=128+Math.round(v*c);
    p[k+2]=128+Math.round(c);p[k+3]=255;
  }
  return p;
}
function tejer() {
  const h=new Float32Array(N*N);
  // Sarga de dos hilos sobre un rapport de 20 cm.
  for(let y=0,k=0;y<N;y++)for(let x=0;x<N;x++,k++) {
    const u=x*Math.PI/4,v=y*Math.PI/4,w=Math.sin((u-v)*.5);
    h[k]=.5*(1+w)*Math.cos(u)+.5*(1-w)*Math.cos(v)+.08*Math.sin(u+v);
  }
  return mapa(relieve(h,.84),'Sarga de las butacas',1);
}
function gotas() {
  const h=new Float32Array(N*N),alpha=new Uint8Array(N*N*4);
  let seed=918273;
  const azar=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  // Perfil de casquete con una ligera cola vertical en las gotas grandes.
  for(let i=0;i<1180;i++) {
    const x0=azar()*N,y0=azar()*N,r=.72+azar()**4*2.15,s=r*(1+azar()*.98);
    for(let x=Math.floor(x0-r);x<=x0+r;x++)for(let y=Math.floor(y0-s);y<=y0+s;y++) {
      const yy=(y-y0)/s,xx=(x-x0)/r*(1+yy*.17);
      const d=xx*xx+yy*yy;
      if(d<1) {
        const j=(y&(N-1))*N+(x&(N-1));
        h[j]=Math.max(h[j],Math.sqrt(1-d)*r*.69);
      }
    }
  }
  for(let i=0;i<h.length;i++) {
    const a=255*Math.min(1,h[i]*1.43);
    alpha.set([a,a,a,255],i*4);
  }
  return {normal:mapa(relieve(h,1.81),'Relieve de lluvia'),
          densidad:mapa(alpha,'Densidad de lluvia')};
}

let compartidas=null, usos=0;
function texturas() {
  usos++;
  return compartidas??={tejido:tejer(),...gotas()};
}
function soltar() {
  if(--usos===0) {
    for(const t of Object.values(compartidas))t.dispose();
    compartidas=null;
  }
}

// Las UV de fábrica deben seguir leyendo la paleta de color. La sarga usa
// su propio canal métrico y el vidrio, su canal principal que estaba libre.
export function coordenadas(b,g,pieza) {
  const cristal=g.clase==='vidrio';
  const tela=g.clase==='tapizado' && pieza.startsWith('butaca-');
  if(!cristal&&!tela)return;
  const p=g.pos, uv=new Float32Array(p.length/3*2);
  for(let j=0,k=0;j<p.length;j+=3,k+=2) {
    const x=p[j],y=p[j+1],z=p[j+2];
    if(cristal) {
      uv[k]=(x+z*.873)/.592;
      uv[k+1]=y/.592;
    } else {
      uv[k]=(x+.298*z)*5;
      uv[k+1]=(y-.794*z)*5;
    }
  }
  b.setAttribute(tela?'uv1':'uv',new T.BufferAttribute(uv,2));
}

// Para la visión desde el interior se reutilizan sólo los paños de vidrio
// del coche activo. El velo de agua es una cara posterior transparente.
export function acabados(root,mats,calidad) {
  if(calidad<2)return null;
  const t=texturas();
  mats.asiento=mats.tapizado.clone();
  mats.asiento.name='Tren tapizado de asiento';
  mats.asiento.normalMap=t.tejido;mats.asiento.normalScale.set(.255,.219);
  mats.asiento.roughness=.91;
  mats.vidrio.normalMap=t.normal;
  mats.vidrio.normalScale.set(.002,.002);
  let intensidad=0, lente, actual=null;
  function colocar(c,matriz,vidrios) {
    if(!intensidad||c!==actual||!vidrios)return;
    if(!lente) {
      const material=new T.MeshStandardMaterial({color:0xb8ccdf,roughness:.073,
        normalMap:t.normal,normalScale:new T.Vector2(.511,.511),alphaMap:t.densidad,
        transparent:true,depthWrite:false,envMapIntensity:1.75,side:T.BackSide});
      lente=new T.Mesh(vidrios,material);
      lente.name='Gotas en el cristal';lente.matrixAutoUpdate=false;
      lente.renderOrder=3;root.add(lente);
    }
    lente.visible=true;lente.geometry=vidrios;
    lente.material.opacity=intensidad*.409;
    lente.matrix.copy(matriz);
    lente.matrixWorldNeedsUpdate=true;
  }
  return {
    actualizar(lluvia,dt) {
      const objetivo=lluvia?1:0;
      if(intensidad===objetivo)return false;
      const paso=Math.max(.02,dt*(lluvia?1.82:.43));
      intensidad=lluvia?Math.min(1,intensidad+paso):Math.max(0,intensidad-paso);
      mats.vidrio.normalScale.setScalar(.002+intensidad*.29);
      mats.carroceria.clearcoatRoughness=.14-.074*intensidad;
      mats.carroceria.roughness=.31-.082*intensidad;
      if(lente) {
        lente.material.opacity=intensidad*.409;
        if(!intensidad)lente.visible=false;
      }
      return true;
    },
    acercar(c) {
      actual=c;
      if(lente)lente.visible=false;
    },
    colocar(c,matriz,mallas) {
      if(!intensidad||c!==actual||c.nivel!=='cerca')return;
      colocar(c,matriz,mallas().find(q=>q.clase==='vidrio')?.geometria);
    },
    liberar() {
      if(lente){lente.removeFromParent();lente.material.dispose();}
      soltar();
    }
  };
}
