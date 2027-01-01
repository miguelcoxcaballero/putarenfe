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

// Láminas de acabado interior. Pequeñas inclusiones en la superficie
// texturada antideslizante y diferente satinado de las partículas.
function revestir() {
  const h=new Float32Array(N*N), orm=new Uint8Array(N*N*4);
  let semilla=814093;
  const azar=()=>((semilla=Math.imul(1664525,semilla)+1013904223>>>0)/4294967296);
  for(let y=0,k=0;y<N;y++)for(let x=0;x<N;x++,k++) {
    const r=azar(), p=azar();
    const inclusion=p<.048;
    h[k]=r*.36+(inclusion?p*4:.012);
    orm[k*4]=Math.floor((inclusion?164:238)+r*16);
    orm[k*4+1]=Math.floor((inclusion?181:215)+r*39);
    orm[k*4+2]=0;orm[k*4+3]=255;
  }
  return {vinilo:mapa(relieve(h,.7),'Relieve de revestimientos',1),
          grano:mapa(orm,'Granulado de revestimientos',1)};
}
function cepillar() {
  const h=new Float32Array(N*N);
  let semilla=190793;
  const azar=()=>((semilla=Math.imul(1664525,semilla)+1013904223>>>0)/4294967296);
  // El pulido sigue la dirección longitudinal. La variación es pequeña
  // para que los reflejos en el aluminio de las barras sigan siendo limpios.
  for(let y=0,k=0;y<N;y++){
    const linea=azar()*.45, fase=azar()*Math.PI*2;
    for(let x=0;x<N;x++,k++)h[k]=linea*(.79+.18*Math.sin(x*6*Math.PI/N+fase))+.15*azar();
  }
  return mapa(relieve(h,.84),'Acabado del acero');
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

// --- suelo, paredes y techo ------------------------------------------------------
// Cada zona de la paleta tiene su propio acabado. El tono sale de la lámina
// de la librea y el dibujo, de un azulejo de 56 cm compartido por todos.
const CERCANIAS=/^(r465|r592|r599|s440|s446|s449|s450|s452|s594)$/;
const ruido=semilla=>()=>((semilla=Math.imul(1664525,semilla)+1013904223>>>0)/4294967296);
function azulejo(nombre,punto) {
  const p=new Uint8Array(N*N*4);
  for(let y=0,k=0;y<N;y++)for(let x=0;x<N;x++,k+=4) {
    const c=punto(x,y);
    for(let i=0;i<3;i++)p[k+i]=Math.max(0,Math.min(255,255*(Array.isArray(c)?c[i]:c)));
    p[k+3]=255;
  }
  const t=mapa(p,nombre,1);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;
  return t;
}
const DIBUJOS={
  // Moqueta de bucle con jaspeado y una trama apenas más clara.
  moqueta(){const a=ruido(70121);return azulejo('Moqueta',(x,y)=>{
    const trama=((x>>4)+(y>>4)*3)%5===0?.07:0,hilo=((x+y)&1)*.05;
    const r=a(),m=r>.965?.28:r<.06?-.17:0;
    return .76+.15*a()+hilo+trama+m;});},
  // Caucho de tránsito intenso, con inclusiones claras y azuladas.
  caucho(){const a=ruido(51907),g=new Float32Array(N*N),tono=new Uint8Array(N*N);
    for(let i=0;i<2100;i++){const x=a()*N|0,y=a()*N|0,w=1+a()*2.6|0,h=1+a()*2|0,c=1+(a()*3|0);
      for(let u=0;u<w;u++)for(let v=0;v<h;v++){const j=((y+v)&(N-1))*N+((x+u)&(N-1));g[j]=.10+a()*.14;tono[j]=c;}}
    return azulejo('Caucho moteado',(x,y)=>{const j=y*N+x,b=.77+.05*a(),d=g[j];
      return tono[j]===1?[b+d,b+d,b+d]:tono[j]===2?[b-.14,b-.14,b-.13]:tono[j]===3?[b,b+d*.5,b+d]:b;});},
  // Laminado mate: veta finísima y dos tonos casi iguales.
  laminado(){const a=ruido(33391),v=Array.from({length:N},()=>a());
    return azulejo('Laminado de pared',(x,y)=>.945+.022*v[y]+.014*v[(x*7+y)&(N-1)]+.016*a());},
  // Panel fonoabsorbente microperforado, a tresbolillo cada 17,5 mm.
  perforado(){const a=ruido(9127);return azulejo('Techo perforado',(x,y)=>{
    const f=y>>3,d=Math.hypot(((x+(f&1)*4)&7)-3.5,(y&7)-3.5);
    return d<1.3?.77:.965+.02*a();});},
};
const pintados=new Map();
function dibujo(nombre) {
  // Cuatro azulejos de 256 px para toda la partida: no merece la pena soltarlos.
  if(!pintados.has(nombre))pintados.set(nombre,DIBUJOS[nombre]());
  return pintados.get(nombre);
}
const COLUMNA=3584,FILA=512,CASILLA=64,ANCHO_LAMINA=4096;
function tono(textura,ficha,n) {
  const img=textura.image,w=img.naturalWidth||img.width,h=img.naturalHeight||img.height;
  const c=document.createElement('canvas');c.width=c.height=1;
  const ctx=c.getContext('2d',{willReadFrequently:true});
  const px=(COLUMNA+CASILLA*(n%8)+32)*w/ANCHO_LAMINA,py=(FILA+CASILLA*(n>>3)+32)*h/ficha.lamina[1];
  ctx.drawImage(img,Math.floor(px)-1,Math.floor(py)-1,2,2,0,0,1,1);
  const [r,g,b]=ctx.getImageData(0,0,1,1).data;
  return new T.Color().setRGB(r/255,g/255,b/255,T.SRGBColorSpace);
}
// Una misma lámina puede vestir muchos trenes. Al subirla a la GPU se
// cierra el ImageBitmap. Conservar solo los dos colores que usa el interior.
const tonosInteriores=new WeakMap();
export function paletaInterior(textura,ficha){
  if(!tonosInteriores.has(textura))tonosInteriores.set(textura,{
    11:tono(textura,ficha,11),12:tono(textura,ficha,12)
  });
  return tonosInteriores.get(textura);
}
export function revestimientos(textura,ficha,calidad) {
  const urbano=CERCANIAS.test(ficha.id),paleta=paletaInterior(textura,ficha);
  const crear=(n,nombre,luz,rugoso,aclara=0)=>{
    const color=paleta[n].clone();
    if(aclara)color.lerp(new T.Color(0xffffff),aclara);
    const map=calidad>0?dibujo(nombre):null;
    return new T.MeshStandardMaterial({vertexColors:true,color,map,roughness:rugoso,
      emissive:color.clone().multiply(new T.Color(luz)),emissiveMap:map,emissiveIntensity:0});
  };
  return {
    suelo:crear(12,urbano?'caucho':'moqueta',0xfff0dc,urbano?.52:.97),
    pared:crear(11,'laminado',0xfff2e2,.62),
    cielo:crear(11,'perforado',0xfff6ea,.8,.45),
  };
}
// Reparte los triángulos según la casilla de la paleta que leen.
export function zonasInteriores(g,alto) {
  const grupos={tapizado:[],suelo:[],pared:[],cielo:[]};
  for(let i=0;i<g.ind.length;i+=3) {
    const a=g.ind[i],u=g.uv[a*2]*ANCHO_LAMINA-COLUMNA,v=g.uv[a*2+1]*alto-FILA;
    const n=u<0||v<0||v>=2*CASILLA?-1:Math.floor(u/CASILLA)+8*Math.floor(v/CASILLA);
    const ny=(g.nor[a*3+1]+g.nor[g.ind[i+1]*3+1]+g.nor[g.ind[i+2]*3+1])/3;
    const k=n===12?'suelo':n===11?(ny<-.6&&g.pos[a*3+1]>1.9?'cielo':'pared'):'tapizado';
    grupos[k].push(a,g.ind[i+1],g.ind[i+2]);
  }
  return Object.entries(grupos).filter(([,l])=>l.length)
    .map(([clase,l])=>({clase,ind:new g.ind.constructor(l)}));
}

// Tapicería de las butacas: espiga menuda con un punto más claro. Va en el
// canal de oclusión para no perder el color que da la paleta.
function estampar() {
  const a=ruido(61001),p=new Uint8Array(N*N*4);
  for(let y=0,k=0;y<N;y++)for(let x=0;x<N;x++,k+=4) {
    const e=((x&31)<16?x+y:y-x)&7,punto=((x&31)-15)**2+((y+((x>>5)&1)*16&31)-15)**2<7;
    p[k]=p[k+1]=p[k+2]=Math.min(255,(punto?255:e<3?178:222)+a()*22);p[k+3]=255;
  }
  return mapa(p,'Espiga de las butacas',1);
}

let compartidas=null, usos=0;
function texturas() {
  usos++;
  return compartidas??={tejido:tejer(),espiga:estampar(),acero:cepillar(),...gotas(),...revestir()};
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
  const tela=g.clase==='tapizado', butaca=tela&&pieza.startsWith('butaca-');
  const metal=g.clase==='metal';
  if(!cristal&&!tela&&!metal)return;
  const p=g.pos, uv=new Float32Array(p.length/3*2);
  const frente=cristal ? new Float32Array(uv.length) : null;
  for(let j=0,k=0;j<p.length;j+=3,k+=2) {
    const x=p[j],y=p[j+1],z=p[j+2];
    if(cristal) {
      uv[k]=(x+z*.873)/.592;
      uv[k+1]=y/.592;
      // Canal continuo del parabrisas para el recorrido de la raqueta. Los
      // paños laterales quedan fuera del barrido y leen el borde exterior.
      if(Math.abs(g.nor[j+2])>.145) {
        frente[k]=.5+x/3.2;
        frente[k+1]=(y-1.42)/2.56;
      }
    } else if (butaca) {
      uv[k]=(x+.298*z)*5;
      uv[k+1]=(y-.794*z)*5;
    } else {
      // Repite el patrón cada 56 cm en el plano dominante de cada cara.
      const vertical=Math.abs(g.nor[j+1])>.68, lado=Math.abs(g.nor[j])>.54;
      uv[k]=(lado&&!vertical?z:x)/.56;
      uv[k+1]=(vertical?z:y)/.56;
    }
  }
  // El generador de tangentes del material metálico de WebGPU requiere
  // la coordenada primaria. Sólo las superficies tapizadas reservan UV0
  // para la paleta de color.
  b.setAttribute(tela?'uv1':'uv',new T.BufferAttribute(uv,2));
  if(frente)b.setAttribute('uv1',new T.BufferAttribute(frente,2));
}

// Los extremos de goma tienen su propia tonalidad frente al brazo de acero.
// Se localizan en el modelo ya decodificado, a la distancia mínima y máxima
// del eje de giro. El contacto usa las mismas posturas que la animación.
function goma(g,mv) {
  const R=new T.Matrix4().set(...mv.posturas.at(-1),0,0,0,1);
  const p=new T.Vector3(), q=new T.Vector3();
  let d0=Infinity,d1=-Infinity,a,b;
  for(let i=0,k=0;i<g.pos.length;i+=3,k+=4) {
    if(g.col[k+2]<315)continue;
    p.fromArray(g.pos,i);
    const d=q.copy(p).applyMatrix4(R).distanceToSquared(p);
    if(d<d0){d0=d;a=p.clone();}
    if(d>d1){d1=d;b=p.clone();}
  }
  if(!a || !b || a.distanceToSquared(b)<.012)return null;
  return {a,b};
}

function barrido() {
  const panel=document.createElement('canvas');
  panel.width=320;panel.height=256;
  const ctx=panel.getContext('2d');
  const mapa=new T.CanvasTexture(panel);
  mapa.name='Barrido sobre el parabrisas';mapa.channel=1;
  mapa.generateMipmaps=false;mapa.minFilter=T.LinearFilter;
  const palas=new Map();
  let reloj=0,proximo=0;
  const blanco=opacidad=>{
    ctx.globalCompositeOperation='source-over';ctx.fillStyle='#fff';
    ctx.globalAlpha=opacidad;ctx.fillRect(0,0,panel.width,panel.height);
    ctx.globalAlpha=1;
  };
  blanco(1);
  return {
    mapa,
    reiniciar(){palas.clear();blanco(1);mapa.needsUpdate=true;},
    avanzar(dt){reloj+=dt;},
    limpiar(mv,R,geometria) {
      if(reloj<proximo)return;
      let p=palas.get(mv);
      if(!p) {
        const q=geometria.find(g=>g.clase==='mate');
        const extremos=q&&goma(q,mv);
        if(!extremos)return;
        p={...extremos,t:-1};palas.set(mv,p);
      }
      if (p.t===reloj)return;
      // El agua vuelve gradualmente a la zona que acaba de pasar la pala.
      const primera=palas.values().next().value===p;
      if(primera && p.t>=0)blanco(1-Math.exp((p.t-reloj)*.94));
      const a=p.a.clone().applyMatrix4(R),b=p.b.clone().applyMatrix4(R);
      const x0=160+100*a.x,y0=398-100*a.y,x1=160+100*b.x,y1=398-100*b.y;
      ctx.globalCompositeOperation='destination-out';
      ctx.beginPath();ctx.moveTo(x0,y0);ctx.lineTo(x1,y1);
      if(p.t>=0) {ctx.lineTo(p.x1,p.y1);ctx.lineTo(p.x0,p.y0);ctx.closePath();ctx.fill();}
      ctx.lineWidth=2;ctx.lineJoin='round';ctx.stroke();
      Object.assign(p,{x0,y0,x1,y1,t:reloj});
      mapa.needsUpdate=true;
    },
    cerrar(){if(palas.size && reloj>=proximo)proximo=reloj+.033;}
  };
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
  mats.asiento.aoMap=t.espiga;mats.asiento.aoMapIntensity=.9;
  for(const k of ['pared','cielo']){mats[k].normalMap=t.vinilo;mats[k].normalScale.set(.11,.11);}
  mats.suelo.normalMap=t.vinilo;mats.suelo.normalScale.set(.42,.42);
  mats.tapizado.normalMap=t.vinilo;mats.tapizado.normalScale.set(.204,.191);
  mats.tapizado.roughnessMap=t.grano;
  mats.tapizado.aoMap=t.grano;mats.tapizado.aoMapIntensity=.61;
  mats.metal.normalMap=t.acero;mats.metal.normalScale.set(.164,.199);
  mats.vidrio.normalMap=t.normal;
  mats.vidrio.normalScale.set(.002,.002);
  let intensidad=0, lente, actual=null, agua, reflejo, noche=false;
  function ambiente() {
    if(!reflejo)return;
    reflejo.material.opacity=(noche?.094:.061)+intensidad*.026;
    reflejo.material.emissiveIntensity=noche?.088:.012;
  }
  function colocar(c,matriz,vidrios) {
    if(c!==actual||!vidrios)return;
    // Segunda cara del vidrio laminado. Sólo el coche del observador la
    // necesita. El sombreado usa las luces y el entorno de la estación.
    if(!reflejo) {
      reflejo=new T.Mesh(vidrios,new T.MeshStandardMaterial({color:0x507385,roughness:.083,
        metalness:.073,emissive:0xd9cca8,emissiveIntensity:0,envMapIntensity:1.75,
        transparent:true,depthWrite:false,side:T.BackSide}));
      reflejo.name='Cara interior del cristal';
      reflejo.matrixAutoUpdate=false;reflejo.renderOrder=2;
      root.add(reflejo);ambiente();
    }
    reflejo.visible=true;reflejo.geometry=vidrios;
    reflejo.matrix.copy(matriz);reflejo.matrixWorldNeedsUpdate=true;
    if(!intensidad)return;
    if(!lente) {
      agua=barrido();
      const normalMap=t.normal.clone(),alphaMap=t.densidad.clone();
      normalMap.needsUpdate=alphaMap.needsUpdate=true;
      const material=new T.MeshStandardMaterial({color:0xb8ccdf,roughness:.073,map:agua.mapa,
        normalMap,normalScale:new T.Vector2(.511,.511),alphaMap,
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
    actualizar(lluvia,dt,velocidad=0) {
      agua?.avanzar(dt);
      if(lente && intensidad && actual && dt>0) {
        // La película exterior permanece fija. Las gotas grandes se
        // deslizan por gravedad y el aire las arrastra hacia la cola.
        const {normalMap,alphaMap}=lente.material;
        const v=velocidad*(actual.girado?-1:1);
        normalMap.offset.x=(normalMap.offset.x+dt*Math.max(-.024,Math.min(.024,v*.00039)))%1;
        normalMap.offset.y=(normalMap.offset.y+dt*.012)%1;
        alphaMap.offset.copy(normalMap.offset);
      }
      const objetivo=lluvia?1:0;
      if(intensidad===objetivo)return false;
      const paso=Math.max(.02,dt*(lluvia?1.82:.43));
      intensidad=lluvia?Math.min(1,intensidad+paso):Math.max(0,intensidad-paso);
      ambiente();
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
      if(actual!==c)agua?.reiniciar();
      actual=c;
      if(lente)lente.visible=false;
      if(reflejo)reflejo.visible=false;
    },
    noche(si){noche=si;ambiente();},
    colocar(c,matriz,mallas) {
      if(c!==actual||c.nivel!=='cerca')return;
      colocar(c,matriz,mallas().find(q=>q.clase==='vidrio')?.geometria);
    },
    limpiar(c,mv,R,g) {
      if(agua && intensidad && actual===c && c.nivel==='cerca')agua.limpiar(mv,R,g);
    },
    cerrar(){agua?.cerrar();},
    liberar() {
      if(lente){lente.removeFromParent();lente.material.alphaMap.dispose();lente.material.normalMap.dispose();lente.material.dispose();}
      if(reflejo){reflejo.removeFromParent();reflejo.material.dispose();}
      agua?.mapa.dispose();
      soltar();
    }
  };
}
