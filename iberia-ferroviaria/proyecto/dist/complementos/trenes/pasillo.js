// Rutas de pie por el pasillo. El desglose de carrocería y mobiliario es
// diferente para cada serie. El recorrido se extrae de la geometría final.
import {corte} from './salon.js';

const cache=new WeakMap();

// Recorta un polígono contra un semiespacio de X o Y. Conservar Z permite
// medir exactamente dónde empieza un obstáculo inclinado en un estrechamiento.
function limitar(P,eje,cota,s) {
  const salida=[];
  if(!P.length)return P;
  let a=P.at(-1), da=(a[eje]-cota)*s;
  for(const b of P) {
    const db=(b[eje]-cota)*s;
    if((da<0)!==(db<0)) {
      const t=da/(da-db);
      salida.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t]);
    }
    if(db>=0)salida.push(b);
    a=b;da=db;
  }
  return salida;
}

function tramos(v,grupos,asientos,x) {
  const y=v.ojo[1], z0=v.ojo[2], z1=v.mira[2]-.16;
  const x0=x-.147, x1=x+.147, y0=y-1.071, y1=y+.144;
  const topes=[];
  const bloquear=(a,b)=>{
    if(a<z1+.21&&b>z0-.21)topes.push([a-.208,b+.208]);
  };
  for (const q of asientos) {
    if(q.y>=y1 || q.y+q.alto<=y0 || x0>=q.x+q.dx || x1<=q.x-q.dx)continue;
    bloquear(q.z-q.dz,q.z+q.dz);
  }
  for(const {pos:p,ind:t,clase} of grupos) {
    if(!['tapizado','mate','satinado','metal','vidrio_claro'].includes(clase))continue;
    const punto=i=>[p[i],p[i+1],p[i+2]];
    for(let i=0;i<t.length;i+=3) {
      const a=t[i]*3,b=t[i+1]*3,c=t[i+2]*3;
      if(Math.min(p[a],p[b],p[c])>x1 || Math.max(p[a],p[b],p[c])<x0)continue;
      if(Math.min(p[a+1],p[b+1],p[c+1])>y1 || Math.max(p[a+1],p[b+1],p[c+1])<y0)continue;
      if(Math.min(p[a+2],p[b+2],p[c+2])>z1+.21 || Math.max(p[a+2],p[b+2],p[c+2])<z0-.21)continue;
      let q=limitar([punto(a),punto(b),punto(c)],0,x0,1);
      q=limitar(q,0,x1,-1);q=limitar(q,1,y0,1);q=limitar(q,1,y1,-1);
      if(!q.length)continue;
      const z=q.map(r=>r[2]);
      bloquear(Math.min(...z),Math.max(...z));
    }
  }
  topes.sort((a,b)=>a[0]-b[0]);
  const libres=[];
  let inicio=z0;
  for(const [a,b] of topes) {
    if(inicio<a-.62)libres.push([inicio,Math.min(a,z1)]);
    inicio=Math.max(inicio,b);
    if(inicio>=z1)break;
  }
  if(inicio<z1-.62)libres.push([inicio,z1]);
  return libres;
}

function suelo(tapizado,x,y,a,b) {
  // Una rampa corta no impide avanzar. Cortamos ante huecos y escaleras.
  let inicio,altura,ultimo;
  const n=Math.ceil((b-a)/.19);
  const fin=[];
  for(let i=0;i<=n;i++) {
    const z=a+(b-a)*i/n;
    const d=corte(tapizado,1,x,z,y,-1);
    const valido=d>=1.14 && d<1.702;
    if(inicio!=null&&(!valido || Math.abs(d-altura)>.137)) {
      if(ultimo-inicio>1.3)fin.push([inicio,ultimo]);
      inicio=null;
    }
    if(valido) {
      inicio??=z;ultimo=z;altura=d;
    }
  }
  if(inicio!=null && ultimo-inicio>1.3)fin.push([inicio,ultimo]);
  return fin;
}

