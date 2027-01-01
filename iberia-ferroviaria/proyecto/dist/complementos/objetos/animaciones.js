// Cómo se mueve cada tipo de objeto. Una animación es:
//   copias(pieza,sitio,cab)  cuántas veces se repite la pieza en un sitio (peldaños, maletas…)
//   pose(pieza,sitio,j,M,cab)  matriz de la copia j en los ejes del objeto; false = no se ve
//   tick(sitio,e,cab)  avanza el estado; devuelve si algo se ha movido
// e = {dt,t,ojo,gente:[{x,y,z}],minute,rows}. El frente de los objetos mira a +z.
import * as T from '../../estaciones/vendor/three.js';

const TAU=Math.PI*2,G=Math.PI/180;
const limita=(v,a=0,b=1)=>v<a?a:v>b?b:v,suave=v=>{v=limita(v);return v*v*(3-2*v)};
const _a=new T.Matrix4(),_b=new T.Matrix4(),_v=new T.Vector3(),_n=new T.Vector3();
const eje=(p,d)=>_n.fromArray(p?.eje||d).normalize();
// Giro o deslizamiento de una pieza según su ficha: pivote, eje y recorrido.
function mueve(M,p,a,{ejeDe=[0,1,0],recorrido=1.5,modo='giro'}={}){
  const r=(p?.recorrido??recorrido)*a;
  if((p?.mueve||modo)==='desliza')return M.makeTranslation(...eje(p,ejeDe).multiplyScalar(r).toArray());
  const c=p?.pivote||[0,0,0];
  return M.makeTranslation(c[0],c[1],c[2]).multiply(_a.makeRotationAxis(eje(p,ejeDe),r)).multiply(_b.makeTranslation(-c[0],-c[1],-c[2]));
}
const hacia=(v,meta,paso)=>v<meta?Math.min(meta,v+paso):Math.max(meta,v-paso);
// Distancia de la persona más cercana, en los ejes del objeto.
function cerca(s,gente,{ancho=1.4,fondo=2,alto=2.5,centro=0}={}){
  const c=Math.cos(s.giro),n=Math.sin(s.giro);
  for(const p of gente||[]){
    const x=p.x-s.x,z=p.z-s.z;if(Math.abs(x)>9||Math.abs(z)>9||Math.abs((p.y??s.y)-s.y)>alto)continue;
    const lx=c*x-n*z-centro,lz=n*x+c*z;
    if(Math.abs(lx)<ancho&&Math.abs(lz)<fondo)return true;
  }
  return false;
}

