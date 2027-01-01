// Estaciones 3D horneadas: carga modelos/<código>/ y las encaja en el visor.
//
//   const e=await cargarEstacion3d({layout,look,date,minute,signal});   // null si no hay modelo
//   e.levels / e.niveles   grupos por nivel (base, cover, rails, services) y obstáculos
//   e.luz({daylight,gold,elevation,yaw,night});  e.tick(dt,{camera,trenes,personas});
//   e.actualizar({minute,date,rows});  e.muestrear(objeto);  e.reflejo('andenes');  e.dispose();
//
// En cuanto sus grupos entran en una escena, el conjunto se conecta solo: aparta las luces
// de relleno, pone la de las sondas para trenes y viajeros y toma el sol y el cielo de la
// cadena de imagen si está en marcha. Ver LEEME.md.
import {curvaActiva,trocea} from '../../estaciones/curva.js';
import {planoParodia} from '../../estaciones/parodia.js';
import {ladoMax,suelta} from '../memoria.js';
import {respira} from '../turno.js';
import {Marcas,banda,sello} from './marcas.js';
export {senalar} from './marcas.js';
import * as T from '../../estaciones/vendor/three.js';
import {trae,geometria,copias,reales,posiciones} from './lector.js';
import {TallerMateriales,raiz} from './materiales.js';
import {Luz,LuzSondas,Sondas} from './luz.js';
import {sondea} from './sondeo.js';
import {PARTES,nombres,capasDe,letreroDe} from './capas.js';
import {fusionar} from './lotes.js';

import {zancas} from './zancas.js';
const aqui=new URL('estaciones3d/modelos/',raiz);
const _v=new T.Vector3(),_c=new T.Box3();
const json=(u,signal,cache='default')=>fetch(u,{signal,cache}).then(r=>r.ok?r.json():null);
let catalogo=null,indice=null;
export const materialesComunes=()=>catalogo||=json(new URL('estaciones3d/materiales.json',raiz).href).then(c=>{
  if(!c)throw Error('Falta materiales.json');
  for(const k of Object.keys(c))if(k[0]==='_')delete c[k];
  return c;
}).catch(e=>{catalogo=null;throw e});
// Lista de modelos publicados: evita preguntar por estaciones que no lo tienen.
const versiones=new Map();
const disponibles=()=>indice||=json(new URL('indice.json',aqui).href,undefined,'no-cache')
  .catch(()=>null).finally(()=>{indice=null});

const codigoDe=l=>String(l?.modelo3d||l?.code||l?.codes?.[0]||l?.id||'');
export async function hayEstacion3d(layout){
  const i=await disponibles(),c=[codigoDe(layout),...(layout?.codes||[]).map(String),String(layout?.id||'')];
  const id=c.find(q=>i?.estaciones?.[q]);
  if(!id)return null;
  versiones.set(id,String(i.estaciones[id].sha256??'').slice(0,16));
  return id;
}

export async function cargarEstacion3d({layout=null,look=null,date=null,minute=720,signal,codigo=null,base=null,nivel=null,objetos=null}={}){
  const cual=codigo||(base?'x':await hayEstacion3d(layout));
  if(!cual)return null;
  const dir=base?new URL(base,location.href):new URL(cual+'/',aqui);
  const version=base?null:versiones.get(cual);
  const ruta=f=>{const u=new URL(f,dir);if(version)u.searchParams.set('v',version);return u.href};
  let e;
  try{
    // La luz horneada se pide a la vez que la geometría, no detrás de ella.
    const hoja=json(ruta('ficha.json'),signal).then(f=>{
      for(const a of deLuz(f))fetch(ruta(a),{signal}).then(r=>r.arrayBuffer()).catch(()=>{});
      return f;
    });
    const [ficha,geo,mat]=await Promise.all([hoja,trae(ruta('geo.bin'),'TFE1',signal),materialesComunes()]);
    if(signal?.aborted)return null;
    e=new Estacion3d({layout,look,date,minute,signal,dir,ruta,ficha:ficha||{},geo,catalogo:{...mat,...geo.cab.materiales,...ficha?.materiales},nivel,objetos});
    await e.monta(signal);
    if(signal?.aborted){e.dispose();return null}
    return e;
  }catch(error){
    e?.dispose();
    if(!signal?.aborted)console.warn('La estación 3D '+cual+' no se ha podido abrir; sigue la vista básica.',error?.stack||error);
    return null;
  }
}

