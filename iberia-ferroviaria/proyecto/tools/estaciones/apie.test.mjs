// node tools/estaciones/apie.test.mjs
// Andar por la estación, el tren y el ascensor con el mando de verdad: se pulsan teclas, se gira la
// vista y se mira, cuadro a cuadro, que nada salte, que no se cruce una pared y que la cámara no se
// mueva sola.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from '../../dist/estaciones/vendor/three.js';
import {normalise} from '../../dist/estaciones/layout.js';
import {Curva} from '../../dist/estaciones/curva.js';
import {Fleet,stageTrains} from '../../dist/estaciones/fleet.js';
import {Rig} from '../../dist/estaciones/controls.js';
import {ViajeApie} from '../../dist/estaciones/viaje-apie.js';
import {Paths} from '../../dist/estaciones/paths.js';
import {Navigation} from '../../dist/estaciones/navigation.js';
import {decodificar} from '../../dist/complementos/trenes/malla.js';
import {Trazado} from '../../dist/complementos/trenes/trazado.js';
import {Andable} from '../../dist/complementos/trenes/andar.js';

globalThis.window??={addEventListener(){},innerWidth:1280,innerHeight:720};
const raiz=new URL('../../dist/',import.meta.url),lee=p=>readFileSync(new URL(p,raiz));
const {abs,hypot,atan2,min,max,cos,sin,PI,ceil,round}=Math,norma=a=>atan2(sin(a),cos(a));

// ---- trenes de verdad, sin dibujarlos ---------------------------------------
const modelos=new Map();
function modelo(id){
  if(modelos.has(id))return modelos.get(id);
  let b=lee(`complementos/trenes/modelos/${id}/cerca.malla`);if(b[0]===0x1f)b=gunzipSync(b);
  const nivel=decodificar(new Uint8Array(b)),ficha=JSON.parse(lee(`complementos/trenes/modelos/${id}/ficha.json`));
  for(const v of Object.values(nivel.vehiculos))for(const i of v.instancias)i.M=new T.Matrix4().makeRotationY((i.giro||0)*PI/180).setPosition(i.x||0,i.y||0,i.z||0);
  const m={nivel,ficha,cortes:new Map()};modelos.set(id,m);return m;
}
function tren(id){
  const m=modelo(id),por=new Map(m.ficha.vehiculos.map(v=>[v.id,v]));let z=0;
  const coches=m.ficha.formacion.map((c,i,F)=>{
    const v=por.get(c.vehiculo),M=new T.Matrix4();if(c.girado)M.makeRotationY(PI).setPosition(0,0,z+v.largo);else M.setPosition(0,0,z);
    const r={v,c,M,z0:z,z1:z+v.largo,girado:!!c.girado};z=r.z1+(i<F.length-1?c.hueco??m.ficha.separacion??.5:0);return r;
  });
  const traza=new Trazado(coches,z),suelo=new Andable(coches,m.nivel,id),g=new T.Group();
  Object.assign(g.userData,{length:z,quality:2,modelo:m,andable:()=>suelo,puertas(){},ocupacion(){},dispose(){},
    tick(dt,{trazado}={}){if(trazado!==undefined)traza.situar(trazado)}});
  return g;
}
// Corte de la malla a una altura: los segmentos por los que no se puede pasar.
const solidas=new Set(['tapizado','satinado','metal','vidrio','interior_luz']);
function corte(m,v,y){
  const k=v.id+'|'+round(y*20);if(m.cortes.has(k))return m.cortes.get(k);
  const r=[],P=new T.Vector3(),hoja=m.nivel.plantas.get(v.id).cristales;
  const mira=(grupos,M)=>{
    for(const g of grupos||[]){
      if(!solidas.has(g.clase))continue;
      for(let i=0;i<g.ind.length;i+=3){
        const t=[0,1,2].map(j=>{P.fromArray(g.pos,g.ind[i+j]*3);if(M)P.applyMatrix4(M);return [P.x,P.y,P.z]}),c=[];
        for(let a=0;a<3;a++){const A=t[a],B=t[(a+1)%3];if(A[1]<y!==B[1]<y){const u=(y-A[1])/(B[1]-A[1]);c.push([A[0]+(B[0]-A[0])*u,A[2]+(B[2]-A[2])*u])}}
        if(c.length===2&&!hoja.some(q=>abs(q.z-c[0][1])<.19&&abs(q.z-c[1][1])<.19&&max(abs(c[0][0]),abs(c[1][0]))<.46))r.push([...c[0],...c[1]]);
      }
    }
  };
  mira(m.nivel.mallas[v.id]);
  for(const i of m.nivel.vehiculos[v.id].instancias)if(i.movil===undefined&&!i.union&&!i.bogie)mira(m.nivel.mallas[i.pieza],i.M);
  m.cortes.set(k,r);return r;
}
const cruza=(a,b,c,d,e,f,g,h)=>{
  const o=(x,y,u,v,p,q)=>(u-x)*(q-y)-(v-y)*(p-x);
  return o(a,b,c,d,e,f)*o(a,b,c,d,g,h)<-1e-12&&o(e,f,g,h,a,b)*o(e,f,g,h,c,d)<-1e-12;
};