// ---- escalera mecánica ----------------------------------------------------
// Recorrido del peldaño: llano, curva, rampa, curva, llano. Se tabula por longitud de
// cadena (los peldaños van a 40 cm unos de otros a lo largo de ella), así que en los
// embarques quedan enrasados y en la rampa suben 20 cm, como los de verdad.
export function recorrido({alto=4,angulo=30,plano=1.2,largo=null,radio=1.6}={}){
  const a=Math.max(.01,Math.min(35,angulo||30))*G,signo=Math.sign(alto)||1,H=Math.abs(alto);
  const R=Math.min(radio,H/(2*(1-Math.cos(a)))*.98),ht=R*(1-Math.cos(a)),rampa=Math.max(0,(H-2*ht)/Math.sin(a)),arco=R*a;
  const hor=2*R*Math.sin(a)+rampa*Math.cos(a);
  if(largo>hor+.6)plano=(largo-hor)/2;
  const L=2*plano+2*arco+rampa,ancho=2*plano+hor;
  const en=s=>{
    // x: avance horizontal desde el embarque de abajo; y: altura.
    if(s<=plano)return [s,0];
    s-=plano;if(s<arco){const t=s/R;return [plano+R*Math.sin(t),R*(1-Math.cos(t))]}
    s-=arco;const x1=plano+R*Math.sin(a);
    if(s<rampa)return [x1+s*Math.cos(a),ht+s*Math.sin(a)];
    s-=rampa;const x2=x1+rampa*Math.cos(a),y2=ht+rampa*Math.sin(a);
    if(s<arco){const t=a-s/R;return [x2+R*(Math.sin(a)-Math.sin(t)),y2+R*(Math.cos(t)-Math.cos(a))]}
    s-=arco;return [x2+R*Math.sin(a)+s,H];
  };
  return {L,ancho,en,signo,alto:H};
}
const PASO=.4,VEL=.5;
const datosDe=(s,cab)=>({...cab?.anima,...s.datos});
const sentido=s=>{const v=s.datos?.sentido??s.datos?.sube;return v==='baja'||v===-1||v===false?-1:v==='para'||v===0?0:v?1:s.azar<.5?-1:1};
// Dos radios de transición distintos y dos cabezas fijas. El alzado se
// calcula en el plano del fabricante y después se ajusta al hueco medido.
// Así el pasamanos mantiene su altura aunque cambie la longitud en planta.
export function alzado(d){
  const a=d.angulo*G,co=Math.cos(a),si=Math.sin(a),tg=si/co;
  const H=Math.max(1.7,Math.abs(d.alto)),X=H/tg,D=X+d.inferior+d.superior;
  const sx=limita(d.ancho,.55,2),sz=Math.max(.35,d.largo/D),pie=(D/2-d.inferior)*sz,cabeza=pie-sz*X;
  const A=d.empalmeInf/co,B=(X-d.empalmeSup)/co,n=Math.max(1,Math.round((B-A)/d.modulo)),dl=(B-A)/n;
  const t=Math.tan(a/2),r=d.radioInf,R=d.radioSup;
  const izq=d.inferior-d.peine,der=d.superior-d.peine;
  const llano=izq-r*t,arco=r*a,pendiente=H/si-(r+R)*t;
  const L=llano+arco+pendiente+R*a+der-R*t;
  function en(q){
    let m=q-llano;
    if(m<0)return [q-izq,0];
    if(m<arco)return [r*(Math.sin(m/r)-t),r*(1-Math.cos(m/r))];
    m-=arco;
    if(m<pendiente)return [(m+r*t)*co,(m+r*t)*si];
    m-=pendiente;
    if(m<R*a)return [X+R*(t-Math.sin(a-m/R)),H-R*(1-Math.cos(a-m/R))];
    return [X+R*t+m-R*a,H];
  }
  return {H,X,D,sx,sz,pie,cabeza,A,n,dl,L,en,a,co,si};
}
const alzadoDe=(s,cab)=>s.est.alzado||=alzado(datosDe(s,cab));
function encaja(pieza,s,j,M,cab){
  const d=cab.anima,r=alzadoDe(s,cab),{sx,sz,H,pie,cabeza}=r;
  if(pieza==='pie'||pieza==='cabeza'){
    const inf=pieza==='pie';
    return M.makeScale(sx,1,sz).setPosition(0,inf?0:H-d.alto,(inf?pie:cabeza)-sz*d[pieza]);
  }
  if(pieza==='tramo'){
    const t=r.A+j*r.dl;
    return M.makeScale(sx,1,sz).setPosition(0,t*r.si,pie-sz*t*r.co)
      .multiply(_a.makeRotationX(r.a)).scale(_v.set(1,1,r.dl/d.modulo))
      .multiply(_b.makeTranslation(0,-d.alto/2,0));
  }
  const q=(j-1)*PASO+(s.est.fase||0);
  if(q>r.L+.02)return false;
  const [x,y]=r.en(q),b=q<0||q>r.L-PASO;
  if(cab.id==='rampa-mecanica'){
    const [x1,y1]=r.en(q+PASO),a=Math.atan2(y1-y,x1-x);
    return M.makeScale(sx,1,sz).setPosition(0,y-(b?.01:0),pie-sz*x)
      .multiply(_a.makeRotationX(a)).scale(_v.set(1,1,Math.hypot(x1-x,y1-y)/PASO))
      .multiply(_b.makeTranslation(0,0,-d.origenPel));
  }
  return M.makeScale(sx,1,sz).setPosition(0,y-(b?.01:0),pie-sz*(x+d.origenPel));
}
const escalera={
  alcance:70,
  ruta(s,cab){return s.est.ruta||=recorrido(datosDe(s,cab))},
  estatica:pieza=>pieza!=='peldano'&&pieza!=='paleta',
  copias(pieza,s,cab){
    if(cab.anima.modulo){
      const r=alzadoDe(s,cab);
      return pieza==='tramo'?r.n:pieza==='peldano'?Math.ceil(r.L/PASO)+2:1;
    }
    return pieza==='peldano'||pieza==='paleta'?Math.ceil(this.ruta(s,cab).L/PASO)+1:1;
  },
  pose(pieza,s,j,M,cab){
    if(cab.anima.modulo)return encaja(pieza,s,j,M,cab);
    if(pieza!=='peldano'&&pieza!=='paleta')return M.identity();
    const r=this.ruta(s,cab),k=j*PASO+(s.est.fase||0)-PASO*.5;
    if(k<-PASO*.5||k>r.L+PASO*.5)return false;
    const [x,y]=r.en(limita(k,0,r.L));
    // Embarque de abajo en +z; sube hacia −z.
    return M.makeTranslation(0,y-(k<PASO||k>r.L-PASO?.004:0),r.ancho/2-x-(k<0?k:k>r.L?k-r.L:0));
  },
  tick(s,e){
    const d=sentido(s);if(!d)return false;
    s.est.fase=((s.est.fase||0)+d*VEL*e.dt)%PASO;if(s.est.fase<0)s.est.fase+=PASO;
    return true;
  }
};
// En los pasillos se usa +z local como sentido de marcha por omisión. Al
// girar el conjunto también giran las flechas, el pasamanos y el viajero.
export function avancePasillo(datos={}){
  const dir=datos.sentido??datos.sube;
  return dir===-1||dir===false||dir==='baja'?-1:dir===0||dir==='para'?0:1;
}
const pasillo={
  ...escalera,
  ruta(s,cab){
    if(s.est.ruta)return s.est.ruta;
    const d=datosDe(s,cab),k=Math.max(.16,d.largo/cab.anima.largo);
    const L=(cab.anima.largo-2*cab.anima.peine)*k;
    return s.est.ruta={L,k,n:Math.ceil(L/PASO)+1};
  },
  pose(pieza,s,j,M,cab){
    const {L,k,n}=this.ruta(s,cab);
    if(pieza!=='paleta')return M.makeScale(1,1,k);
    if(j>=n)return false;
    const z=(j-.5)*PASO+(s.est.fase||0)-L*.5;
    if(z>L*.5+PASO*.5)return false;
    return M.makeTranslation(0,0,z);
  },
  tick(s,e,cab){
    const v=avancePasillo(s.datos)*cab.anima.velocidad;
    if(!v)return false;
    s.est.fase=(((s.est.fase||0)+v*e.dt)%PASO+PASO)%PASO;
    return true;
  }
};

