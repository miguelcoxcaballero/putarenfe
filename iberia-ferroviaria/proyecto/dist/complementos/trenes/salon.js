// Las posiciones de observación se contrastan con los huecos de la malla.
// Todo el cálculo usa metros locales del coche y se hace sólo al entrar.
import * as T from '../../estaciones/vendor/three.js';

// Muchos asientos comparten el mismo paño de vidrio o el mismo piso.
// Las pruebas repetidas recorren únicamente los triángulos de una banda.
const bandas=new WeakMap(), vacia=[];
function seleccionar(g,eje,z) {
  const {pos:p,ind:t}=g;
  if(t.length<1350)return t;
  let ejes=bandas.get(g);
  if(!ejes){ejes=[];bandas.set(g,ejes);}
  const q=ejes[eje]??={n:0};
  if(++q.n<=6)return t;
  const escala=eje===2?1.67:5;
  if(!q.grupos) {
    const grupos=q.grupos=new Map();
    for(let i=0;i<t.length;i+=3) {
      const a=t[i],b=t[i+1],c=t[i+2];
      const u=p[3*a+eje],v=p[3*b+eje],w=p[3*c+eje];
      const lo=Math.floor(Math.min(u,v,w)*escala),hi=Math.floor(Math.max(u,v,w)*escala);
      for(let j=lo;j<=hi;j++) {
        let l=grupos.get(j);
        if(!l)grupos.set(j,l=[]);
        l.push(a,b,c);
      }
    }
    for(const [j,l] of grupos)grupos.set(j,Uint32Array.from(l));
  }
  return q.grupos.get(Math.floor(z*escala))||vacia;
}

// Primer corte de una vertical (1), transversal (0) o longitudinal (2) con la
// geometría triangulada. Sirve para encontrar lunas y falsos techos incluso
// en los coches de dos pisos o con caja de sección variable.
export function corte(grupo,eje,a,z,origen,signo=1) {
  if(!grupo)return Infinity;
  const p=grupo.pos,A=eje===0?1:0,B=eje===2?1:2,t=seleccionar(grupo,B,z);
  let d=Infinity;
  for(let i=0;i<t.length;i+=3) {
    const j=t[i]*3,k=t[i+1]*3,l=t[i+2]*3;
    if(z<Math.min(p[j+B],p[k+B],p[l+B]) || z>Math.max(p[j+B],p[k+B],p[l+B]))continue;
    const x0=p[j+A],z0=p[j+B],u=p[k+A]-x0,v=p[k+B]-z0;
    const r=p[l+A]-x0,s=p[l+B]-z0,det=u*s-r*v;
    if(Math.abs(det)<1e-10)continue;
    const h=((a-x0)*s-(z-z0)*r)/det;
    if(h<-.00001||h>1.00001)continue;
    const b=((z-z0)*u-(a-x0)*v)/det;
    if(b<-.00001||h+b>1.00001)continue;
    const x=p[j+eje]*(1-h-b)+p[k+eje]*h+p[l+eje]*b;
    if((x-origen)*signo>.002)d=Math.min(d,(x-origen)*signo);
  }
  return d;
}

// Encuadre de marcha. Evitar el montante central de las lunas partidas y
// mantener una distancia de seguridad a la luna aunque sea muy inclinada.
export function vistaDeViaje(v,cristal,punto,pupitre) {
  const [x0,y0,z0]=v.ojo;
  let mejor=-Infinity, elegida;
  const abertura=(x,y)=>corte(cristal,2,x,y,z0,-1);
  for(const x of [x0,x0-.146,x0+.146,x0-.293,x0+.293,x0-.492,x0+.492]) {
    const y=y0+(z0>2.67?.014:.049);
    const d=abertura(x,y);
    if(!Number.isFinite(d)||d<.13)continue;
    let valor=-Math.abs(x-x0)*.33;
    for (const [dx,dy,peso] of [[.16,0,2],[-.16,0,2],[.355,0,1],[-.355,0,1],
            [0,-.116,2],[0,.113,2],[.465,-.121,.6],[-.465,-.121,.6]]) {
      if(Number.isFinite(abertura(x+dx,y+dy)))valor+=peso;
    }
    if(valor<=mejor)continue;
    mejor=valor;
    const largo=z0>2.67;
    const z=z0+(largo?.045:.032),fov=largo?66:65;
    // En las cabinas cortas debe poder leerse el velocímetro sin perder
    // el horizonte. Proyectar el centro del pupitre al 80 % de la altura.
    let descenso=.903;
    if(!largo && pupitre) {
      const alfa=Math.atan2(y-pupitre.y,z-pupitre.z);
      const inclinacion=alfa-Math.atan(.6*Math.tan(fov*Math.PI/360));
      descenso=6.121*Math.tan(Math.max(.10,Math.min(.194,inclinacion)));
    }
    elegida={ojo:punto([x,y,z]),mira:punto([x*.83,y-descenso,z-6.121]),fov};
  }
  return elegida;
}

