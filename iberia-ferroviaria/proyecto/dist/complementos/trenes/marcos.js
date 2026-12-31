// Sección interior del parabrisas. Se usa el encuentro de los triángulos
// reales de vidrio y jamba, incluida la divisoria de las lunas partidas.
import * as T from '../../estaciones/vendor/three.js';

// Fracción de profundidad de la jamba, relieve en metros y tono sRGB.
// Junta de goma, labio, vierteaguas, revestimiento, costura y remate.
const perfil=[
  [.002,.0016,0x191c20],[.033,.0061,0x2d3034],[.086,.0082,0x43484d],
  [.152,.0074,0x343b40],[.194,.0034,0x15191e],[.222,.0023,0x12161a],
  [.250,.0047,0x646b6e],[.324,.0053,0x868988],[.558,.0058,0xa9aba8],
  [.777,.0061,0xbfbeb6],[.817,.0046,0xadada7],[.842,.0023,0x464e53],
  [.874,.0023,0x333a3f],[.902,.0057,0x81888a],[.955,.0074,0xa9aca9],
  [1,.0036,0x666a6e],[1.012,.0008,0x46494a],
].map(([d,r,color])=>[d,r,new T.Color(color).toArray()]);

// Al comprimirse por separado se pierde una fracción de milímetro en
// cada grupo. Usamos una celda de 5 mm y comprobamos la distancia real.
function contacto(g,p) {
  const clave=(x,y,z)=>((x*2048+y)*4096+z);
  const celdas=new Map();
  for(let i=0;i<g.pos.length;i+=3) {
    if(g.nor[i+2]>-.185 || g.pos[i+1]<1.52 || g.pos[i+2]>p.z+1.6)continue;
    const k=clave(Math.round(g.pos[i]*200),Math.round(g.pos[i+1]*200),Math.round(g.pos[i+2]*200));
    let arista=celdas.get(k);
    if(!arista)celdas.set(k,arista=[]);
    arista.push(i);
  }
  return (v,i)=>{
    const x=v[i],y=v[i+1],z=v[i+2];
    if(y<1.52 || z>p.z+1.6)return -1;
    let mejor=.0016**2, elegido=-1;
    for(let a=Math.round((x-.0016)*200);a<=Math.round((x+.0016)*200);a++)
      for(let b=Math.round((y-.0016)*200);b<=Math.round((y+.0016)*200);b++)
        for(let c=Math.round((z-.0016)*200);c<=Math.round((z+.0016)*200);c++){
          const vecinos=celdas.get(clave(a,b,c));
          if(!vecinos)continue;
          for(const j of vecinos) {
            const d=(g.pos[j]-x)**2+(g.pos[j+1]-y)**2+(g.pos[j+2]-z)**2;
            if(d<mejor){mejor=d;elegido=j;}
          }
        }
    return elegido;
  };
}

export function marco(v,nivel) {
  if(!v.pupitre || !nivel)return null;
  const grupos=nivel.mallas[v.id];
  const vidrio=grupos.find(g=>g.clase==='vidrio');
  const jamba=grupos.find(g=>g.clase==='tapizado');
  if(!vidrio||!jamba)return null;
  const busca=contacto(vidrio,v.pupitre), p=jamba.pos, t=jamba.ind;
  const coincidencia=new Int32Array(p.length/3);
  for(let j=0;j<coincidencia.length;j++)coincidencia[j]=busca(p,j*3);
  const posiciones=[],colores=[],indices=[],geometria=new T.BufferGeometry();
  const eje=new T.Vector3(), canto=new T.Vector3(), normal=new T.Vector3();
  const seccion=(i,profundidad)=>{
    const base=posiciones.length/3;
    const j=coincidencia[i];
    canto.fromArray(p,i*3);
    normal.fromArray(jamba.nor,i*3);
    eje.fromArray(vidrio.nor,j).multiplyScalar(profundidad);
    for(const [d,r,color] of perfil) {
      posiciones.push(canto.x+eje.x*d+normal.x*r,canto.y+eje.y*d+normal.y*r,canto.z+eje.z*d+normal.z*r);
      colores.push(...color);
    }
    return base;
  };
  const limite=perfil.length-1;
  for(let j=0;j<t.length;j+=3) {
    const a=t[j],b=t[j+1],c=t[j+2];
    if(Number(coincidencia[a]>=0)+Number(coincidencia[b]>=0)+Number(coincidencia[c]>=0)!==2)continue;
    const [primero,segundo,opuesto]=coincidencia[a]<0?[b,c,a]:coincidencia[b]<0?[c,a,b]:[a,b,c];
    const profundidad=i=>{
      canto.fromArray(p,opuesto*3).sub(normal.fromArray(p,i*3));
      const d=canto.dot(eje.fromArray(vidrio.nor,coincidencia[i]));
      return [d,Math.abs(canto.lengthSq()-d*d)];
    };
    const q=profundidad(primero),r=profundidad(segundo);
    const [fondo,error]=q[1]<r[1]?q:r;
    if(fondo>-.04||fondo<-.14||error>.00004)continue;
    const ini=seccion(primero,fondo),fin=seccion(segundo,fondo);
    for(let k=0;k<limite;k++)
      indices.push(ini+k,fin+k,ini+k+1,fin+k,fin+k+1,ini+k+1);
  }
  if(!indices.length)return null;
  geometria.setIndex(indices);
  geometria.setAttribute('position',new T.Float32BufferAttribute(posiciones,3));
  geometria.setAttribute('color',new T.Float32BufferAttribute(colores,3));
  geometria.computeVertexNormals();geometria.computeBoundingSphere();
  return geometria;
}