// ---- ascensor -------------------------------------------------------------
const ascensor={
  alcance:80,
  paradas(s,cab){const d=datosDe(s,cab);return d.paradas?.length?d.paradas:[0,d.alto||4]},
  estatica:pieza=>['puerta-planta','fuste','frente','cierre'].includes(pieza),
  copias(pieza,s,cab){
    const n=this.paradas(s,cab).length;
    return /^hoja|^puerta-planta/.test(pieza)?n:pieza==='frente'?n-1:1;
  },
  pose(pieza,s,j,M,cab){
    const P=this.paradas(s,cab),e=s.est,y=e.y??P[0],p=cab?.piezas?.[pieza],izq=/izq/.test(pieza),w=(cab?.anima?.paso||.9)*.52;
    const d=cab.anima,H=P.at(-1),k=d.ancho?limita((s.datos.ancho||d.ancho)/d.ancho,.6,3):1;
    const v=d.fondo?limita((s.datos.fondo||d.fondo)/d.fondo,.6,3):1;
    if(pieza==='fuste')return M.makeScale(k,(H+d.coronacion)/(d.alto+d.coronacion),v);
    if(pieza==='cierre')return M.makeScale(k,1,v).setPosition(0,H-d.alto,0);
    if(pieza==='puerta-planta')return M.makeScale(k,1,v).setPosition(0,P[j],0);
    if(pieza==='frente'){
      const h=(P[j+1]-P[j]-2.516)/(d.alto-2.516);
      if(h<=0)return false;
      return M.makeScale(k,h,v).setPosition(0,P[j]+2.516*(1-h),0);
    }
    const hoja=a=>mueve(M,p,a,{modo:'desliza',ejeDe:[izq?-1:1,0,0],recorrido:w});
    if(/^hoja/.test(pieza)){const q=hoja((e.parada??0)===j&&e.fase!=='viaja'?suave(e.puerta||0):0);q.elements[13]+=P[j];return q.premultiply(_a.makeScale(k,1,v))}
    if(/hoja/.test(pieza)){const q=hoja(suave(e.puerta||0));q.elements[13]+=y;return q.premultiply(_a.makeScale(k,1,v))}
    if(/contrapeso/.test(pieza))return M.makeTranslation(0,P[0]+P[P.length-1]-y,0);
    return M.makeScale(k,1,v).setPosition(0,y,0);
  },
  tick(s,e,cab){
    const P=this.paradas(s,cab),q=s.est;
    if(q.pasajero)return true;
    if(!q.fase){q.fase='espera';q.parada=s.azar<.5?0:P.length-1;q.y=P[q.parada];q.reloj=4+s.azar*18;q.puerta=0}
    q.reloj-=e.dt;
    if(q.fase==='espera'){
      const abre=q.reloj>2.4&&q.reloj<9;                      // puertas: abren, esperan y cierran
      const antes=q.puerta;q.puerta=hacia(q.puerta,abre?1:0,e.dt/1.6);
      if(q.reloj<=0){
        let n=q.parada;while(n===q.parada&&P.length>1)n=P.length===2?1-q.parada:Math.floor(Math.random()*P.length);
        q.fase='viaja';q.de=P[q.parada];q.a=P[n];q.meta=n;q.t=0;q.T=Math.max(2.5,Math.abs(q.a-q.de)/1.0+1.5);
      }
      return antes!==q.puerta||q.reloj<=0;
    }
    q.t+=e.dt;const u=limita(q.t/q.T);
    q.y=q.de+(q.a-q.de)*(u*u*u*(u*(u*6-15)+10));             // sin tirones al arrancar ni al frenar
    if(u>=1){q.fase='espera';q.parada=q.meta;q.y=q.a;q.reloj=9.6+Math.random()*16}
    return true;
  }
};