export function ventanillas(coches,asientos,nivel) {
  if(!nivel || !asientos.length)return [];
  const vistas=[];
  for(const s of [1,-1]) {
    const candidatas=[];
    for(const plaza of asientos) {
      const c=coches[plaza.coche-1], lado=s*(c.girado?-1:1);
      const margen=c.v.ancho/2-s*plaza.x;
      if(margen>.58 || margen<.15)continue;
      const dir=plaza.giro===180?1:-1;
      const z=plaza.z+dir*.112, local=c.girado?c.z1-z:z-c.z0;
      const y=plaza.y+.697, dx=margen+.044, distancia=dir*(c.girado?-1:1)*dx;
      const centro=local+distancia*.82;
      const ventana=c.v.ventanas.find(q=>q.y0+.068<y&&q.y1-.064>y&&q.z0+.117<centro&&q.z1-.117>centro);
      if(!ventana)continue;
      // Favorecer vistas hacia la marcha, con montantes a ambos lados.
      const borde=Math.min(ventana.z1-centro,centro-ventana.z0);
      const prioridad=Math.min(borde,.91)-(dir>0?.16:0)-Math.abs(local-c.v.largo/2)*.009+
        Math.min(.38,Math.max(0,y-3.1))+(c.delante||c.detras?0:.03);
      candidatas.push({c,plaza,lado,dir,local,z,y,centro,prioridad});
    }
    candidatas.sort((a,b)=>a.plaza.coche-b.plaza.coche||a.y-b.y||a.z-b.z);
    const disponibles=[], ordinales=new Map();
    let indiceAsiento=0, mejor=-Infinity;
    for(const {c,plaza,lado,dir,z,y,centro,prioridad} of candidatas) {
      const vidrio=nivel.mallas[c.v.id].find(g=>g.clase==='vidrio');
      if(!vidrio)continue;
      const libre=(y,z)=>Number.isFinite(corte(vidrio,0,y,z,.48*lado,lado));
      if(!libre(y,centro)||!libre(y-.127,centro)||!libre(y+.122,centro))continue;
      if(!libre(y,centro-.14)||!libre(y,centro+.14))continue;
      const x=plaza.x-s*.044;
      if(prioridad>mejor) {
        mejor=prioridad;
        indiceAsiento=disponibles.length;
      }
      const piso=c.v.interiores?.some(v=>v.id==='superior')?(y>3?'Superior':'Inferior'):'';
      const clave=plaza.coche+'/'+piso;
      const ordinal=(ordinales.get(clave)||0)+1;
      ordinales.set(clave,ordinal);
      const nombre=['Coche '+plaza.coche,piso,plaza.plaza?'Plaza '+plaza.plaza:'Ventana '+ordinal].filter(Boolean).join(' · ');
      disponibles.push({ojo:[x,y,z],mira:[x+s*4,y-.461,z+dir*3.28],coche:plaza.coche,piso,nombre,
        fila:plaza.fila,letra:plaza.letra,plaza:plaza.plaza});
    }
    if(!disponibles.length)continue;
    const {ojo,mira}=disponibles[indiceAsiento];
    vistas.push({id:s===1?'ventanilla':'ventanilla-izquierda',
      nombre:s===1?'Ventanilla derecha':'Ventanilla izquierda',
      ojo,mira,fov:76,indiceAsiento,asientos:disponibles});
  }
  return vistas;
}