// ---- una visita -------------------------------------------------------------
const planos=JSON.parse(lee('estaciones/planos/index.json'));
function visita(id,series,via,extra={}){
  const s=normalise({...planos.find(q=>q.id===id),...JSON.parse(lee(`estaciones/planos/${id}.json`))});
  const plane=new T.PlaneGeometry(1,1),material=new T.MeshBasicMaterial(),fallos=[];
  const look={geometry:new Map([['plane',plane]]),materials:new Map(),mat:()=>material,geo:()=>plane,invalidate(){},pending:[],software:true,detailed:true};
  const curva=s.pliegue?new Curva(s.pliegue):null,lente=new T.PerspectiveCamera(45,1.6,.05,900),vista=curva?lente.clone():lente;
  const fleet=new Fleet(s,look,{issue:(_,e)=>fallos.push(e)});fleet.curva=curva;
  const model={levels:s.levels.map(level=>({level,lighting:{}})),fleet,section(){},lift:f=>extra.sitio?.(s,f)||null};
  const lienzo={addEventListener(){},classList:{toggle(){},add(){},remove(){}},clientHeight:720,focus(){}};
  const notas=[],viajes=[];let nav;
  const rig=new Rig(lienzo,vista,s.bounds,{invalidate(){},reduced:()=>true,walk:(x,z,p)=>nav.avanza(x,z,p)});
  if(curva){rig.curva=curva;rig.lente=lente}
  nav=new Navigation(s,model,rig,{note:t=>notas.push(t),travel:(row,lugar)=>{viajes.push({row,lugar});return true},change(){}});
  const V={s,fleet,rig,nav,lente,curva,notas,viajes,fallos,minuto:600,t:0,pasos:0,maxGiro:0,ritmo:0};
  V.fila={key:'f1',id:'f1',product:'AVE',destination:'Prueba',type:'ave',model:'s103',dep:601,track:null,...extra.fila};
  V.pon=()=>{
    const filas=[{...V.fila,track:s.tracks.find(t=>t.n===via)}],op={minute:V.minuto,date:'2027-01-02',visiting:true};
    fleet.items=stageTrains(s,filas,op.minute,op.date).map(v=>{
      const group=tren(series),platform=s.platforms.find(p=>p.level===v.track.level&&p.tracks.includes(v.track.n));
      group.userData.addon=true;group.userData.curva=false;return {...v,group,side:platform?(platform.x>v.track.x?'derecho':'izquierdo'):null};
    });
    fleet.update(filas,op);
  };
  // Un cuadro completo, en el orden del visor: mando, trenes y quien va dentro.
  V.cuadro=(dt=1/30,libre=false)=>{
    const a=[lente.position.x,lente.position.y,lente.position.z],yaw=rig.pose.yaw+rig.giroLocal,tilt=rig.pose.tilt,quieto=!rig.moving,e=nav.abordo.en,dentro=e&&{...e};
    V.t+=dt*1000;V.minuto+=dt/60*V.ritmo;if(via)fleet.seek(V.minuto);
    rig.tick(dt,V.t);fleet.tick(dt,vista,true,lente);nav.abordo.tick(dt);rig.sincroniza();V.pasos++;
    const b=[lente.position.x,lente.position.y,lente.position.z],n=nav.abordo.en;
    // Ni saltos ni giros: lo andado en este cuadro y poco más, descontado lo que se mueve el tren.
    let dx=b[0]-a[0],dz=b[2]-a[2];const dy=b[1]-a[1];
    if(libre&&dentro?.item&&n?.item){dx=n.x-dentro.x;dz=n.z-dentro.z}
    // Fuera del tren (también en la cabina) se anda por el plano, que en el lado exterior de una curva se estira.
    const k=curva&&!(dentro?.item&&n?.item)?max(1,curva.estira(rig.pose.x)):1;
    assert(hypot(dx,dz)<=dt*3.46*1.06*k+(quieto?.05:.012),`salto de ${hypot(dx,dz).toFixed(3)} m en ${id}`);
    assert(abs(dy)<=dt*(n?.cabina||dentro?.cabina?3.2:1.7)+.002||V.escalera,`salto de ${dy.toFixed(3)} m de altura en ${id}`);
    const giro=abs(norma(rig.pose.yaw+rig.giroLocal-yaw));V.maxGiro=max(V.maxGiro,giro);
    assert(libre||giro<.012,`la vista gira sola ${giro}`);assert.equal(rig.pose.tilt,tilt);
    if(n?.item&&dentro?.item)V.pared(dentro,n);
  };
  V.pared=(a,b)=>{
    const A=nav.abordo.andable(b.item),i=A.coche(b.z),c=A.coches[i];if(A.coche(a.z)!==i)return;
    const l=q=>c.girado?[-q.x,c.z1-q.z]:[q.x,q.z-c.z0],[x0,z0]=l(a),[x1,z1]=l(b);if(x0===x1&&z0===z1)return;
    if(min(z0,z1)<.1||max(z0,z1)>c.v.largo-.1)return;
    for(const [x,z,u,w] of corte(b.item.group.userData.modelo,c.v,b.y+1.15))
      assert(!cruza(x0,z0,x1,z1,x,z,u,w),`${b.item.group.userData.modelo.ficha.id} ${c.v.id}: atraviesa algo en x ${x1.toFixed(2)} z ${z1.toFixed(2)}`);
  };
  // Mirar hacia un punto del plano y andar hasta él con la W.
  V.ve=(x,z,cerca=.12,tope=900)=>{
    for(let i=0;i<tope;i++){
      const p=rig.pose,d=hypot(x-p.x,z-p.z);if(d<cerca)return true;
      p.yaw=atan2(p.x-x,p.z-z);rig.keys.add('KeyW');V.cuadro(min(1/30,d/3.46));
    }
    rig.keys.clear();return false;
  };
  V.para=()=>rig.keys.clear();
  return V;
}
// Camino por dentro del tren, para saber hacia dónde mirar. No decide nada: solo apunta.
function camino(A,abre,anden,a,b){
  const h=.1,k=(x,z,y)=>round(x/h)+','+round(z/h)+','+round(y*3),de=new Map(),cola=[{x:round(a.x/h)*h,z:round(a.z/h)*h,y:a.y,p:null}];de.set(k(a.x,a.z,a.y),1);
  // Cinco centímetros de holgura extra para no ir rozando.
  for(let i=0;i<cola.length;i++){
    const q=cola[i];
    if(abs(q.x-b.x)<.11&&abs(q.z-b.z)<.11&&(b.y===undefined||abs(q.y-b.y)<.3)){const r=[];for(let n=q;n;n=n.p)r.unshift(n);return r}
    for(const [u,w] of [[0,1],[0,-1],[1,0],[-1,0]]){
      const x=q.x+u*h,z=q.z+w*h,y=A.pisa(x,z,q.y,abre,anden),c=k(x,z,y);if(!(y>-9)||de.has(c))continue;
      de.set(c,1);cola.push({x,z,y,p:q});
    }
  }
  return null;
}
function recorre(V,item,destino,puertas=true){
  const B=V.nav.abordo,A=B.andable(item),e=B.en;
  const r=camino(A,puertas?B.abre(item):()=>false,B.anden(item),e,destino);assert(r,'hay camino');
  for(let i=3;i<r.length+2;i+=3){
    const q=r[min(i,r.length-1)],w=B.situa(item,q.x,q.z);V.ve(w.x,w.z,.1,60);
    if(!B.en)return true;
  }
  return hypot((B.en?.x??destino.x)-destino.x,(B.en?.z??destino.z)-destino.z)<.3;
}