// ---- puertas, tornos y control --------------------------------------------
const puerta={
  alcance:45,
  pose(pieza,s,j,M,cab){
    const p=cab?.piezas?.[pieza],izq=/izq/.test(pieza)||pieza==='hoja',w=(datosDe(s,cab).ancho||2)*.48;
    return mueve(M,p,suave(s.est.a||0),{modo:'desliza',ejeDe:[izq?-1:1,0,0],recorrido:pieza==='hoja'?w*2:w});
  },
  tick(s,e,cab){
    const q=s.est,d=datosDe(s,cab),hay=cerca(s,e.gente,{ancho:(d.ancho||2)*.5+.7,fondo:3.1});
    q.sigue=hay?1.4:Math.max(0,(q.sigue||0)-e.dt);
    const antes=q.a||0;q.a=e.dt?hacia(antes,q.sigue>0?1:0,e.dt/(q.sigue>0?.85:1.9)):Number(hay);
    return antes!==q.a;
  }
};
const torno={
  alcance:35,
  pose(pieza,s,j,M,cab){
    const p=cab?.piezas?.[pieza],a=suave(s.est.a||0);
    if(/tripode/.test(pieza))return mueve(M,{...p,mueve:'giro',recorrido:120*G},(s.est.vuelta||0),{ejeDe:[1,0,1]});
    const izq=/izq/.test(pieza);
    return mueve(M,p,a,{modo:'giro',recorrido:(izq?-1:1)*86*G});
  },
  tick(s,e,cab){
    const q=s.est,hay=cerca(s,e.gente,{ancho:.55,fondo:1.25});
    if(!e.gente?.length){q.azar=(q.azar??s.azar*30)-e.dt;if(q.azar<0){q.sigue=1.5;q.azar=14+Math.random()*40}}
    if(hay)q.sigue=1.1;else q.sigue=Math.max(0,(q.sigue||0)-e.dt);
    const antes=q.a||0,v=q.vuelta||0;q.a=e.dt?hacia(antes,q.sigue>0?1:0,e.dt/.45):Number(hay);
    q.vuelta=Math.floor(v)+(q.sigue>0||v%1>0?Math.min(1,v%1+e.dt/.9):0);
    return antes!==q.a||v!==q.vuelta;
  }
};
const VEL_CINTA=.2;
const rayosx={
  alcance:35,
  tramo(s,cab){const c=datosDe(s,cab).cinta||{};return {z0:c.z0??1.4,z1:c.z1??-1.4,y:c.y??.72}},
  copias(pieza,s,cab){const c=this.tramo(s,cab);return pieza==='maleta'||pieza==='bandeja'?Math.max(1,Math.round(Math.abs(c.z1-c.z0)/1.05)):1},
  pose(pieza,s,j,M,cab){
    if(pieza!=='maleta'&&pieza!=='bandeja')return M.identity();
    if(s.datos?.canal){
      const p=s.est.pasajero;
      if(!p||j||p.maleta!==(pieza==='maleta'))return false;
      const c=this.tramo(s,cab),q=cab.piezas[pieza].pivote;
      return M.makeTranslation(-q[0],c.y-q[1],c.z0+(c.z1-c.z0)*p.progreso-q[2]);
    }
    const c=this.tramo(s,cab),L=Math.abs(c.z1-c.z0),n=this.copias(pieza,s,cab),v=(j/n+(s.est.fase||0)/L)%1,vuelta=Math.floor(j/n+(s.est.fase||0)/L);
    const h=Math.abs(Math.sin((j*7.3+vuelta*3.1+s.azar*9)*12.9898)*43758.5)%1;
    if((h<.42)!==(pieza==='bandeja')||h>.86)return false;     // de vez en cuando, un hueco
    const p=cab?.piezas?.[pieza]?.pivote||[0,0,0];
    M.makeRotationY((h-.5)*(pieza==='bandeja'?.12:.5));
    M.scale(_v.setScalar(pieza==='bandeja'?1:.86+h*.3));
    M.multiply(_a.makeTranslation(-p[0],-p[1],-p[2]));
    const q=v<.03||v>.97?.0:1;
    return q?M.premultiply(_b.makeTranslation((h-.5)*.1,c.y,c.z0+(c.z1-c.z0)*v)):false;
  },
  tick(s,e){
    if(s.datos?.canal){
      const old=s.est.pasajero;
      s.est.pasajero=e.gente?.find(p=>p.canal===s.datos.canal&&p.progreso>=0&&p.progreso<=1);
      return !!(old||s.est.pasajero);
    }
    // La cinta se para de vez en cuando: quien mira la pantalla quiere ver algo mejor.
    const q=s.est;q.pausa=(q.pausa??6+s.azar*12)-e.dt;if(q.pausa<-2.2)q.pausa=8+Math.random()*18;
    if(q.pausa<0)return false;
    q.fase=(q.fase||0)+e.dt*VEL_CINTA;return true;
  }
};