const dos=x=>String(x).padStart(2,'0');
export function horaLlegada(n) {
  if(!Number.isFinite(n))return '';
  const dia=Math.floor(n/1440), t=n-dia*1440;
  return dos(Math.floor(t/60))+':'+dos(t%60)+(dia>0?' +'+dia:'');
}
const recortar=x=>String(x||'').replace(/\s+/g,' ').trim();
const DESTINO={ave:'#379bd0',avlo:'#1fc7ac',cercanias:'#df4248',rodalies:'#e87529',
  regional:'#ae719c',intercity:'#b85b96',lottu:'#2ea275',ouigo:'#35a5ca',iryo:'#ac1831'};
function escribir(ctx,{linea,destino,producto,velocidad,minuto,serie,familia,puertas,proxima,llegada}) {
  const box=(x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(x,y,w,h);};
  const letra=(t,x,y,tam,color='#f5fbff',ancho=480,align='left')=>{
    ctx.font='600 '+tam+'px Arial,sans-serif';ctx.fillStyle=color;
    ctx.textAlign=align;ctx.textBaseline='middle';ctx.fillText(t,x,y,ancho);
  };
  const reloj=Number.isFinite(minuto)?dos(Math.floor(minuto/60))+':'+dos(Math.floor(minuto%60)):'';
  const base=DESTINO[familia]||'#418bc9';
  box(0,0,768,174,'#0e2032');box(0,0,768,8,base);box(0,110,768,64,'#1d3345');
  if(proxima) {
    const hora=horaLlegada(llegada);
    letra(hora?'Próxima parada':'Estación',24,28,26,'#91d5f3');
    letra(proxima,24,77,50,'#fff',hora?513:reloj?536:713);
    letra(hora||reloj,744,67,47,hora?'#ffde91':'#dbeef6',194,'right');
  } else {
    letra(destino||producto||serie,24,63,58,'#fcfcff',reloj?531:710);
    letra(reloj,744,63,52,'#dbeef6',161,'right');
  }
  box(0,110,239,64,base);
  letra(linea||producto||serie,119,145,35,'#fff',206,'center');
  const aviso=puertas?'Puertas abiertas':velocidad+' km/h';
  if(proxima && destino)letra('→ '+destino,255,145,29,'#d7eaf3',264);
  letra(aviso,744,145,35,puertas?'#ffcd75':'#d7eaf3',proxima?201:457,'right');
}