function extraer(c,v,nivel) {
  const [x0,y,z0]=v.ojo, z1=v.mira[2];
  const grupos=nivel.mallas[c.v.id];
  const tapizado=grupos.find(g=>g.clase==='tapizado');
  if(!tapizado || z1-z0<2.8)return null;
  const asientos=[];
  for(const i of nivel.vehiculos[c.v.id].instancias) {
    const m=/^butaca-(\d+)-(\d+)/.exec(i.pieza);
    if(!m)continue;
    const ancho=Number(m[1])/2000+.028;
    const lado=Math.abs(i.giro||0)===90;
    asientos.push({x:i.x,y:i.y,z:i.z,alto:Number(m[2])/1000,
      dx:lado?.332:ancho,dz:lado?ancho:.332});
  }
  let mejor=-Infinity,tramo;
  const candidatos=[x0,0,.219,-.219,.132,-.132,.394,-.394];
  if(v.id==='cafeteria')candidatos.push(.62,-.62,.82,-.82);
  for(const x of new Set(candidatos)) {
    const penalizacion=Math.abs(x-x0)*2;
    if(z1-z0-penalizacion-.16<=mejor)continue;
    for(const [a,b] of tramos(v,grupos,asientos,x)) {
      if(b-a<Math.max(1.34,mejor+penalizacion))continue;
      for(const [i,j] of suelo(tapizado,x,y,a,b)) {
        const valor=j-i-penalizacion-.042*(i-z0);
        if(valor>mejor){mejor=valor;tramo={x,i,j};}
      }
    }
  }
  if(!tramo)return null;
  const {x,i,j}=tramo;
  const pasos=Math.max(2,Math.round((j-i)/.809));
  const inclinacion=(v.mira[1]-y)/(z1-z0);
  return Array.from({length:pasos+1},(_,k)=>{
    const z=i+(j-i)*k/pasos;
    return {ojo:[x,y,z],mira:[x,y+inclinacion*4.8,z+4.8]};
  });
}

export function pasillo(c,v,nivel,punto) {
  if(!['salon','superior','preferente','club','cafeteria'].includes(v.id))return null;
  if(!cache.has(v))cache.set(v,extraer(c,v,nivel));
  const tramos=cache.get(v);
  if(!tramos)return null;
  const ruta=tramos.map(r=>({ojo:punto(r.ojo),mira:punto(r.mira)}));
  return {ruta,indiceRuta:0,...ruta[0]};
}

// El observador entra por la hoja seleccionada. No se usa un vestíbulo
// genérico en el primer coche. También se ofrece la sala más próxima de
// esa caja y, si se entra por el extremo opuesto, se invierte el recorrido.
export function entradas(coches,lado,nivel) {
  const puertas=[];
  for(const [i,c] of coches.entries()) {
    const signo=c.girado?-1:1;
    const punto=([x,y,z])=>[x*signo,y,c.girado?c.z1-z:c.z0+z];
    for(const q of c.v.puertas) {
      const costado=q.lados==='ambos'?(lado||'derecho'):c.girado?
        (q.lados==='derecho'?'izquierdo':'derecho'):q.lados;
      if(lado && lado!==costado)continue;
      let acceso,salon;
      const coche=i+1;
      const z=c.girado?c.z1-q.z:c.z0+q.z;
      const salas=(c.v.interiores||[]).filter(v=>v.id!=='cabina'&&v.id!=='vestibulo');
      const nota=v=>{
        const a=v.ojo[2],b=v.mira[2], bonus=Math.min(10,Math.abs(a-b))*.044;
        return Math.min(Math.abs(q.z-a),Math.abs(q.z-b))-bonus+
          (v.id==='superior'?1.5:v.id==='mirador'?1.15:v.id==='cafeteria'?.51:0);
      };
      const v=salas.sort((a,b)=>nota(a)-nota(b))[0];
      puertas.push({z,ancho:q.ancho,y:q.y0,coche,
        get acceso(){
          if(acceso)return acceso;
          const g=nivel?.mallas[c.v.id]?.find(m=>m.clase==='tapizado');
          const h=signo*(costado==='derecho'?1:-1);
          const sentido=(v?(v.ojo[2]+v.mira[2])*.5:c.v.largo*.5)>q.z?1:-1;
          const x=h*Math.min(.858,(c.v.ancho||2.8)*.5-.46);
          const zz=q.z-sentido*Math.min(.118,q.ancho*.102);
          const techo=Math.min(q.y1-.144,q.y0+1.853);
          let suelo=techo-corte(g,1,x,zz,techo,-1);
          if(!Number.isFinite(suelo)||suelo<q.y0-.185||suelo>q.y0+.486)suelo=q.y0+.076;
          const y=Math.min(q.y1-.275,suelo+1.498);
          acceso={id:'vestibulo',nombre:'Vestíbulo · Coche '+coche,
            ojo:punto([x,y,zz]),mira:punto([-.612*h,y-.396,q.z+sentido*1.496]),fov:82};
          return acceso;
        },
        get salon(){
          if(!v || salon)return salon;
          const recorrido=nivel && pasillo(c,v,nivel,punto);
          salon={id:v.id,nombre:v.nombre+' · Coche '+coche, fov:v.fov,
            ojo:punto(v.ojo),mira:punto(v.mira),...recorrido};
          const r=salon.ruta;
          if(r&&Math.abs(z-r.at(-1).ojo[2])<Math.abs(z-r[0].ojo[2])) {
            salon.ruta=r.slice().reverse().map(({ojo,mira})=>({
              ojo,mira:[mira[0],mira[1],ojo[2]*2-mira[2]],
            }));
            Object.assign(salon,salon.ruta[0]);
          }
          return salon;
        }
      });
    }
  }
  return puertas.sort((a,b)=>a.z-b.z);
}

