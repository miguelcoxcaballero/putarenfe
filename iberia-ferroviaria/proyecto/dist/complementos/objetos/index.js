// Objetos de las estaciones: mobiliario, control de accesos, comunicaciones verticales,
// teleindicadores… Un modelo por fichero (modelos/<id>.bin), instancias por tipo, tres
// niveles de detalle por distancia, variantes por fecha y animaciones por tipo.
//
//   const o=crearObjetos({taller,luz,look,layout,date,minute});
//   await o.colocar(grupo,[{id:'banco-adif',variante:0,sitios:[{x,y,z,giro}]}]);
//   o.tick(dt,{camera,trenes,personas,rows,minute,date});  o.actualizar({minute,date,rows});  o.dispose();
//
// También sueltos: colocar(grupo,objetos) y tick(dt,ctx) usan un conjunto común.
import {stockFixture,stockRevision} from '../../estaciones/mobiliario.js';
import * as T from '../../estaciones/vendor/three.js';
import {trae,geometria} from '../estaciones3d/lector.js';
import {TallerMateriales,raiz} from '../estaciones3d/materiales.js';
import {ANIMACIONES,Movil} from './animaciones.js';
export {alzado} from './animaciones.js';
import {Pantallas} from './pantallas.js';
import {Paleta} from './paleta.js';
import {familia,tipoDe,claveDe,guardados} from './epoca.js';

const modelos=new URL('objetos/modelos/',raiz),texturas=new URL('objetos/texturas/',raiz);
const M4=()=>new T.Matrix4(),_m=M4(),_v=new T.Vector3(),_e=new T.Vector3(1,1,1),_q=new T.Quaternion(),_y=new T.Vector3(0,1,0);
let indice=null,catalogo=null;
const lista=()=>indice||=fetch(new URL('indice.json',modelos)).then(r=>r.ok?r.json():null).catch(()=>null);
const ficheros=new Map();
export function modelo(id,signal){
  if(!ficheros.has(id))ficheros.set(id,lista().then(i=>{
    if(i?.objetos&&!i.objetos.includes?.(id)&&!i.objetos[id])return null;
    return trae(new URL(id+'.bin',modelos).href,'TFE1',signal);
  }).catch(()=>null).then(f=>{
    if(!f){ficheros.delete(id);return null}
    return {f,cab:f.cab,geos:new Map()};
  }));
  return ficheros.get(id);
}
const dia=d=>String(d||'').slice(0,10);
// Librea o versión que toca: por fecha si la ficha la da; si no, la colocada.
export function varianteDe(cab,pedida,fecha){
  const v=cab.variantes||[];if(!v.length)return [null];
  const f=dia(fecha)||'2026-06-01',porFecha=v.filter(q=>q.desde||q.hasta);
  let q=null;
  if(typeof pedida==='string')q=v.find(k=>k.id===pedida);
  if(!q&&porFecha.length){
    const vale=v.map((k,i)=>[k,i]).filter(([k])=>(!k.desde||f>=k.desde)&&(!k.hasta||f<k.hasta));
    const n=typeof pedida==='number'?pedida:0,exacta=vale.find(([,i])=>i===n);
    // Varias que valgan hoy (dos colores de la misma época): se respeta el número pedido.
    q=(exacta||vale[n%Math.max(1,vale.length)]||[v[n%v.length]])[0];
  }
  q||=v[(typeof pedida==='number'?pedida:0)%v.length];
  return [q.id,v.indexOf(q)];
}

export function crearObjetos(o={}){return new Conjunto(o)}
export function crearPaleta(look){return new Paleta(look)}