// ---- reloj, ventiladores, banderas ----------------------------------------
const reloj={
  alcance:120,
  pose(pieza,s,j,M,cab){
    const q=s.est,p=cab?.piezas?.[pieza]||{},m=q.minuto??0;
    const a=/hora/.test(pieza)?m/720:/segund/.test(pieza)?q.segundo||0:m/60;
    return mueve(M,{pivote:p.pivote,eje:p.eje||[0,0,1],mueve:'giro',recorrido:-TAU},a);
  },
  tick(s,e){
    // El minutero salta con un pequeño rebote; el segundero da la vuelta en 58,5 s y espera.
    const q=s.est,meta=Math.floor(e.minute||0);let vivo=false;
    if(q.meta!==meta){q.de=q.meta===undefined||Math.abs(meta-q.meta)>2?meta:q.meta;q.meta=meta;q.t=0}
    if(q.t<.5){q.t+=e.dt;const u=limita(q.t/.18),r=q.t>.18?Math.sin((q.t-.18)*42)*Math.exp(-(q.t-.18)*14)*.11:0;q.minuto=q.de+(q.meta-q.de)*(u*u)+r;vivo=true}
    else q.minuto=q.meta;
    // Todas las manecillas salen de la misma hora: la del juego.
    const g=Math.min(1,(((e.minute||0)%1+1)%1)*60/58.5);
    if(Math.abs(g-(q.segundo||0))>.0015){q.segundo=g;vivo=true}
    return vivo&&s.d<60;
  }
};
const gira={
  alcance:90,
  pose(pieza,s,j,M,cab){return mueve(M,{pivote:cab?.piezas?.[pieza]?.pivote,eje:cab?.piezas?.[pieza]?.eje||[0,1,0],mueve:'giro',recorrido:TAU},s.est.g||0)},
  tick(s,e,cab){s.est.g=((s.est.g??s.azar)+e.dt*(datosDe(s,cab).vueltas??.8))%1;return true}
};
const bandera={
  alcance:260,
  pose(pieza,s,j,M){return M.identity()},
  tick(s,e,cab,tipo){
    if(tipo&&tipo.sitios[0]===s)for(const c of tipo.capas.flat())if(c.pieza==='tela'&&c.q.count)ondea(c.q.geometry,e.t);
    return false;                                              // el movimiento va en la geometría, compartida
  }
};
export function ondea(g,t){
  const p=g.attributes.position,u=g.attributes.uv;if(!u)return;
  const b=g.userData.reposo||=p.array.slice();
  let x0=g.userData.caja;if(!x0){g.computeBoundingBox();x0=g.userData.caja=g.boundingBox.clone()}
  const w=Math.max(x0.max.x-x0.min.x,x0.max.z-x0.min.z),enX=x0.max.x-x0.min.x>x0.max.z-x0.min.z,k=enX?2:0;
  const racha=.8+.2*Math.sin(t*.37)+.15*Math.sin(t*.91+2);
  for(let i=0;i<p.count;i++){
    const a=u.getX(i),v=u.getY(i),o=i*3;
    const onda=(Math.sin(a*7.2-t*6.1*racha+v*1.3)*.085+Math.sin(a*13.1-t*9.7+v*2.6)*.026)*a*w;
    p.array[o]=b[o];p.array[o+1]=b[o+1]-a*a*w*.10*(1.25-racha*.6)+Math.sin(a*6-t*5)*.012*a*w;p.array[o+2]=b[o+2];
    p.array[o+k]+=onda;
  }
  p.needsUpdate=true;g.computeVertexNormals();
}
// Paloma: cuerpo, cabeza y alas. Picotea, da unos pasos y, si alguien se acerca, levanta el vuelo y vuelve.
const paloma={
  alcance:55,
  pose(pieza,s,j,M,cab){
    const q=s.est,p=cab?.piezas?.[pieza],vuela=q.vuela||0;
    if(/ala/.test(pieza)){const l=/izq/.test(pieza)?1:-1;mueve(M,{pivote:p?.pivote,eje:[0,0,1],mueve:'giro',recorrido:1},vuela>0?l*Math.sin((q.t||0)*38)*.95:l*-.02)}
    else if(/cabeza/.test(pieza))mueve(M,{pivote:p?.pivote,eje:[1,0,0],mueve:'giro',recorrido:1},q.pica||0);
    else M.identity();
    return M.premultiply(_a.makeRotationY(q.r||0)).premultiply(_b.makeTranslation(q.x||0,q.y||0,q.z||0));
  },
  tick(s,e){
    const q=s.est;q.t=(q.t||0)+e.dt;
    if(q.r===undefined){q.r=s.azar*TAU;q.x=q.z=q.y=0;q.sig=s.azar*3}
    const aqui={...s,x:s.x+q.x,z:s.z+q.z,giro:0};
    if(!q.vuela&&cerca(aqui,e.gente,{ancho:1.3,fondo:1.3})){q.vuela=1;q.t=0;q.r=Math.random()*TAU}
    if(q.vuela){
      const T1=6.5,u=q.t/T1;if(u>=1){q.vuela=0;q.y=0;q.sig=1;return true}
      const R=5*Math.sin(u*Math.PI);q.r+=e.dt*1.1;q.x+=Math.sin(q.r)*e.dt*4;q.z+=Math.cos(q.r)*e.dt*4;
      const k=u>.6?(u-.6)/.4:0;q.x*=1-k*e.dt*4;q.z*=1-k*e.dt*4;q.y=Math.max(0,R*.7);return true;
    }
    q.sig-=e.dt;if(q.sig<0){q.sig=.8+Math.random()*3;q.modo=Math.random();if(q.modo<.35)q.r+=(Math.random()-.5)*2}
    q.pica=q.modo>.6?Math.max(0,Math.sin(q.t*9))*.9:0;
    if(q.modo<.35){const v=.22*(Math.sin(q.t*14)>-.2?1:.1);q.x+=Math.sin(q.r)*v*e.dt;q.z+=Math.cos(q.r)*v*e.dt;const d=Math.hypot(q.x,q.z);if(d>2.5)q.r=Math.atan2(-q.x,-q.z)}
    return true;
  }
};