const deLuz=f=>[...new Set(JSON.stringify(f?.luz||{}).match(/[\w./-]+\.(?:webp|bin|png|jpg)/g)||[])].filter(a=>!/reflej/.test(a)).slice(0,8);
// Deja en la caché del navegador lo que pesa de una estación antes de abrirla.
export async function precarga(codigo,signal,priority='low'){
  const cual=await hayEstacion3d({id:codigo});
  if(!cual||signal?.aborted)return;
  const dir=new URL(cual+'/',aqui),v=versiones.get(cual),ruta=f=>{const u=new URL(f,dir);if(v)u.searchParams.set('v',v);return u.href};
  const pide=f=>fetch(ruta(f),{signal,priority}).then(r=>r.arrayBuffer());
  materialesComunes().catch(()=>{});
  const [ficha]=await Promise.all([json(ruta('ficha.json'),signal),pide('geo.bin')]);
  await Promise.all(deLuz(ficha).map(pide));
}

class Estacion3d{
  constructor(o){
    const {ficha,...resto}=o;Object.assign(this,resto);this.hoja=ficha||{};
    const l=this.look;
    this.calidad=this.nivel??(l?.software?0:l?.detailed===false?1:2);
    this.niveles=new Map();this.levels=[];this.cerrada=false;this.enganche=null;
    this.vistas=planoParodia(this.hoja.vistas)||this.geo.cab.vistas||[];this.exactitud=this.hoja.exactitud||[];
    this.data={};
  }
  async laminas(signal){
    const f=this.hoja.luz||{},l=f.laminas||[],alto=this.calidad>0;
    this.mapas=await Promise.all(l.map(async(d,i)=>{
      const una=async a=>{
        if(!a)return null;
        const r=await fetch(this.ruta(a),{signal});if(!r.ok)return null;
        const op={imageOrientation:'flipY',premultiplyAlpha:'none',colorSpaceConversion:'none'};
        let im=await createImageBitmap(await r.blob(),op);
        const tope=alto?ladoMax():1024,k=tope/Math.max(im.width,im.height);
        if(k<1){const q=await createImageBitmap(im,{resizeWidth:Math.round(im.width*k),resizeHeight:Math.round(im.height*k),resizeQuality:'medium',premultiplyAlpha:'none',colorSpaceConversion:'none'});im.close();im=q}
        const t=new T.Texture(im);
        t.flipY=false;t.channel=1;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;
        t.anisotropy=4;t.needsUpdate=true;
        return suelta(t);
      };
      const [dia,art]=await Promise.all([una(d.dia),una(d.art)]);
      return {id:i,dia,art,escalaDia:d.escala_dia??d.escala??1,escalaArt:d.escala_art??d.escala??1};
    }));
  }
  async monta(signal){
    const {geo:f,layout}=this,cab=f.cab;
    const luz=this.iluminacion=new Luz({ficha:this.hoja,nivel:this.calidad});
    await Promise.all([this.laminas(signal),luz.abre(this.dir,signal,this.ruta)]);
    if(signal?.aborted)return;
    if(!luz.sondas&&this.geo.cab.mallas.length){             // aún sin hornear: se calcula una luz gruesa aquí
      const t=performance.now(),niv=layout?.levels?.map(l=>({id:l.id,y:l.y}))||[{id:cab.mallas[0].nivel,y:0}];
      const q=await sondea({geo:f,catalogo:this.catalogo,niveles:niv,signal,
        rayos:this.calidad>1?38:18,tope:this.calidad>1?2.6e6:1.55e6,
        pasoMinimo:this.calidad>1?4.7:7.7}).catch(e=>{console.warn('Sin luz aproximada:',e);return null});
      if(signal?.aborted)return;
      if(q)luz.pon(new Sondas(q));
      this.sondeo={ms:Math.round(performance.now()-t),focos:q?.focos,cubo:q?.cubo};
    }
    luz.dia({});
    const taller=this.taller=new TallerMateriales({catalogo:this.catalogo,look:this.look,luz,nivel:this.calidad});
    const niveles=layout?.levels?.map(l=>({id:l.id,y:l.y}))||[...new Set(cab.mallas.map(m=>m.nivel))].map(id=>({id,y:0}));
    const partes=capasDe(cab,this.hoja,niveles);
    // Los paquetes originales de Delicias y Chamartín guardan el cielo
    // raso con la base. En sección debe levantarse con sus luminarias.
    const subway=m=>m.nivel==='N1'&&m.parte==='base'&&(
      layout?.id==='04040'&&(m.material==='hormigon-oscuro'||m.nombre==='techo-inferior')||
      layout?.id==='17000'&&(m.material==='bandeja-gris'||m.material==='lampara-fria')&&
        m.caja?.[1]>-1.5&&m.caja[4]<=-1
    );
    if(cab.mallas.some(subway))partes.get('N1')?.add('cover');
    this.sustituye=Object.fromEntries(PARTES.map(p=>[p,[...partes.values()].every(s=>s.has(p))]));
    this.primero=[];
    function grupo(fila,p){
      p=PARTES.includes(p)?p:'base';
      if(fila[p])return fila[p];
      const adicionales=!partes.get(fila.id)?.has(p);
      const lista=adicionales?fila.additions:fila;
      if(lista[p])return lista[p];
      const g=lista[p]=new T.Group();
      g.name=nombres[p]+' · '+fila.id;
      g.userData.nivel=fila.id;
      if(p==='cover'&&!adicionales)tapaConSombra(g);
      return g;
    }
    const capa=(fila,p)=>{
      const g=grupo(fila,p);
      if(!this.primero.includes(g))this.primero.push(g);
      return g;
    };
    for(const n of niveles){
      const fila={id:String(n.id),y:n.y,obstacles:[],additions:{}};
      for(const p of PARTES)if(partes.get(fila.id).has(p))capa(fila,p);
      this.levels.push(fila);this.niveles.set(fila.id,fila);
    }
    if(cab.objetos?.length||cab.moviles?.length||cab.mallas.some(m=>letreroDe(m))){
      const mod=this.objetos||await import(new URL('objetos/index.js',raiz).href).catch(e=>{console.warn('Sin objetos 3D:',e);return null});
      if(mod?.crearObjetos){
        this.cosas=mod.crearObjetos({taller,luz,look:this.look,layout,date:this.date,minute:this.minute,calidad:this.calidad});
      }
    }
    this.moviles=new Map();
    const senales=new Map();
    let i=0;
    for(const m of cab.mallas){
      const fila=this.niveles.get(String(m.nivel));
      if(!fila)continue;
      const g=capa(fila,subway(m)?'cover':m.parte);
      if(m.movil!=null&&m.movil>=0){(this.moviles.get(m.movil)||this.moviles.set(m.movil,[]).get(m.movil)).push([m,g]);continue}
      for(const q of this.pinta(m)){
        g.add(q);
        if(this.transparente(m)&&!q.isInstancedMesh){
          if(!senales.has(fila))senales.set(fila,[new Marcas(),capa(fila,m.parte==='base'?'base':'services')]);
          senales.get(fila)[0].malla(q.geometry,fila.y);
        }
      }
      if(m.copias&&m.parte==='base')this.obstaculos(m,fila);
      if(++i%6===0){await respira(signal);if(signal?.aborted)return}
    }
    try{zancas(layout,taller,id=>{const fila=this.niveles.get(String(id));return fila&&capa(fila,'base')})}catch(e){console.warn('Zancas:',e)}
    for(const [marcas,g] of senales.values()){const q=banda(marcas);if(q)g.add(q)}
    for(const g of this.primero){fusionar(g);await respira(signal)}
    if(signal?.aborted)return;
    for(const o of cab.obstaculos||this.hoja.obstaculos||[])this.niveles.get(o.nivel)?.obstacles.push({x:o.x,z:o.z,r:o.r,height:o.height??o.alto??2.5});
    // Objetos sueltos y lo que se mueve: van aparte y no frenan la entrada.
    if(this.cosas||this.objetos?.recoger){
        const espera=[],listas=new Map();
        for(const o of cab.objetos||[]){
          const fila=this.niveles.get(String(o.nivel));
          if(!fila)continue;
          const g=capa(fila,o.parte||'services'),p=reales(f,o.en,o.n*4),sitios=[];
          for(let k=0;k<o.n;k++)sitios.push({x:p[k*4],y:p[k*4+1],z:p[k*4+2],giro:p[k*4+3]});
          if(!this.cosas){this.objetos.recoger(o,sitios);continue}
          if(!listas.has(g))listas.set(g,[]);
          listas.get(g).push({id:o.id,variante:o.variante,datos:o.datos,sitios});
        }
        for(const [g,lista] of listas){
          const fila=this.niveles.get(g.userData.nivel);
          espera.push(this.cosas.colocar(g,lista).then(r=>fila.obstacles.push(...r?.obstaculos||[])));
        }
        if(this.cosas)(cab.moviles||[]).forEach((d,k)=>{
          const fila=this.niveles.get(String(d.nivel));
          if(!fila)return;
          this.cosas.movil(d,{piezas:(this.moviles.get(k)||[]).map(([m,g])=>({malla:m,grupo:g,mallas:this.hoja_(d,m)})),grupo:capa(fila,'services')});
        });
        this.pendiente=Promise.allSettled(espera).then(()=>{this.look?.invalidate?.()});
        this.look?.pending?.push?.(this.pendiente);
    }
    this.geo=null;
  }
  transparente(m){const r=this.taller.receta(m.material);return r.clase==='vidrio'&&(r.transmite??0)>.3&&!letreroDe(m)}
  // Hoja de una puerta automática: el vidrio lleva su banda y su adhesivo, y se mueven con ella.
  hoja_(d,m){
    const v=this.pinta(m);
    if(d.tipo!=='puerta'||!this.transparente(m))return v;
    const marcas=new Marcas(),caja=v[0].geometry.boundingBox;
    marcas.malla(v[0].geometry,0);
    const b=banda(marcas,true);
    return b?[...v,b,sello(caja)]:v;
  }
  // Malla del fichero → una o varias mallas de Three (instancias troceadas por zonas).
  pinta(m){
    const f=this.geo,r=this.taller.receta(m.material),curva=curvaActiva();
    const geo=curva?trocea(geometria(f,m),curva.tramo,m.copias?copias(f,m)[0]:null):geometria(f,m);
    const b=m.copias?null:geo.boundingBox,l=this.iluminacion;
    const lam=!m.copias&&m.lamina>=0?this.mapas[m.lamina]:null;
    const panel=letreroDe(m),centro=geo.boundingBox.getCenter(new T.Vector3());
    const hecho=(zona)=>panel&&this.cosas?this.cosas.pantallas.material(panel,{...centro,datos:panel.pantalla||{}}):
      this.taller.material({material:m.material,tinte:m.tinte,luz:lam?.dia||lam?.art?lam:null,zona,doble:m.doble,tinta:!!m.col,
      textura:m.textura,base:new URL('texturas/',this.dir)});
    const viste=(q,mat)=>{
      q.material=mat;q.name=m.nombre||m.material;q.matrixAutoUpdate=false;q.updateMatrix();
      const claro=r.clase==='vidrio'&&(r.transmite??0)>.3;
      q.userData.estatica=!m.copias&&!panel&&!(m.movil!=null&&m.movil>=0);
      q.userData.stationPart=!panel&&!(m.movil!=null&&m.movil>=0);
      q.userData.movil=m.movil!=null&&m.movil>=0;
      q.castShadow=m.sombra!==false&&!claro&&r.clase!=='emisor'&&!panel;q.receiveShadow=!panel;
      if(mat.userData.order)q.renderOrder=mat.userData.order;
      return q;
    };
    if(!m.copias){
      const c=b.getCenter(_v);
      return [viste(new T.Mesh(geo),hecho(l.zonaDe(c.x,c.y,c.z,m.nivel)))];
    }
    const lista=copias(f,m),c0=geo.boundingBox.getCenter(new T.Vector3()),grupos=new Map();
    const paso=this.calidad===0&&m.indices>3000?42:128;
    for(const M of lista){
      const p=c0.clone().applyMatrix4(M),z=l.zonaDe(p.x,p.y,p.z,m.nivel);
      const k=(lista.length>8?Math.floor(p.x/paso)+'/'+Math.floor(p.z/paso):'')+'|'+(z?.id||'');
      (grupos.get(k)||grupos.set(k,{z,l:[]}).get(k)).l.push(M);
    }
    return [...grupos.values()].map(({z,l:ms})=>{
      if(ms.length===1){const q=viste(new T.Mesh(geo),hecho(z));q.matrix.copy(ms[0]);q.matrixWorldNeedsUpdate=true;return q}
      const q=new T.InstancedMesh(geo,null,ms.length);
      ms.forEach((M,i)=>q.setMatrixAt(i,M));q.computeBoundingBox();q.computeBoundingSphere();
      return viste(q,hecho(z));
    });
  }
  obstaculos(m,fila){
    const p=posiciones(this.geo,m),b=new T.Box3().setFromArray(p);
    for(const M of copias(this.geo,m)){
      _c.copy(b).applyMatrix4(M);const w=_c.max.x-_c.min.x,d=_c.max.z-_c.min.z;
      if(w>3.5||d>3.5||_c.min.y>fila.y+.6||_c.max.y<fila.y+1||w<.05)continue;
      const x=(_c.min.x+_c.max.x)/2,z=(_c.min.z+_c.max.z)/2,r=Math.max(w,d)*.51;
      if(!fila.obstacles.some(q=>Math.hypot(q.x-x,q.z-z)<Math.max(q.r,r)))fila.obstacles.push({x,z,r,height:_c.max.y-fila.y});
    }
  }
  // ---- escena -------------------------------------------------------------
  conecta(scene){
    if(this.enganche||!scene)return;
    const antes=scene.onBeforeRender,yo=this;
    this.sondasLuz=new LuzSondas(this.iluminacion);
    scene.add(this.sondasLuz);
    let dentro=false;
    const mio=function(renderer,s,camera,rt){
      antes?.call(this,renderer,s,camera,rt);
      if(dentro||yo.cerrada||!camera?.isPerspectiveCamera&&!camera?.isCamera)return;
      if(camera.isOrthographicCamera)return;                  // mapas de sombra
      dentro=true;try{yo.antesDePintar(renderer,s,camera)}finally{dentro=false}
    };
    scene.onBeforeRender=mio;
    this.enganche={scene,antes,mio,apartadas:new Map()};
    this.escena(scene);
  }
  // Aparta la luz de relleno que hubiera: la sustituyen las sondas.
  escena(scene){
    const e=this.enganche;let ambiente=null,sol=null;
    for(const q of scene.children){
      if(!q.isLight||q===this.sondasLuz)continue;
      if(q.isLuzAmbienteImagen)ambiente=q;
      if(q.isDirectionalLight&&q.castShadow&&q.visible)sol=q;
    }
    this.cielo=ambiente?.datos?.cielo||null;this.sol=sol;
    this.iluminacion.cadena=!!this.cielo;
    for(const q of scene.children){
      if(!q.isLight||q===sol||q===this.sondasLuz||q.userData.dinamica)continue;
      if(this.cielo&&!q.isLuzAmbienteImagen)continue;
      if(!this.cielo&&this.calidad===0&&q.isDirectionalLight)continue;
      if(!e.apartadas.has(q))e.apartadas.set(q,q.visible);
      q.visible=false;
    }
    if(!this.cielo&&scene.environment&&this.calidad>0){e.entorno=scene.environment;scene.environment=null}
    if(sol){
      const l=sol.shadow?.shadowNode?.datos?.luces;
      for(const s of l?l.map(q=>q.shadow):[sol.shadow])s?.camera?.layers.enable(1);
      if(!this.cielo&&!l)this.cascadas(sol);
    }
  }
  // Sin cadena de imagen: tres mapas de sombra en cascada en vez de uno para todo.
  cascadas(sol){
    if(sol.shadow.shadowNode||this.calidad<2||typeof T.CSMShadowNode!=='function')return;
    try{
      sol.shadow.mapSize.setScalar(2048);sol.shadow.bias=-.00012;sol.shadow.normalBias=.03;
      const c=new T.CSMShadowNode(sol,{cascades:3,maxFar:260,mode:'practical',lightMargin:140});
      c.fade=true;sol.shadow.shadowNode=c;this.csm=c;this.solCsm=sol;
      sol.shadow.needsUpdate=true;
    }catch(e){console.warn('Sin sombras en cascada:',e)}
  }
  antesDePintar(renderer,scene,camera){
    if(renderer!==this.iluminacion.renderer)this.iluminacion.renderer=renderer;
    const c=this.cielo?.u;
    if((this.cuadro=(this.cuadro||0)+1)%30===1)this.escena(scene);
    if(c){
      const s=c.colorSol.value,a=c.arriba.value,k=[s.r,s.g,s.b,a.r,a.g,a.b,c.sol.value.y].map(v=>v.toPrecision(3)).join();
      if(k!==this.claveCielo){
        this.claveCielo=k;
        this.iluminacion.dia({elevation:Math.asin(limita(c.sol.value.y,-1,1)),cielo:[a.r,a.g,a.b],sol:[s.r,s.g,s.b]});
      }
    }else if(!this.dado&&this.sol){                           // sin noticias del visor: la altura la dice el propio sol
      const d=_v.copy(this.sol.position).sub(this.sol.target.position).normalize();
      this.iluminacion.dia({elevation:Math.asin(limita(d.y,-1,1)),daylight:this.data.daylight??1,gold:this.data.gold??0});
    }
    const l=this.iluminacion,ojo=_v.setFromMatrixPosition(camera.matrixWorld);
    const z=l.zonaDe(ojo.x,ojo.y,ojo.z);if(z&&z!==l.actual)l.elige(z);
    // Sin la cadena HDR nadie adapta la exposición: dentro de una sala oscura se abre el diafragma según lo que se ve en ella.
    if(!l.cadena){
      if(renderer.toneMappingExposure!==this.diafragma)this.tono=renderer.toneMappingExposure;
      const factor=l.aperturaInterior(z,ojo.x,ojo.y,ojo.z);
      const meta=this.tono*(1+(factor-1)*(this.data.daylight??1));
      const antes=this.diafragma??meta,paso=Math.abs(meta-antes)<.01?meta:antes+(meta-antes)*.3;
      if(paso!==meta)this.look?.invalidate?.();
      renderer.toneMappingExposure=this.diafragma=paso;
    }
    if(l.filtra(renderer))this.look?.invalidate?.();
    // La cámara de las cascadas la pone el propio nodo al compilarse; aquí solo se sigue su encuadre.
    if(this.csm?.mainFrustum){
      const q=[camera.fov,camera.aspect,camera.near].join();
      if(q!==this.encuadre||this.csm.camera!==camera){this.encuadre=q;this.csm.camera=camera;this.csm.updateFrustums()}
    }
  }
  // ---- API ----------------------------------------------------------------
  luz(d={}){
    Object.assign(this.data,d);this.dado=d.elevation!=null;
    if(!this.cielo)this.iluminacion.dia(this.data);
    this.cosas?.dia?.(this.data);
  }
  daylight(f){if(f!==this.data.daylight){this.data.daylight=f;if(!this.cielo)this.iluminacion.dia({elevation:.8*f,...this.data})}}
  tick(dt,b,c){
    const ctx=b&&typeof b==='object'?b:{seconds:b,camera:c};
    if(!this.enganche)for(const g of this.primero){let o=g;while(o.parent)o=o.parent;if(o.isScene){this.conecta(o);break}}
    const cam=ctx.camera?.isCamera?ctx.camera:ctx.camera?.position?ctx.camera:null;
    const hora=ctx?.minute??ctx?.trenes?.minute;if(Number.isFinite(hora))this.minute=hora;
    return this.cosas?.tick(dt,{...ctx,camera:cam,minute:this.minute,date:this.date,rows:this.rows})||false;
  }
  actualizar({minute=this.minute,date=this.date,rows=this.rows}={}){
    Object.assign(this,{minute,date,rows});
    this.cosas?.actualizar({minute,date,rows});
  }
  update(rows,settings={}){this.actualizar({rows,minute:settings.minute,date:settings.date})}
  // Las sondas alumbran a todo lo que no es obra con una luz de escena: basta con estar en ella.
  muestrear(o){if(o)o.userData.sondas=true;return o}
  irradiancia(x,y,z){return this.iluminacion.sondas?.media(x,y,z)||null}
  reflejo(id){return this.iluminacion.zonas.find(z=>z.id===id)?.pm?.texture||this.iluminacion.actual?.pm?.texture||null}
  dispose(){
    if(this.cerrada)return;this.cerrada=true;
    const e=this.enganche;
    if(e){
      if(e.scene.onBeforeRender===e.mio)e.scene.onBeforeRender=e.antes||(()=>{});
      e.scene.remove(this.sondasLuz);
      for(const [q,v] of e.apartadas)q.visible=v;
      if(e.entorno)e.scene.environment=e.entorno;
    }
    if(this.solCsm){this.solCsm.shadow.shadowNode=undefined;this.csm.dispose?.()}
    this.cosas?.dispose();
    const g=new Set();
    for(const p of this.primero||[]){
      p.traverse(q=>{if(q.isInstancedMesh)q.dispose();if(q.geometry)g.add(q.geometry)});p.removeFromParent();p.clear();
    }
    for(const q of g)q.dispose();
    for(const m of this.mapas||[])for(const t of [m.dia,m.art])if(t){t.dispose();t.image?.close?.()}
    this.taller?.dispose();this.iluminacion?.dispose();
  }
}
const limita=(v,a,b)=>Math.min(b,Math.max(a,v));

// Al cortar la planta se esconde la cubierta, pero sigue dando sombra: si no, el sol
// caería de lleno sobre un interior alumbrado como lo que es, un interior.
function tapaConSombra(g){
  let v=true;
  Object.defineProperty(g,'visible',{configurable:true,enumerable:true,get:()=>true,set(x){
    x=!!x;if(x===v)return;v=x;g.traverse(q=>{if(q!==g)q.layers.set(v?0:1)});
  }});
  const pon=g.add;
  g.add=function(...o){pon.apply(this,o);if(!v)for(const r of o)r.traverse(q=>q.layers.set(1));return this};
  Object.defineProperty(g,'alaVista',{get:()=>v});
}
export {TallerMateriales,Luz,LuzSondas};