class Conjunto{
  constructor({taller=null,luz=null,look=null,layout=null,date=null,minute=720,calidad=null,seguridad=false,cambios=null}){
    this.cambios=cambios||guardados(layout);this.cuelgan=new Map();
    Object.assign(this,{look,layout,date,minute,luz,seguridad});
    this.calidad=calidad??(look?.software?0:look?.detailed===false?1:2);
    this.taller=taller;this.tipos=new Map();this.moviles=[];this.rows=[];this.cerrado=false;
    this.encargos=new WeakMap();
    this.pantallas=new Pantallas({look,layout,calidad:this.calidad});
    this.ojo=new T.Vector3(1e9,0,0);this.tiempo=0;this.gente=[];
    if(!this.calidad){
      this.marco=new T.Frustum();this.actual=new T.Matrix4();this.ultimo=new T.Matrix4();
    }
  }
  async taller_(){
    if(this.taller)return this.taller;
    const {materialesComunes,Luz}=await import('../estaciones3d/index.js');
    this.catalogoPropio=true;
    const luz=new Luz({nivel:this.calidad});luz.ajena=true;luz.dia({});
    return this.taller=new TallerMateriales({catalogo:{...await materialesComunes()},look:this.look,luz,nivel:this.calidad});
  }
  async colocar(grupo,objetos){
    // El puntero puede moverse o la orden deshacerse mientras se carga el .bin.
    // Cada grupo conserva su último destino incluso en el primer gesto táctil.
    let encargo=this.encargos.get(grupo);
    if(!encargo)this.encargos.set(grupo,encargo={});
    const taller=await this.taller_(),obstaculos=[];
    await Promise.all(this.epoca(grupo,normaliza(objetos)).map(async d=>{
      // Compatibilidad con los primeros paquetes del juego. Las obras
      // pueden retirar cada cinta de serie sin dejar duplicados en el modelo.
      if(d.id==='arco-detector'||d.id==='escaner-equipajes'&&this.layout&&!this.seguridad)return;
      const mod=await modelo(d.id);
      if(!mod||this.cerrado||this.encargos.get(grupo)!==encargo)return;
      if(encargo.destino)for(const s of d.sitios)Object.assign(s,encargo.destino);
      for(const [n,f] of Object.entries(mod.cab.materiales||{}))taller.catalogo[n]||=f;
      const clave=grupo.uuid+'|'+d.id+'|'+(d.variante??0);
      let t=this.tipos.get(clave);
      if(!t)this.tipos.set(clave,t=new Tipo(this,grupo,d.id,mod,d.variante??0));
      for(const s of d.sitios)t.pon(s,d.datos||s.datos);
      t.monta();
      const c=t.caja,r=Math.max(c.max.x-c.min.x,c.max.z-c.min.z)*.5,alto=c.max.y;
      if(c.min.y<.4&&alto>.35&&r<3)for(const s of d.sitios){
        // Use the physical footprint rather than the circumscribed circle.
        // Otherwise a long bench blocks the whole platform, and the space
        // between a pair of swing gates ceases to be walkable.
        const a=s.giro||0,cs=Math.cos(a),sn=Math.sin(a);
        const pieza=(dx,dz,w,fondo)=>obstaculos.push({
          x:s.x+cs*dx+sn*dz,z:s.z-sn*dx+cs*dz,w,d:fondo,angle:a*180/Math.PI,
          r:Math.max(w,fondo)*.5,height:alto,stock:stockFixture(this.layout,d.id,s)
        });
        if(d.id==='torno-paso'){
          const x=.397;
          for(const k of [-1,1])pieza(x*k,0,.121,c.max.z-c.min.z);
        }else if(d.id==='poste-cinta')pieza(0,0,.083,.083);
        else pieza((c.min.x+c.max.x)*.5,(c.min.z+c.max.z)*.5,c.max.x-c.min.x,c.max.z-c.min.z);
      }
    }));
    this.tubos(grupo);
    this.ojo.set(1e9,0,0);this.look?.invalidate?.();
    return {obstaculos};
  }
  // Retira todo lo puesto en un grupo, sin soltar las piezas que comparte con el resto.
  olvida(grupo){
    this.encargos.delete(grupo);
    for(const [k,t] of this.tipos)if(t.grupo===grupo){t.quita();this.tipos.delete(k);this.pantallas.suelta(t.sitios)}
    const c=this.cuelgan.get(grupo);if(c){c.postes?.removeFromParent();c.postes?.dispose?.();this.cuelgan.delete(grupo)}
  }
  // Cada pantalla de serie sale como panel LED o como tele según la estación y lo que haya
  // elegido el jugador, y a la altura de la gente: si el techo está alto, cuelga de dos tubos.
  epoca(grupo,lista){
    if(!this.layout?.levels)return lista;
    const r=[],mias=[];
    for(const d of lista){
      if(!familia(d.id,d.sitios[0]?.datos?.uso)||d.sitios[0]?.datos?.fijo){r.push(d);continue}
      for(const s of d.sitios)mias.push({d,s});
    }
    if(!mias.length)return r;
    const c=this.cuelgan.get(grupo)||{mias:[]};c.mias=c.mias.concat(mias);this.cuelgan.set(grupo,c);
    return r.concat(this.reparteEpoca(grupo,mias));
  }
  reparteEpoca(grupo,mias){
    const r=new Map(),tubos=[],led=[],niveles=[...this.layout.levels].sort((a,b)=>b.y-a.y);
    for(const q of mias){
      const {d,s}=q,fam=familia(d.id,s.datos?.uso),l=niveles.find(k=>k.y<=s.y-1.2)||niveles.at(-1);
      const sobre=fam==='anden'&&(l.platforms||[]).some(p=>Math.abs(s.x-p.x)<p.w/2+1.4&&Math.abs(s.z-p.z)<(p.d||1e4)/2+6);
      q.clave=claveDe(s);q.nivel=l.id;q.fam=fam==='anden'&&!sobre?null:fam;
      q.tipo=q.fam?tipoDe(this.layout,q.fam,s,this.cambios):'tele';
      let id=d.id,n={...s,datos:{...s.datos}};
      if(fam==='anden'){
        const esLed=q.tipo==='led',techo=s.y,poste=esLed&&this.layout.id==='54413',alto=l.y+(poste?3.2:esLed?3.62:3.95);
        if(esLed){
          id='panel-led';
          // Donde había dos teles espalda con espalda basta un panel, que ya tiene dos caras.
          if(led.some(k=>k.v===n.datos.via&&Math.hypot(k.x-s.x,k.z-s.z)<1.5)){q.sobra=true;continue}
          led.push({x:s.x,z:s.z,v:n.datos.via});
          // El número va siempre del lado de su vía.
          const t=(l.tracks||[]).find(k=>String(k.n)===String(n.datos.via));
          if(t&&(t.x-s.x)*Math.cos(s.giro||0)<0)n.giro=(s.giro||0)+Math.PI;
        }
        if(techo-alto>.3){n.y=alto;for(const k of esLed?[-.72,.72]:[-.31,.31])tubos.push([s.x+k*Math.cos(s.giro||0),alto,s.z-k*Math.sin(s.giro||0),techo-alto]);
          // En los postes de Málaga el brazo se queda corto para un panel: lleva un travesaño.
          if(poste)tubos.push([s.x,techo,s.z,0,s.giro||0,2])}
      }else if(q.tipo==='led')n.datos.led=true;
      q.x=n.x;q.y=n.y;q.z=n.z;q.giro=n.giro||0;
      const k=id+'|'+(d.variante??0);
      (r.get(k)||r.set(k,{id,variante:d.variante,sitios:[]}).get(k)).sitios.push(n);
    }
    if(tubos.length)(this.cuelgan.get(grupo).faltan||=[]).push(...tubos);
    return [...r.values()];
  }
  tubos(grupo){
    const c=this.cuelgan.get(grupo);let lista=c?.faltan;if(!lista?.length||this.cerrado)return;
    c.faltan=null;
    lista=(c.lista||[]).concat(lista);c.lista=lista;c.postes?.removeFromParent();c.postes?.dispose?.();
    c.tubo||=new T.CylinderGeometry(.021,.021,1,12,1,true);
    const mat=this.taller.material({material:'acero-pintado',tinte:[.05,.055,.06],luz:null,zona:null}),q=c.postes=new T.InstancedMesh(c.tubo,mat,lista.length);
    lista.forEach(([x,y,z,h,giro,largo],i)=>q.setMatrixAt(i,largo?_m.compose(_v.set(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(0,giro,Math.PI/2)),new T.Vector3(2.2,largo,2.2)):_m.compose(_v.set(x,y+h/2-.01,z),_q.identity(),new T.Vector3(1,h+.02,1))));
    q.name='tubos de pantalla';q.castShadow=this.calidad>0;q.receiveShadow=true;q.computeBoundingSphere();grupo.add(q);
  }
  // Para el modo construir: las pantallas de serie que se pueden cambiar y cómo están ahora.
  get serie(){return [...this.cuelgan.values()].flatMap(c=>c.mias).filter(q=>q.fam&&!q.sobra)}
  async cambia(cambios){
    this.cambios=cambios||null;
    const espera=[];
    for(const [grupo,c] of this.cuelgan){
      if(c.mias.every(q=>!q.fam||tipoDe(this.layout,q.fam,q.s,this.cambios)===q.tipo))continue;
      for(const [k,t] of this.tipos)if(t.grupo===grupo&&['panel-led','monitor-colgado','teleindicador'].includes(t.id)){t.quita();this.tipos.delete(k);this.pantallas.suelta(t.sitios)}
      c.postes?.removeFromParent();c.postes?.dispose?.();c.postes=null;c.lista=null;
      for(const q of c.mias)q.sobra=false;
      espera.push(this.pone(grupo,this.reparteEpoca(grupo,c.mias)));
    }
    await Promise.all(espera);this.ojo.set(1e9,0,0);this.look?.invalidate?.();
  }
  async pone(grupo,lista){
    await Promise.all(lista.map(async d=>{
      const mod=await modelo(d.id);if(!mod||this.cerrado)return;
      for(const [n,f] of Object.entries(mod.cab.materiales||{}))this.taller.catalogo[n]||=f;
      const clave=grupo.uuid+'|'+d.id+'|'+(d.variante??0);
      let t=this.tipos.get(clave);if(t){t.quita();this.pantallas.suelta(t.sitios)}
      this.tipos.set(clave,t=new Tipo(this,grupo,d.id,mod,d.variante??0));
      for(const s of d.sitios)t.pon(s,s.datos);
      t.monta();
    }));
    this.tubos(grupo);
  }
  // Lleva la única pieza de un grupo a otro sitio (la que se está colocando con el ratón).
  mueve(grupo,s){
    const encargo=this.encargos.get(grupo);
    if(encargo)encargo.destino={x:s.x,y:s.y,z:s.z,giro:s.giro||0};
    for(const t of this.tipos.values())if(t.grupo===grupo)for(const q of t.sitios){
      q.m.compose(_v.set(s.x,s.y,s.z),_q.setFromAxisAngle(_y,s.giro||0),_e);Object.assign(q,{x:s.x,y:s.y,z:s.z,giro:s.giro||0});t.clave='';
      for(const p of t.sueltas||[]){p.q.matrix.copy(q.m);p.q.matrixWorldNeedsUpdate=true}
    }
    this.ojo.set(1e9,0,0);
  }
  // Elementos animados que vienen modelados dentro de la estación.
  movil(datos,piezas){this.moviles.push(new Movil(this,datos,piezas))}
  tick(dt,ctx={}){
    if(this.cerrado)return false;
    this.tiempo+=dt;
    const {camera,rows,minute,date}=ctx;
    if(rows)this.rows=rows;if(minute!=null)this.minute=minute;
    if(date&&dia(date)!==dia(this.date))this.actualizar({date});
    const ojo=camera?_v.setFromMatrixPosition(camera.matrixWorld):null;
    this.gente=puntos(ctx.personas,this.gente);
    let vivo=false;
    if(ojo){
      const R=this.look?.revelado,relevo=this.espera&&R&&R.vuelta!==this.vuelta;
      if(relevo){this.vuelta=R.vuelta;this.espera=false}
      const lejos=relevo||ojo.distanceToSquared(this.ojo)>(this.calidad>1?.6:2.5);
      const gesto=!!this.look?.preview;
      if(this.marco)this.actual.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
      const revision=stockRevision(this.layout);
      if(this.revision!==revision||lejos||this.marco&&(!this.ultimo.equals(this.actual)||gesto!==this.gesto)){
        this.revision=revision;this.ojo.copy(ojo);
        if(this.marco){
          this.gesto=gesto;this.ultimo.copy(this.actual);
          this.marco.setFromProjectionMatrix(this.actual,camera.coordinateSystem);
        }
        for(const t of this.tipos.values())t.reparte(this.ojo,this.marco,gesto);
      }
    }
    const gente=camera?.userData?.paseante?[...this.gente,camera.position]:this.gente;
    const e={dt,t:this.tiempo,ojo:this.ojo,gente,minute:this.minute,rows:this.rows,trenes:ctx.trenes,calidad:this.calidad};
    for(const t of this.tipos.values())vivo=t.anima(e)||vivo;
    for(const m of this.moviles)vivo=m.tick(e)||vivo;
    vivo=this.pantallas.tick(dt,{rows:this.rows,minute:this.minute,date:this.date,ojo:this.ojo})||vivo;
    if(!ctx.trenes?.gestionaPuertas)vivo=puertasDeTren(ctx.trenes,dt,this.layout)||vivo;
    return vivo;
  }
  actualizar({minute=this.minute,date=this.date,rows=this.rows}={}){
    const cambia=dia(date)!==dia(this.date);
    Object.assign(this,{minute,date,rows:rows||[]});
    if(cambia)for(const t of this.tipos.values())t.monta(true);
    if(cambia)this.ojo.set(1e9,0,0);
    this.pantallas.pide();
  }
  dispose(){
    this.cerrado=true;
    for(const t of this.tipos.values())t.dispose();
    for(const m of this.moviles)m.dispose();
    this.pantallas.dispose();this.tipos.clear();
    if(this.catalogoPropio)this.taller?.dispose();
  }
}
function normaliza(o){
  const m=new Map();
  for(const d of o||[]){
    const k=d.id+'|'+(d.variante??0);
    const t=m.get(k)||m.set(k,{id:d.id,variante:d.variante,sitios:[]}).get(k);
    for(const s of d.sitios||[d])t.sitios.push({...s,datos:{...d.datos,...s.datos}});
  }
  return [...m.values()];
}
// Las personas llegan como lista de {x,z}, de objetos 3D o de la muchedumbre del visor.
function puntos(p,antes){
  if(!p)return antes;
  if(typeof p.posiciones==='function')return p.posiciones();
  const l=Array.isArray(p)?p:p.people||[];
  if(!l.length)return antes;
  const r=[];
  for(const q of l){
    if(q.position)r.push(q.position);
    else if(q.a&&q.dx!==undefined)r.push(paseante(q));
    else if(q.x!==undefined)r.push(q);
  }
  return r;
}
// Dónde está ahora un paseante del visor: la misma cuenta que hace people.js.
const paseante=p=>{
  const t=performance.now()/1000+p.phase,i=p.length/Math.max(.15,p.speed),c=i+1.13,a=t%(c*2),f=a%c,m=Math.min(1,f/i),u=a<c?m:1-m;
  return {x:p.a.x+p.dx*u,y:p.y,z:p.a.z+p.dz*u};
};