// ---- del andén al coche, dos coches más allá y fuera por otra puerta ---------
const casos=[['60000','s103','5'],['60000','s112','3'],['17000','s103','15'],['17000','r465','3'],['17000','r599','8'],
  ['79400','s103','5'],['79400','s112','7'],['79400','r465','4'],['79400','r599','9'],
  ['22100','s112','1'],['22100','r599','4'],['22100','r465','4'],['60000','s450','7']];
for(const [id,serie,via] of casos){
  const V=visita(id,serie,via);V.pon();
  const item=V.fleet.items[0];assert(item,`${id}: hay tren en la vía ${via}`);
  for(let i=0;i<4;i++){V.fleet.seek(V.minuto);V.fleet.tick(.03,V.rig.camera,true,V.lente)}
  const B=V.nav.abordo,A=B.andable(item),lado=item.side==='derecho'?1:-1,anden=B.anden(item);A.prepara(0);
  const level=V.s.byId.get(item.level),fuera=(d,x)=>B.situa(item,lado*(A.coches[d.coche].v.ancho/2+x),d.z);
  // Puertas con andén delante.
  const libres=A.puertas.filter(d=>d.lado===lado).filter(d=>{const q=fuera(d,1.3);return V.nav.paths.surface(level,q.x,q.z)}).sort((a,b)=>a.z-b.z);
  const entra=libres.find(d=>libres.some(o=>o.coche-d.coche>=2)),sale=entra?libres.find(o=>o.coche-entra.coche>=2):libres.at(-1),desde=entra||libres[0];
  assert(desde&&sale&&(desde!==sale),`${id} ${serie}: puertas con andén ${libres.length}`);
  const q=fuera(desde,1.6);
  V.nav.level=level;V.rig.floor=level.y;V.rig.go({x:q.x,y:level.y+1.697,z:q.z,yaw:0,tilt:.05,range:0},{instant:true,walk:true});V.nav.mode='walk';
  V.cuadro();
  const dentro=B.situa(item,lado*.6,desde.z);V.ve(dentro.x,dentro.z,.1,200);
  assert(B.en?.item===item,`${id} ${serie}: se entra andando`);assert(B.item===item);
  assert(V.rig.walk&&!V.rig.inside&&!V.rig.animation&&V.rig.active,'sin perder el mando');
  // Contra la pared de enfrente: las otras puertas están cerradas.
  const pared=B.situa(item,-lado*2.6,desde.z);V.ve(pared.x,pared.z,.1,70);V.para();
  assert(B.en&&abs(B.en.x)<A.coches[desde.coche].v.ancho/2-.25,'la puerta cerrada no se cruza');
  const c0=A.coche(B.en.z),s=recorre(V,item,{x:lado*.7,z:sale.z,y:sale.y+.1});
  assert(s,`${id} ${serie}: se llega a la otra puerta`);assert(abs(A.coche(B.en.z)-c0)>=(entra?2:1));
  const w=fuera(sale,1.9);V.ve(w.x,w.z,.3,200);V.para();
  assert(B.en===null,`${id} ${serie}: se baja andando`);for(let i=0;i<30;i++)V.cuadro();
  assert(abs(V.rig.camera.position.y-level.y-1.697)<.005);assert(V.nav.paths.surface(level,V.rig.pose.x,V.rig.pose.z));
  console.log(`${id} ${serie} vía ${via} · del coche ${desde.coche+1} al ${sale.coche+1} y fuera · ${V.pasos} cuadros, giro ${(V.maxGiro*180/PI).toFixed(2)}°`);

  // Y otra vez dentro: las puertas se cierran, el tren sale y se sigue andando por él.
  if(serie==='s103'||serie==='r465'){
    const o=fuera(sale,1.5);V.ve(o.x,o.z,.1,90);const u=B.situa(item,lado*(A.coches[sale.coche].v.ancho/2-.12),sale.z);V.ve(u.x,u.z,.06,90);V.para();
    assert(B.en?.item,'en el umbral');
    V.ritmo=1;let salio=false;
    for(let i=0;i<30*95&&!V.viajes.length;i++){
      if(i%160<80&&salio)V.rig.keys.add('KeyA');else V.para();
      V.cuadro(1/30,true);salio||=item.offset>.5;
      if(item.aperture===0)assert(B.en&&abs(B.en.x)<A.coches[A.coche(B.en.z)].v.ancho/2-.25,'nadie se queda en la puerta');
    }
    assert(salio&&B.en?.item===item,`${id}: viaja con el tren`);
  }
  V.rig.dispose();V.fleet.dispose();
}