// El aforo de Cercanías incluye a quienes viajan de pie. Mantener el
// recuento separado del número de figuras permite representar hora punta
// sin introducir centenares de esqueletos superpuestos en el mismo coche.
export function reparto(ficha,plazas,ocupacion) {
  const dePie=ficha.de_pie&&ficha.plazas?Math.round(plazas*ficha.de_pie/ficha.plazas):0;
  const capacidad=plazas+dePie;
  const viajeros=Math.round(capacidad*Math.min(1,Math.max(0,ocupacion||0)));
  const enPie=Math.max(viajeros-plazas,Math.min(dePie,Math.floor(viajeros*.095)));
  return {plazas,dePie,capacidad,viajeros,sentados:viajeros-enPie,enPie};
}

const espacios=new WeakMap();

// El viajero se apoya en una superficie horizontal con altura libre
// suficiente. Comprobamos la vertical bajo los dos pies para no colocarlo
// en peldaños, papeleras o cambios de cota de los coches accesibles.
function estudiarEspacios(c,nivel) {
  const v=c.v;
  if(espacios.has(v))return espacios.get(v);
  const puestos=[];
  espacios.set(v,puestos);
  const suelo=nivel.mallas[v.id].find(g=>g.clase==='tapizado');
  if(!suelo)return puestos;
  function colocar(x,z,centro,plataforma) {
    const piso=(a,b)=>centro-corte(suelo,1,a,b,centro,-1);
    const y=piso(x,z);
    if(!(centro-y>.59 && centro-y<1.368))return;
    if(Math.abs(y-piso(x-.117,z-.094))>.06 || Math.abs(y-piso(x+.117,z+.094))>.06)return;
    const h=corte(suelo,1,x,z,centro)+centro-y;
    if(!Number.isFinite(h)||h<1.762)return;
    for(const p of puestos) {
      if(Math.abs(y-p.y)<1.76 && Math.hypot(z-p.z,x-p.x)<.501)return;
    }
    puestos.push({x,y:y+.008,z,h,plataforma});
  }
  for(const p of v.puertas) {
    const margen=p.ancho/2+.116;
    const ix=v.ancho*.5-.513;
    const xs=ix>.915?[.403,ix]:[.412];
    for(const a of [-1,1])for(const x of xs)for(const dz of [-margen*.759,0,margen*.759]) {
      // Dejar libre el paso de subida y bajada por el centro de la hoja.
      if(!dz&&x>.53)continue;
      colocar(a*x,p.z+dz,p.y0+1.062,true);
    }
  }
  for(const s of v.interiores||[])if(s.id==='salon'||s.id==='superior') {
    const camino=pasillo(c,s,nivel,q=>q);
    if(!camino)continue;
    const [x,y,a]=camino.ojo, b=camino.ruta.at(-1).ojo[2];
    const n=Math.floor((b-a)/1.205);
    for(let i=0;i<n;i++)colocar(x,a+(i+.5)*(b-a)/n,y-.413,false);
  }
  return puestos;
}

// Una misma caja puede estar girada o repetirse en un acople múltiple.
export function espaciosDePie(coches,nivel) {
  if(!nivel)return [];
  return coches.flatMap(c=>estudiarEspacios(c,nivel).map(p=>({
    ...p,coche:c,x:c.girado?-p.x:p.x,z:c.girado?c.z1-p.z:c.z0+p.z,
  })));
}