// Los monitores del coche comparten una textura y se leen desde ambos
// extremos. La pantalla se repinta sólo cuando cambia el contenido.
export function montarInformacion(root,op) {
  const familia=op.librea.split('-')[0];
  const serie=String(op.m.ficha.nombre||op.modelo).split('·')[0].trim();
  const producto=recortar(op.producto);
  let linea=recortar(op.linea), destino=recortar(op.destino);
  let caja,otra,pantalla,contexto,textura,ultima='',activo=null;
  const montajes=new WeakMap();

  function montaje(c,v) {
    if(montajes.has(v))return montajes.get(v);
    const l=v.mira[2]-v.ojo[2];
    const puntos=[];
    if(l>3.32) {
      const tapizado=op.m.niveles.cerca.mallas[c.v.id].find(g=>g.clase==='tapizado');
      const x=v.ojo[0],y=v.ojo[1];
      // Van sobre la puerta de cada extremo de la sala, como en el tren real.
      const pasos=op.m.niveles.cerca.vehiculos[c.v.id].instancias.filter(i=>i.pieza==='paso-sala'&&Math.abs(i.y+1.5-y)<.9).map(i=>i.z);
      const fin=(z,s)=>{const p=pasos.filter(q=>Math.abs(q-z)<2.6).sort((i,j)=>Math.abs(i-z)-Math.abs(j-z))[0];return p===undefined?z:p+s*.34;};
      const posiciones=[fin(v.mira[2],-1)];
      if(l>7)posiciones.push(fin(v.ojo[2],1));
      for(const z of posiciones) {
        const alto=corte(tapizado,1,x,z,y);
        // En los pisos más bajos se respeta el gálibo de los pasajeros.
        if(alto>.483 && alto<.981)puntos.push(new T.Matrix4().makeTranslation(x,y+alto-.103,z));
      }
    }
    montajes.set(v,puntos);
    return puntos;
  }
  function dintel(c,p) {
    if(montajes.has(p))return montajes.get(p);
    const tapizado=op.m.niveles.cerca.mallas[c.v.id].find(g=>g.clase==='tapizado');
    const puntos=[],y=p.y0+1.56;
    for(const s of [-1,1]) {
      if((s===1&&p.lados==='izquierdo')||(s===-1&&p.lados==='derecho'))continue;
      const x=s*(c.v.ancho/2-.292);
      const h=corte(tapizado,1,x,p.z,y);
      const bajo=corte(tapizado,1,x,p.z,y,-1);
      if(!Number.isFinite(h+bajo)||h+bajo<2.113||h>1.061||bajo<1.17)continue;
      const m=new T.Matrix4().makeRotationY(s*Math.PI/2);
      m.scale(new T.Vector3(.882,.674,.69));
      m.setPosition(x,y+h-.071,p.z);puntos.push(m);
    }
    montajes.set(p,puntos);return puntos;
  }
  function iniciar() {
    if(caja)return;
    const canvas=document.createElement('canvas');
    canvas.width=768;canvas.height=174;
    contexto=canvas.getContext('2d',{alpha:false});
    textura=new T.CanvasTexture(canvas); textura.colorSpace=T.SRGBColorSpace;
    textura.name='Información a bordo';
    caja=new T.Mesh(new T.BoxGeometry(.812,.218,.088),new T.MeshStandardMaterial({color:0x30353e,roughness:.48}));
    caja.matrixAutoUpdate=false;caja.name='Monitor a bordo';
    pantalla=new T.Mesh(new T.PlaneGeometry(.768,.174),new T.MeshBasicMaterial({map:textura,toneMapped:false}));
    pantalla.position.z=-.045;pantalla.rotation.y=Math.PI;
    pantalla.name='Información a bordo';caja.add(pantalla);
    for(const x of [-.27,.27]) {
      const pie=new T.Mesh(new T.CylinderGeometry(.011,.011,.12,8),caja.material);
      pie.position.set(x,.145,0);caja.add(pie);
    }
    const vuelta=pantalla.clone();
    vuelta.position.z=.045;vuelta.rotation.y=0;caja.add(vuelta);
    otra=caja.clone();root.add(caja,otra);
  }
  return {
    acercar(c,cam) {
      const z=c&&(c.girado?c.z1-cam.z:cam.z-c.z0);
      const v=c?.v?.interiores?.find(v=>/^(salon|club|preferente|superior)$/.test(v.id)&&
        z>=v.ojo[2]-.73 && z<v.mira[2]+.32 && Math.abs(cam.y-v.ojo[1])<.81);
      const puerta=c && !v && c.v.puertas.find(p=>Math.abs(p.z-z)<p.ancho/2+.63&&Math.abs(cam.y-p.y0-1.6)<.91);
      const puntos=v?montaje(c,v):puerta?dintel(c,puerta):[];
      activo=puntos.length?{c,puntos}:null;
      if(!activo) {if(caja)caja.visible=otra.visible=false;return;}
      iniciar();
      caja.visible=true;
      otra.visible=puntos.length>1;
    },
    colocar(c,M) {
      if(!activo || c!==activo.c)return;
      caja.matrix.multiplyMatrices(M,activo.puntos[0]);
      caja.matrixWorldNeedsUpdate=true;
      if(otra.visible) {
        otra.matrix.multiplyMatrices(M,activo.puntos[1]);
        otra.matrixWorldNeedsUpdate=true;
      }
    },
    rotular(l,d){linea=recortar(l);destino=recortar(d);ultima='';},
    actualizar(e,v) {
      if(!caja?.visible)return false;
      const velocidad=Math.round(Math.abs(v||0)*3.6), minuto=Math.floor(e.minuto);
      const puertas=e.puertas.izquierdo>.01||e.puertas.derecho>.01;
      const {proxima,llegada}=e;
      const clave=[velocidad,minuto,puertas,proxima,llegada].join('/');
      if(clave===ultima)return false;
      escribir(contexto,{linea,destino,producto,velocidad,minuto,serie,familia,puertas,proxima,llegada});
      textura.needsUpdate=true;ultima=clave;
      return true;
    },
    liberar() {
      if(!caja)return;
      caja.removeFromParent();otra.removeFromParent();textura.dispose();
      caja.traverse(m=>m.geometry?.dispose());
      for(const m of [caja,pantalla])m.material.dispose();
      caja=otra=pantalla=contexto=textura=activo=null;
    }
  };
}
