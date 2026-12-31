// Panel frontal bicolor. El letrero recibe la línea y el destino del
// servicio en curso. El soporte curvo viene medido sobre la cabina.
import * as T from '../../estaciones/vendor/three.js';

const texto = x => String(x || '').replace(/\s+/g,' ').trim().toLocaleUpperCase('es-ES');

function letrero(p, linea, destino) {
  const panel = document.createElement('canvas'), a = document.createElement('canvas');
  const columnas = Math.max(75, Math.round(16*p.ancho/p.alto));
  const filas = 16, k = 5, s = 4;
  a.width = columnas*s; a.height = filas*s;
  panel.width = columnas*k; panel.height = filas*k;
  const g = a.getContext('2d',{willReadFrequently:true}), c = panel.getContext('2d');
  const l = texto(linea).slice(0,8), dest = texto(destino) || (l ? '' : 'EN PRUEBAS');
  const t = [l,dest].filter(Boolean).join(' ');
  const h = Math.round(filas*s*.97);
  g.fillStyle = '#fff';
  g.font = 'bold ' + h + 'px Arial, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(t, a.width*.5, a.height*.545, a.width-4*s);
  const datos = g.getImageData(0,0,a.width,a.height).data;
  c.fillStyle = '#0a0c0e';
  c.fillRect(0,0,panel.width,panel.height);
  const w = Math.min(a.width-4*s,g.measureText(t).width);
  const limite = l ? (a.width-w)*.5 + w*g.measureText(l).width/g.measureText(t).width : 0;
  for(let i=0;i<columnas;i++)for(let j=0;j<filas;j++){
    let suma=0;
    for(let dx=0;dx<s;dx++)for(let dy=0;dy<s;dy++)
      suma+=datos[((j*s+dy)*a.width+i*s+dx)*4+3];
    const intensidad=Math.max(0,Math.min(1,(suma/(s*s*255)-.05)*2.5));
    const x=(i+.5)*k,y=(j+.5)*k;
    c.fillStyle=intensidad ? (i*s<limite ? '#fff1aa' : p.color) : '#1a1b1a';
    c.globalAlpha=intensidad ? intensidad*.32 : .45;
    c.fillRect(x-k*.48,y-k*.48,k*.96,k*.96);
    c.globalAlpha=intensidad||.70;
    c.beginPath(); c.arc(x,y,k*.394,0,Math.PI*2); c.fill();
  }
  const map=new T.CanvasTexture(panel);
  map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=4;
  map.name='Teleindicador · '+t;
  return map;
}

function soporte(p) {
  const {nx,ny}=p, posiciones=new Float32Array(p.p), uv=[], indices=[];
  for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
    // El observador está en z negativa, así que a la derecha ve -X.
    uv.push(1-i/nx,j/ny);
    if(i===nx||j===ny)continue;
    const a=j*(nx+1)+i,b=a+1,c=a+nx+1,d=c+1;
    indices.push(a,c,b,b,c,d);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.BufferAttribute(posiciones,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(indices);g.computeBoundingSphere();
  return g;
}

export function montarIndicadores(root, coches, op) {
  const pantallas=[], compartidos=new Map();
  for(const coche of coches){
    if (!coche.delante && !coche.detras) continue;
    for(const panel of coche.v.destinos || []){
      if(!compartidos.has(panel)){
        const map=letrero(panel,op.linea,op.destino);
        const mat=new T.MeshBasicMaterial({map,toneMapped:false,side:T.DoubleSide});
        compartidos.set(panel,{geo:soporte(panel),mat});
      }
      const {geo,mat}=compartidos.get(panel);
      const m = new T.Mesh(geo,mat);
      m.name='Teleindicador';
      m.matrixAutoUpdate=false;
      m.frustumCulled=true;
      root.add(m);
      (coche.pantallas ||= []).push(m);pantallas.push(m);
    }
  }
  return {
    rotular(linea,destino) {
      for(const [panel,{mat}] of compartidos){
        mat.map.dispose();
        mat.map=letrero(panel,linea,destino);
        mat.needsUpdate=true;
      }
    },
    liberar() {
      for(const m of pantallas)m.removeFromParent();
      for(const {mat,geo} of compartidos.values()){
        mat.map.dispose();mat.dispose();geo.dispose();
      }
      compartidos.clear();
    }
  };
}