// Un modelo colocado n veces: una InstancedMesh por malla y nivel de detalle.
class Tipo{
  constructor(casa,grupo,id,mod,variante){
    Object.assign(this,{casa,grupo,id,mod,variante});
    this.sitios=[];this.capas=[[],[],[]];this.caja=new T.Box3();
    this.def=mod.cab.anima?ANIMACIONES[mod.cab.anima.tipo]:null;
    this.sueltas=[];
    const l=mod.cab.lod||[12,45],k=casa.calidad>1?1:casa.calidad?.76:.56;
    const c=mod.cab.caja;if(c)this.caja.set(new T.Vector3(c[0],c[1],c[2]),new T.Vector3(c[3],c[4],c[5]));
    else for(const m of mod.cab.mallas)if(m.caja&&!(m.lod>0))this.caja.union(new T.Box3(new T.Vector3(...m.caja.slice(0,3)),new T.Vector3(...m.caja.slice(3))));
    this.radio=Math.max(.3,this.caja.getBoundingSphere(new T.Sphere()).radius);
    this.tramos=[l[0]*k,l[1]*k,Math.min(casa.calidad?360:135,Math.max(l[1]*1.6,this.radio*(casa.calidad>1?170:80)))];
    this.hay=[0,1,2].map(n=>mod.cab.mallas.some(m=>(m.lod||0)===n));
  }
  pon(s,datos){
    const m=M4().compose(_v.set(s.x,s.y,s.z),_q.setFromAxisAngle(_y,s.giro||0),_e);
    if(s.escala)m.scale(_v.setScalar(s.escala));
    const d={...datos,...s.datos};
    this.radio=Math.max(this.radio,Math.hypot(d.largo||0,d.alto||0)*.62);
    this.sitios.push({stock:stockFixture(this.casa.layout,this.id,s),m,x:s.x,y:s.y,z:s.z,giro:s.giro||0,datos:d,est:{},azar:azar(s.x,s.z)});
  }
  geo(i){
    const g=this.mod.geos,t=this.casa.taller,k=t.prepara?'p'+i:i;
    if(!g.has(k)){
      const q=geometria(this.mod.f,this.mod.cab.mallas[i]);
      g.set(k,t.prepara?t.prepara(q):q);
    }
    return g.get(k);
  }
  monta(otraVez=false){
    const {casa,mod}=this,{cab}=mod,[vid,vi]=varianteDe(cab,this.variante,casa.date),n=this.sitios.length;
    if(otraVez&&vid===this.vid&&this.capacidad>=n)return;
    this.vid=vid;this.capacidad=n;this.quita();
    cab.mallas.forEach((m,i)=>{
      if(m.variante!=null&&m.variante!==vid&&m.variante!==vi)return;
      const lod=Math.min(2,m.lod||0),r=casa.taller.receta(m.material),geo=this.geo(i);
      let mat,copias=1;
      if(m.pantalla||m.rotulo||r.clase==='pantalla'){this.pantalla(m,lod,geo);return}
      mat=casa.taller.material({material:m.material,tinte:m.tinte,luz:null,zona:this.zona(),doble:m.doble,tinta:!!m.col,textura:m.textura,base:texturas});
      if(m.pieza&&this.def?.copias)copias=Math.max(...this.sitios.map(s=>this.def.copias(m.pieza,s,cab)),1);
      const q=new T.InstancedMesh(geo,mat,n*copias);
      q.name=this.id+' · '+(m.pieza||m.material);q.count=0;q.frustumCulled=true;
      const claro=r.clase==='vidrio';
      q.castShadow=lod<2&&m.sombra!==false&&!claro&&r.clase!=='emisor'&&casa.calidad>0;q.receiveShadow=true;
      if(mat.userData.order)q.renderOrder=mat.userData.order;
      if(m.pieza&&this.def)q.instanceMatrix.setUsage(T.DynamicDrawUsage);
      this.capas[lod].push({m,q,pieza:m.pieza&&this.def?m.pieza:null,copias});
      this.grupo.add(q);
    });
  }
  // Pantallas y rótulos dibujados: cada sitio puede enseñar algo distinto, así que no van instanciados.
  pantalla(m,lod,geo){
    if(lod>1)return;
    this.sueltas||=[];
    this.sitios.forEach((s,i)=>{
      const mat=this.casa.pantallas.material(m,s);if(!mat)return;
      const q=new T.Mesh(geo,mat);q.matrixAutoUpdate=false;q.matrix.copy(s.m);q.matrixWorldNeedsUpdate=true;q.visible=false;
      q.name=this.id+' · pantalla';this.sueltas.push({q,i,lod,pieza:m.pieza});this.grupo.add(q);
    });
  }
  zona(){
    const s=this.sitios[0],l=this.casa.luz;
    return l&&s?l.zonaDe(s.x,s.y+1,s.z):null;
  }
  // ¿Se puede dibujar ya este nivel? Si no, lo pide y se queda el que se está viendo.
  listo(n){
    const R=this.casa.look?.revelado;if(!R||R.muerto)return true;
    const l=[...this.capas[n].map(c=>c.q),...(this.sueltas||[]).filter(k=>k.lod===n).map(k=>k.q)];
    if(R.listas(l))return true;
    R.urge(l);this.casa.espera=true;return false;
  }
  // Reparte los sitios entre los niveles de detalle según lo lejos que estén.
  reparte(ojo,marco,gesto){
    const L=[[],[],[]];
    const escala=marco&&gesto?.44:1;
    this.cerca=Infinity;
    const listos=[];
    this.sitios.forEach((s,i)=>{
      if(s.stock?.retired){s.lod=3;s.d=Infinity;return}
      if(marco){
        const radio=this.radio,altura=(s.datos?.alto||this.caja.max.y)*.5;
        const y=s.y+altura;
        for(const q of marco.planes){
          const n=q.normal;
          if(n.x*s.x+n.y*y+n.z*s.z+q.constant< -radio-.38){s.lod=3;s.d=Infinity;return}
        }
      }
      const d=Math.max(0,Math.hypot(s.x-ojo.x,s.y-ojo.y,s.z-ojo.z)-this.radio*.7);
      s.d=d;this.cerca=Math.min(this.cerca,d);
      const px=d/escala;
      let n=px<this.tramos[0]?0:px<this.tramos[1]?1:px<this.tramos[2]?2:3;
      while(n<3&&!this.hay[n]&&n>0)n--;
      if(n===0&&!this.hay[0])n=[1,2].find(k=>this.hay[k])??3;
      if(n<3&&!(listos[n]??=this.listo(n))){
        const k=[s.visto,2,1,0].find(k=>k>=0&&k<3&&k!==n&&this.hay[k]&&(listos[k]??=this.listo(k)));
        if(k!==undefined)n=k;
      }
      s.visto=n;s.lod=n;if(n<3)L[n].push(i);
    });
    const clave=L.map(l=>l.join()).join('|');
    if(clave!==this.clave){
      this.clave=clave;this.L=L;
      for(let n=0;n<3;n++)for(const c of this.capas[n])this.escribe(c,L[n]);
      for(const s of this.sueltas||[])s.q.visible=L[s.lod].includes(s.i)||(s.lod===0&&L[1].includes(s.i)&&!this.sueltas.some(k=>k.lod===1&&k.i===s.i));
    }
  }
  escribe(c,l){
    const {q,pieza,copias,m}=c;let k=0;
    for(const i of l){
      const s=this.sitios[i];
      if(!pieza){q.setMatrixAt(k++,s.m);continue}
      const n=this.def.copias?this.def.copias(pieza,s,this.mod.cab):1;
      for(let j=0;j<n;j++){
        if(this.def.pose(pieza,s,j,_m,this.mod.cab,m)===false)continue;
        q.setMatrixAt(k++,_m.premultiply(s.m));
      }
    }
    q.count=k;q.visible=k>0;q.instanceMatrix.needsUpdate=true;
    if(k){q.computeBoundingSphere()}
  }
  anima(e){
    if(!this.def||!this.L)return false;
    if(this.cerca>(this.def.alcance||60))return false;
    if(!this.grupo.visible||!this.grupo.parent?.visible)return false;
    let vivo=false;
    const alcance=this.def.alcance||60;
    for(const s of this.sitios)if(s.d<alcance&&s.lod<3)vivo=this.def.tick(s,e,this.mod.cab,this)||vivo;
    if(!vivo&&this.quieto)return false;
    this.quieto=!vivo;
    for(let n=0;n<3;n++)if(this.L[n].length)for(const c of this.capas[n])if(c.pieza&&!this.def.estatica?.(c.pieza))this.escribe(c,this.L[n]);
    for(const s of this.sueltas||[])if(s.pieza&&s.q.visible){this.def.pose(s.pieza,this.sitios[s.i],0,_m,this.mod.cab);s.q.matrix.copy(_m.premultiply(this.sitios[s.i].m));s.q.matrixWorldNeedsUpdate=true}
    return vivo;
  }
  quita(){
    for(const l of this.capas)for(const c of l){c.q.removeFromParent();c.q.dispose()}
    for(const s of this.sueltas||[])s.q.removeFromParent();
    this.capas=[[],[],[]];this.sueltas=null;this.clave='';this.L=null;
  }
  dispose(){this.quita();for(const g of this.mod.geos.values())g.dispose();this.mod.geos.clear()}
}
const azar=(x,z)=>{const v=Math.sin(x*12.9898+z*78.233)*43758.5453;return v-Math.floor(v)};