// ---- ascensores -------------------------------------------------------------
{
  let hechos=0,sin=0;
  for(const ficha of planos){
    const s0=normalise({...ficha,...JSON.parse(lee(`estaciones/planos/${ficha.id}.json`))});
    if(!s0.features.some(f=>f.kind==='lift'&&f.to))continue;
    const V=visita(ficha.id,null,null),{nav,rig,s}=V,B=nav.abordo;
    for(const level of s.levels)for(const link of nav.paths.links(level).filter(l=>l.lift&&l.feature.level===level.id)){
      const inicio=nav.paths.approachPoint(link);if(!inicio){sin++;continue}
      const S=B.sitio(link),M=B.medidas(S,link.feature),p=(x,z)=>B.mundo(S,x,z),otra=s.byId.get(link.dest),ka=B.lado(S,M,level),kb=B.lado(S,M,otra);
      // Un punto de la planta frente a la puerta, a la distancia que haya.
      const pie=(l,k)=>{for(let z=M.fuera-.15;z>M.z1;z-=.1)for(let x=0;x<=M.hueco;x+=.1)for(const e of [x,-x]){const q=p(e,z*k);if(nav.paths.surface(l,q.x,q.z))return q}return null};
      const a=ka&&pie(level,ka),f=kb&&pie(otra,kb);
      if(!a||!f){sin++;console.log('  sin salida',ficha.id,link.feature.name);continue}
      nav.planta(level);rig.go({...inicio,x:a.x,z:a.z,y:level.y+1.697},{instant:true,walk:true});nav.mode='walk';
      if(!nav.paths.approach(link,rig.pose)){sin++;console.log('  sin paso',ficha.id,link.feature.name);continue}
      for(let i=0;i<30*14&&!(S.est.puerta>=1&&S.est.fase==='espera');i++)V.cuadro();
      const c=p(0,0);V.ve(c.x,c.z,.1,90);V.para();assert(B.en?.cabina,`${ficha.id} ${link.feature.name}: se entra andando`);
      let y=rig.pose.y,mueve=false;
      for(let i=0;i<30*30&&!(nav.level===otra&&S.est.puerta>=1);i++){
        // Dentro se sigue andando mientras sube.
        if(i%40<12)rig.keys.add(i%80<40?'KeyA':'KeyD');else V.para();
        V.cuadro(1/30,true);mueve||=abs(rig.pose.y-y)>.5;
        const l=B.local(S,rig.pose.x,rig.pose.z);assert(abs(l.x)<M.x+.001&&abs(l.z)<M.fuera);
      }
      V.para();assert(mueve&&nav.level===otra,`${ficha.id}: cambia de planta`);
      const c2=p(0,0);V.ve(c2.x,c2.z,.12,90);V.ve(f.x,f.z,.12,120);V.para();
      assert(B.en===null,`${ficha.id}: se sale andando`);for(let i=0;i<30;i++)V.cuadro();
      assert(abs(rig.camera.position.y-otra.y-1.697)<.01);hechos++;B.olvida();
    }
    rig.dispose();
  }
  assert(hechos>40,`ascensores ${hechos}`);
  console.log(`Ascensores · ${hechos} viajes completos a pie, ${sin} sin sitio para entrar de frente`);
}
// ---- el viaje: seguir dentro con el tren en marcha y bajar en la parada siguiente ---
for(const [id,via,sentido] of [['60000','5',1],['17000','15',-1]]){
  const s=normalise({...planos.find(q=>q.id===id),...JSON.parse(lee(`estaciones/planos/${id}.json`))});
  const g=tren('s103');g.userData.addon=true;const largo=g.userData.length,track=s.tracks.find(t=>t.n===via),platform=s.platforms.find(q=>q.level===track.level&&q.tracks.includes(via));
  const caminos=new Paths(s,{levels:s.levels.map(level=>({level,lighting:{}}))});
  const root=new T.Group(),z=(track.z0+track.z1)/2-sentido*largo/2,y=track.y-.68;
  root.rotation.y=sentido<0?PI:0;root.position.set(-track.x,-y,-z).applyQuaternion(root.quaternion);root.updateMatrixWorld(true);
  const site={layout:s,level:track.level,x:track.x,y,z,root,stop:{id:'parada'},side:sentido*(platform.x-track.x)>0?'derecho':'izquierdo'};
  const clock={stop:null,dwell:0,arrived:false,playing:true},llegadas=[];
  const model={train:g,stock:{v:{label:'S-103'}},aperture:0,journey:{active:true,clock,station:null}};
  const camera=new T.PerspectiveCamera(45,1.6,.05,900);let pie;
  const rig=new Rig({addEventListener(){},classList:{toggle(){},add(){},remove(){}},clientHeight:720,focus(){}},camera,{x:0,z:largo/2,w:23,d:largo+34,left:-12,right:12,top:-17,bottom:largo+17},{invalidate(){},reduced:()=>true,walk:(x,z,q)=>pie.avanza(x,z,q)});
  pie=new ViajeApie({rig,model,handlers:{change(){},apea:(q,l)=>{llegadas.push([q,l]);return true}}},{coche:2,x:0,y:1.25,z:9,yaw:.4,tilt:.03});
  assert(pie.sube());assert(abs(rig.pose.yaw-.4)<1e-9&&rig.walk&&!rig.inside);
  const A=pie.abordo.andable(pie.item);assert.equal(A.coche(pie.abordo.en.z),2);
  let t=0;const cuadro=()=>{
    const a=[camera.position.x,camera.position.y,camera.position.z],yaw=rig.pose.yaw;t+=33;rig.tick(1/30,t);pie.tick(1/30);
    assert(hypot(camera.position.x-a[0],camera.position.z-a[2])<.18&&abs(camera.position.y-a[1])<.06,'el viaje no da saltos');assert.equal(rig.pose.yaw,yaw);
  };
  const ve=(q,cerca=.12,n=200)=>{for(let i=0;i<n;i++){const p=rig.pose;if(hypot(q.x-p.x,q.z-p.z)<cerca)break;p.yaw=atan2(p.x-q.x,p.z-q.z);rig.keys.add('KeyW');cuadro()}rig.keys.clear()};
  const lado=site.side==='derecho'?1:-1;
  const puerta=A.puertas.filter(d=>d.lado===lado&&d.coche>=3).find(d=>{const q=new T.Vector3(lado*(d.medio>3?0:2.9),0,d.z).applyMatrix4(root.matrixWorld.clone().invert());return caminos.surface(s.byId.get(track.level),q.x,q.z)});
  assert(puerta,'parada con andén');
  const camina=()=>{const r=camino(A,()=>false,0,pie.abordo.en,{x:lado*.7,z:puerta.z});assert(r);for(let i=3;i<r.length+2;i+=3)ve(r[min(i,r.length-1)],.1,60)};
  camina();                                           // en marcha
  ve({x:lado*4,z:puerta.z},.1,40);assert(pie.abordo.en&&abs(pie.abordo.en.x)<1.3,'en marcha no se sale');
  clock.stop=site.stop;clock.dwell=30;model.journey.station=site;model.aperture=1;for(let i=0;i<5;i++)cuadro();
  ve({x:lado*2.9,z:puerta.z},.15,90);assert(pie.abordo.en===null,'se baja andando en la parada');
  assert.equal(llegadas.length,0);ve({x:lado*.6,z:puerta.z},.1,90);assert(pie.abordo.en,'y se vuelve a subir');
  ve({x:lado*2.9,z:puerta.z},.15,90);clock.dwell=1;cuadro();assert.equal(llegadas.length,1);
  const l=llegadas[0][1];assert(caminos.surface(s.byId.get(l.level),l.x,l.z),'queda en el andén de la estación');
  rig.dispose();console.log(`Viaje · ${id}: se anda en marcha, se baja y se vuelve a subir en la parada`);
}
console.log('A pie · trenes y ascensores como un suelo más');