const cinta={
  estatica:()=>true,tick:()=>false,
  pose(pieza,s,j,M,cab){
    const d=s.datos.tramo??cab.anima.tramo;
    return d>.12?M.makeScale(1,1,(d-.088)/(cab.anima.tramo-.088)):false;
  }
};
const topera={
  estatica:()=>true,tick:()=>false,
  pose(pieza,s,j,M,cab){
    const v=s.datos.ancho||cab.anima.ancho;
    return M.makeScale((v>10?v/1000:v)/cab.anima.ancho,1,1);
  }
};
export const ANIMACIONES={escalera,pasillo,ascensor,puerta,torno,rayosx,reloj,gira,bandera,paloma,cinta,topera};

// ---------------------------------------------------------------------------
// En malla_est.py, cada malla animada se expresa en los ejes locales de
// su móvil antes de empaquetar el fichero. F transforma esos ejes a la estación.
// ---------------------------------------------------------------------------
export class Movil{
  constructor(casa,datos,{piezas=[],grupo=null}={}){
    this.casa=casa;this.def=ANIMACIONES[datos.tipo];this.datos=datos;this.cab={anima:datos,piezas:datos.piezas||{}};
    this.s={x:datos.x||0,y:datos.y||0,z:datos.z||0,giro:datos.giro||0,datos,est:{},azar:Math.abs(Math.sin((datos.x||0)*12.9+(datos.z||0)*78.2)*43758.5)%1,d:0,lod:0};
    this.F=new T.Matrix4().makeRotationY(this.s.giro).setPosition(this.s.x,this.s.y,this.s.z);
    this.mallas=[];
    for(const p of piezas)for(const q of p.mallas){
      const pieza=p.malla.pieza||'cabina',n=this.def?.copias?.(pieza,this.s,this.cab)||1;
      if(n>1&&this.def){                                       // la pieza se repite: en su origen, no en su sitio
        const i=new T.InstancedMesh(q.geometry,q.material,n);i.castShadow=q.castShadow;i.receiveShadow=true;i.frustumCulled=false;i.matrixAutoUpdate=false;i.matrix.copy(this.F);
        p.grupo.add(i);this.mallas.push({q:i,pieza,n});
      }else{
        const M0=q.matrix.clone();
        q.matrixAutoUpdate=false;
        q.matrix.premultiply(this.F);q.matrixWorldNeedsUpdate=true;
        p.grupo.add(q);this.mallas.push({q,pieza,n:1,M0});
      }
    }
    if(!piezas.length&&grupo)this.deCatalogo(grupo);
    this.escribe();
  }
  // Escaleras sin peldaños modelados: se toman del catálogo o, si no lo hay, uno propio.
  async deCatalogo(grupo){
    if(!/escalera|pasillo/.test(this.datos.tipo)||!this.def)return;
    const {modelo}=await import('./index.js'),{geometria}=await import('../estaciones3d/lector.js');
    const m=await modelo(this.datos.id||'escalera-mecanica'),i=m?.cab.mallas.findIndex(k=>k.pieza==='peldano'&&!(k.lod>0))??-1;
    if(this.muerto)return;
    const taller=this.casa.taller,x=i>=0?m.cab.mallas[i]:null;
    const geo=x?geometria(m.f,x):peldano((this.datos.ancho||1)*1),z=this.casa.luz?.zonaDe?.(this.s.x,this.s.y+1,this.s.z);
    if(x&&m.cab.anima?.origenPel)geo.translate(0,0,-m.cab.anima.origenPel+.2);
    for(const [n,f] of Object.entries(m?.cab.materiales||{}))taller.catalogo[n]||=f;
    const mat=taller.material({material:x?.material||'aluminio',tinte:x?.tinte||[.62,.62,.62],luz:null,zona:z,tinta:!!x?.col,textura:x?.textura,base:new URL('../objetos/texturas/',import.meta.url)});
    const N=this.def.copias('peldano',this.s,this.cab),q=new T.InstancedMesh(geo,mat,N);
    q.matrixAutoUpdate=false;q.matrix.copy(this.F);q.frustumCulled=false;q.receiveShadow=true;grupo.add(q);
    this.mallas.push({q,pieza:'peldano',n:N});this.escribe();this.casa.look?.invalidate?.();
  }
  escribe(){
    if(!this.def)return;
    for(const m of this.mallas){
      if(m.n>1){
        let k=0;for(let j=0;j<m.n;j++)if(this.def.pose(m.pieza,this.s,j,_m2,this.cab)!==false)m.q.setMatrixAt(k++,_m2);
        m.q.count=k;m.q.instanceMatrix.needsUpdate=true;
      }else if(this.def.pose(m.pieza,this.s,0,_m2,this.cab)!==false){
        m.q.matrix.copy(this.F).multiply(_m2).multiply(m.M0);m.q.matrixWorldNeedsUpdate=true;
      }
    }
  }
  tick(e){
    if(!this.def||!this.mallas.length)return false;
    const d=this.s.d=Math.hypot(this.s.x-e.ojo.x,this.s.y-e.ojo.y,this.s.z-e.ojo.z);
    if(d>(this.def.alcance||60)*1.4)return false;
    if(!this.def.tick(this.s,e,this.cab,null))return false;
    this.escribe();return true;
  }
  dispose(){this.muerto=true;for(const m of this.mallas)if(m.q.isInstancedMesh)m.q.dispose()}
}
const _m2=new T.Matrix4();
// Peldaño de aluminio con huella acanalada, contrahuella curva y franja amarilla.
export function peldano(w=1){
  const P=[],N=[],U=[],C=[],I=[],am=[1.35,.95,.08],gr=[1,1,1];
  const cara=(a,b,c,d,n,t=gr)=>{const k=P.length/3;for(const v of [a,b,c,d]){P.push(...v);N.push(...n);U.push(v[0],v[2]+v[1]);C.push(...t,1)}I.push(k,k+1,k+2,k,k+2,k+3)};
  const F=.405,n=Math.round(w/.018),h=.011,x0=-w/2;
  for(let i=0;i<n;i++){
    const a=x0+i*w/n,b=a+w/n*.5,c=a+w/n,borde=i<2||i>n-3?am:gr;
    cara([a,0,.2],[b,0,.2],[b,0,.2-F],[a,0,.2-F],[0,1,0],borde);
    cara([b,-h,.2],[c,-h,.2],[c,-h,.2-F],[b,-h,.2-F],[0,1,0],[.35,.35,.35]);
    cara([b,0,.2],[b,-h,.2],[b,-h,.2-F],[b,0,.2-F],[1,0,0],[.6,.6,.6]);
    cara([c,-h,.2],[c,0,.2],[c,0,.2-F],[c,-h,.2-F],[-1,0,0],[.6,.6,.6]);
    // Contrahuella, con la curva que deja pasar al peldaño vecino.
    for(let k=0;k<5;k++){const y=-k*.05,z=v=>.2-.028*Math.pow(v/5,2);cara([a,y-.05,z(k+1)],[b,y-.05,z(k+1)],[b,y,z(k)],[a,y,z(k)],[0,-.2,.98],k?[.8,.8,.8]:am)}
    for(let k=0;k<5;k++){const y=-k*.05-(k?0:h),z=v=>.19-.028*Math.pow(v/5,2);cara([b,-k*.05-.05,z(k+1)],[c,-k*.05-.05,z(k+1)],[c,y,z(k)],[b,y,z(k)],[0,-.2,.98],[.3,.3,.3])}
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('normal',new T.Float32BufferAttribute(N,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(U,2));g.setAttribute('color',new T.Float32BufferAttribute(C,4));g.setIndex(I);
  return g;
}