// Puertas de los trenes: se abren al parar junto al andén y se cierran al salir.
function puertasDeTren(trenes,dt,layout){
  const l=Array.isArray(trenes)?trenes:trenes?.items;if(!l)return false;
  let vivo=false;
  for(const i of l){
    const g=i.group||i,p=g.userData?.puertas;if(!p||!i.track)continue;
    const parado=Math.abs(i.z-g.position.z)<.03&&Math.abs(i.offset||0)<.01;
    const e=g.userData.apertura??=0,meta=parado?1:0;
    if(e===meta)continue;
    const n=meta>e?Math.min(1,e+dt/2.4):Math.max(0,e-dt/2.4);g.userData.apertura=n;
    let lado='ambos';
    const an=layout?.platforms?.find(a=>a.level===i.track.level&&a.tracks.includes(i.track.n));
    // Mirando hacia +z la izquierda es +x; el morro del tren mira a −z.
    if(an)lado=an.x>i.track.x?'derecho':'izquierdo';
    p(lado,n);vivo=true;
  }
  return vivo;
}

let comun=null;
export function colocar(grupo,objetos,opciones){comun||=crearObjetos(opciones);return comun.colocar(grupo,objetos)}
export function tick(dt,ctx){return comun?.tick(dt,ctx)||false}
