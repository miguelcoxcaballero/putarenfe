// Pruebas de integración en Chromium con la librería y las mallas reales.
// Desde tools/trenes3d, node banco.mjs todos --pruebas
const exigir = (si, texto) => { if (!si) throw new Error(texto); };
const cerca = (a,b,eps=.002) => Number.isFinite(a) && Math.abs(a-b) <= eps;
const vehiculosVisibles = tren => tren.children.filter(o => o.isInstancedMesh && o.visible && o.count);
const serie = (tren, patron, tipo) => vehiculosVisibles(tren)
  .filter(o => patron.test(o.name) && (!tipo || o.material.name === 'Tren '+tipo));
const numeroInstancias = (tren,patron,tipo) => serie(tren,patron,tipo).reduce((s,o)=>s+o.count,0);
const matriz = (o,i=0) => o?.instanceMatrix?.array.slice(i*16,i*16+16);
const distintas = (a,b) => a.length===b.length && a.some((x,i)=>!cerca(x,b[i],1e-5));

function validar(tren, vistas) {
  let triangulos=0;
  exigir(vehiculosVisibles(tren).length>0,'tren sin objetos visibles');
  tren.traverse(o=>{
    if(!o.isMesh||o.isInstancedMesh||o.name==='Nivel de detalle'||vistas.has(o.geometry))return;
    const g=o.geometry, a=g.attributes;
    exigir(a.position?.count>0&&a.position.array.every(Number.isFinite),'vértice no finito en '+o.name);
    if(a.uv)exigir(a.uv.count===a.position.count&&a.uv.array.every(Number.isFinite),'UV no finita en '+o.name);
    if(g.index)exigir(g.index.count%3===0&&g.index.array.every(i=>i<a.position.count),'caras dañadas en '+o.name);
    vistas.add(g);
  });
  for(const o of vehiculosVisibles(tren)){
    const g=o.geometry, a=g.attributes, n=a.position.count;
    exigir(o.count<=o.instanceMatrix.count,'instancias fuera de rango en '+o.name);
    exigir(o.instanceMatrix.array.subarray(0,o.count*16).every(Number.isFinite),'transformación no finita en '+o.name);
    exigir(o.boundingSphere.radius>0 && Number.isFinite(o.boundingSphere.radius),'esfera de recorte inválida de '+o.name);
    exigir(o.material?.isMaterial,'sin material de '+o.name);
    triangulos+=g.index.count*o.count/3;
    if(vistas.has(g))continue;
    vistas.add(g);
    exigir(n>0&&n===a.normal.count && n===a.color.count,'atributos desiguales en '+o.name);
    exigir(a.position.array.every(Number.isFinite) && a.normal.array.every(Number.isFinite),'vértice no finito en '+o.name);
    exigir(g.index.count%3===0 && g.index.array.every(x=>x<n),'índices fuera de rango en '+o.name);
    if(o.material.map)exigir(a.uv?.count===n && a.uv.array.every(v=>Number.isFinite(v)&&v>=0&&v<=1),'UV en '+o.name);
  }
  return triangulos;
}

function puertas(tren,vistas) {
  const d=tren.userData, puertas=d.posicionesPuertas('derecho'), otras=d.posicionesPuertas('izquierdo');
  if(d.ficha.mercancias){
    exigir(!puertas.length&&!otras.length,'hay accesos de pasajeros en una plataforma de carga');
    return 0;
  }
  exigir(puertas.length>0&&otras.length>0,'faltan accesos a la composición');
  for(const p of [puertas,otras])for(const [i,q] of p.entries()){
    exigir(q.z>0&&q.z<d.length&&q.ancho>.40&&q.y>=.45,'puerta fuera de caja');
    exigir(!i||p[i-1].z<q.z,'puertas duplicadas o desordenadas');
    const lado=p===puertas?1:-1, entrada=q.acceso;
    exigir(q.coche>0&&q.coche<=d.count&&entrada?.id==='vestibulo','acceso sin coche');
    exigir(entrada.ojo[0]*lado>.45&&entrada.mira[0]*lado<0&&Math.abs(entrada.ojo[2]-q.z)<q.ancho/2,
      'la cámara de embarque no coincide con la hoja seleccionada');
    exigir(entrada.ojo[1]>q.y+.92&&entrada.ojo[1]<q.y+2.01,'altura del embarque incorrecta');
    if(q.salon?.ruta) {
      const r=q.salon.ruta;
      exigir(Math.abs(q.z-r[0].ojo[2])<=Math.abs(q.z-r.at(-1).ojo[2]),'se entra en la sala por el extremo opuesto');
      exigir((r[0].mira[2]-r[0].ojo[2])*(r.at(-1).ojo[2]-r[0].ojo[2])>0,'vista del pasillo orientada hacia atrás');
    }
  }
  const origenes=new Map();
  let z=0;
  for(const coche of d.ficha.formacion){
    const v=d.ficha.vehiculos.find(t=>t.id===coche.vehiculo);
    if(!origenes.has(v.id))origenes.set(v.id,[]);
    origenes.get(v.id).push(z+(coche.girado?v.largo:0));
    z+=v.largo+(coche.hueco??d.ficha.separacion);
  }
  const desplazamiento=(hoja,i)=>Math.abs(matriz(hoja,i)[14]-origenes.get(hoja.name.split('~')[0])[i]);
  d.puertas('derecho',1);
  validar(tren,vistas);
  const pulsadores=(lado)=>serie(tren,/./,lado==='derecho'?'luz_puerta':'luz_opuesta');
  for(const lado of ['derecho','izquierdo'])for(const m of pulsadores(lado)) {
    const activo=lado==='derecho';
    exigir((m.material.emissiveIntensity>1)===activo,'pulsador de puerta en lado erróneo');
    const g=m.geometry, x=g.attributes.position.getX(g.index.array[0]);
    for(let i=0;i<m.count;i++)exigir((x*matriz(m,i)[0]>0)===activo,'pulsador invertido en un coche girado');
  }
  const hojas=serie(tren,/~puerta/,'carroceria');
  exigir(hojas.length>0,'puerta sin animación');
  let apertura=0;
  for(const hoja of hojas){
    for(let i=0;i<hoja.count;i++){
      const m=matriz(hoja,i);
      const lado=(hoja.name.split(' ')[0].endsWith('d')?1:-1)*Math.sign(m[0]);
      const sentido=lado===1;
      if(sentido){
        exigir(desplazamiento(hoja,i)>.17,'la hoja derecha no se aparta');
        apertura++;
      }else exigir(desplazamiento(hoja,i)<.001,'la hoja izquierda se abre a la vez');
    }
  }
  exigir(apertura>=1,'no se abrió ninguna puerta derecha');
  d.puertas('ambos',2);
  for(const hoja of hojas)for(let i=0;i<hoja.count;i++)exigir(desplazamiento(hoja,i)>.17,'apertura parcial inesperada');
  d.puertas('ambos',0);
  exigir(!serie(tren,/~puerta/).length,'hoja suelta tras el cierre');
  for(const lado of ['derecho','izquierdo'])for(const m of pulsadores(lado))
    exigir(m.material.emissiveIntensity<.1,'pulsador encendido después del cierre');
  return puertas.length;
}

function mecanismos(tren,vistas) {
  const d=tren.userData, pantos=d.posicionesPantos();
  const elevado=()=>Math.max(...serie(tren,/mesilla/).flatMap(o=>Array.from({length:o.count},(_,i)=>matriz(o,i)[13])));
  if(pantos.length){
    exigir(pantos.every(p=>p.z>0&&p.z<d.length&&p.y>2.7&&p.y<4.6),'posición de pantógrafo errónea');
    exigir(pantos.some(p=>p.activo),'ningún pantógrafo seleccionado');
    exigir(cerca(elevado(),5.12,.035),'mesilla a altura imprevista '+elevado());
    d.pantografo(0);
    exigir(elevado()<5,'no se repliega el pantógrafo');
    d.pantografo(.35);validar(tren,vistas);d.pantografo(1);
  }
  const ruedas=serie(tren,/^(eje|semieje)/,'metal');
  exigir(ruedas.length>0,'faltan ejes');
  const eje=ruedas[0], inicio=matriz(eje);
  const tramoInicial={ancho:d.trackGauge,tension:d.tension};
  const ancho=d.trackGauge===1435?1668:1435;
  const fichaIntacta=JSON.stringify(d.ficha.formacion);
  exigir(!d.cambiarVia(tramoInicial),'cambio redundante de vía');
  exigir(d.cambiarVia({ancho,tension:0})&&d.trackGauge===ancho&&d.tension===0,'no se cambia la vía');
  const porVia=matriz(eje);
  exigir(cerca(porVia[0]/inicio[0],(ancho+73)/(tramoInicial.ancho+73))&&cerca(porVia[13],inicio[13]),'galga o radio incorrecto al cambiar de vía');
  if(pantos.length){
    exigir(!d.posicionesPantos().some(p=>p.activo)&&elevado()<5,'captador alzado en tramo térmico');
    d.cambiarVia({tension:25000});
    const alterna=d.posicionesPantos().find(p=>p.activo);
    d.cambiarVia({tension:'3 kV CC'});
    const continua=d.posicionesPantos().find(p=>p.activo);
    exigir(d.tension===3000&&alterna&&continua&&cerca(elevado(),5.12,.035),'sin captador al volver bajo catenaria');
    if(d.ficha.tensiones?.[1]==='3 kV CC'){
      exigir(!cerca(alterna.z,continua.z),'el bitensión no cambia de pantógrafo');
      d.cambiarVia({tension:25000,animar:true});
      const altura=z=>d.posicionesPantos().find(p=>cerca(p.z,z)).elevacion;
      exigir(altura(continua.z)===1&&altura(alterna.z)===0,'cambio de pantógrafo prematuro');
      for(let j=0;j<20;j++){
        d.tick(.125);
        exigir(altura(continua.z)*altura(alterna.z)===0,'captadores de tensiones distintas levantados a la vez');
        if(j===1)exigir(altura(continua.z)>0&&altura(continua.z)<1,'no se anima el descenso');
      }
      exigir(altura(alterna.z)===1&&altura(continua.z)===0,'no acaba el cambio de captador');
    }
  }
  d.cambiarVia(tramoInicial);
  exigir(!distintas(matriz(eje),inicio)&&JSON.stringify(d.posicionesPantos())===JSON.stringify(pantos),'no se recuperó la vía de origen');
  exigir(JSON.stringify(d.ficha.formacion)===fichaIntacta,'cambio de pantógrafos en la ficha compartida');
  d.tick(.12,{distancia:-.16,velocidad:-1.333,lluvia:true,minuto:1103});
  exigir(distintas(matriz(eje),inicio),'no giran las ruedas');
  if(d.ficha.id==='s103')exigir(cerca(matriz(serie(tren,/./,'faro')[0])[14],0),'el tren no ilumina la cabecera');
  d.tick(.12,{distancia:.16,velocidad:1.333,lluvia:true,minuto:111});
  exigir(!distintas(matriz(eje),inicio),'el giro no vuelve a su origen');
  if(d.ficha.id==='s103')exigir(cerca(matriz(serie(tren,/./,'faro')[0])[14],d.length),'al invertir marcha no cambian los faros');
  const brazos=serie(tren,/~limpia/);
  exigir(brazos.length>0,'falta limpiaparabrisas');
  const a=matriz(brazos[0]); d.limpiar(.82);
  exigir(distintas(a,matriz(brazos[0])),'no barre el limpiaparabrisas');
  const foco=serie(tren,/./,'faro')[0];
  exigir(foco?.material.emissiveIntensity>0,'faltan luces de cabeza');
  d.luces({cabeza:0,cola:0,interior:0});
  exigir(foco.material.emissiveIntensity===0,'no se apagan los faros');
  d.luces({cabeza:1,cola:1,interior:1});
  validar(tren,vistas);
  return pantos.length;
}

function recorrido(T,tren,vistos) {
  const d=tren.userData, R=263, beta=.025;
  const trazado=s=>{
    const a=s*Math.cos(beta)/R;
    return {x:R*(1-Math.cos(a)),y:s*Math.sin(beta),z:R*Math.sin(a),giro:a,pendiente:-beta};
  };
  const ejes=serie(tren,/^eje-/,'metal');
  const base=ejes.map(e=>Array.from({length:e.count},(_,i)=>matriz(e,i)));
  const vista=d.vistasInteriores().find(v=>v.id==='cabina');
  d.tick(0,{trazado});
  const ojo=d.proyectarVista(vista).ojo;
  exigir(ojo.every(Number.isFinite)&&!cerca(ojo[1],vista.ojo[1]),'el ojo no acompaña la rampa');
  for(const [j,lote] of ejes.entries()){
    exigir(lote.count===base[j].length,'se han perdido ejes al entrar en curva');
    for(let i=0;i<lote.count;i++) {
      const a=base[j][i], b=matriz(lote,i);
      const t=trazado(a[14]);
      const p=new T.Vector3(a[12],a[13],0).applyEuler(new T.Euler(t.pendiente,t.giro,0,'YXZ'));
      exigir(cerca(p.x+t.x,b[12]) && cerca(p.y+t.y,b[13]) && cerca(p.z+t.z,b[14]),
        'el eje no se apoya en el carril');
    }
  }
  validar(tren,vistos);
  d.tick(0,{trazado:null});
  exigir(d.proyectarVista(vista)===vista,'la cámara no vuelve a la recta');
  for(const [j,lote] of ejes.entries())for(let i=0;i<lote.count;i++)
    exigir(!distintas(base[j][i],matriz(lote,i)),'el eje no vuelve a su posición inicial');
}

async function personal(T,tren) {
  const d=tren.userData, cam=new T.PerspectiveCamera(54,16/9,.05,810);
  const puestos=d.vistasInteriores().filter(v=>v.id==='cabina'||v.id==='cabina-cola');
  const contar=()=>tren.children.filter(m=>m.visible && m.material?.name==='Viajeros en tren'&&!/m[oó]vil/i.test(m.name))
    .reduce((n,m)=>n+m.geometry.instanceCount,0);
  async function observar(ojo,mira,servicio,cabinaCola) {
    cam.position.fromArray(ojo);cam.lookAt(...mira);cam.updateMatrixWorld();
    d.tick(.125,{camara:cam,servicio,cabinaCola,minuto:709,velocidad:0});
    await d.viajerosListos();
    return contar();
  }
  d.ocupacion(0);
  for(const p of puestos) {
    const cola=p.id==='cabina-cola';
    const exterior=[-.55,2.95,cola?d.length+3.4:-3.4];
    exigir(await observar(exterior,p.ojo,true,cola)===1,'sin maquinista en el puesto activo');
    exigir(await observar(p.ojo,p.mira,true,cola)===0,'la figura tapa al observador de cabina');
    exigir(await observar(exterior,p.ojo,false,cola)===0,'maquinista visible fuera de servicio');
  }
  if(d.ficha.de_pie) {
    const p=d.posicionesPuertas('derecho')[0];
    d.ocupacion(.92);
    const n=await observar([4.3,p.y+1.18,p.z],[0,p.y+1.18,p.z],false,false);
    exigir(n>1,'sin viajeros en el acceso durante la hora punta');
    exigir(d.aforo().enPie>0,'sin ocupación de pie');
    d.ocupacion(0);
    exigir(contar()===0,'siguen visibles viajeros tras bajar del tren');
  }
}

async function verificar({T,trenes},modelo){
  const vistos=new Set(), guardados=[];
  const poner=async op=>{ const g=await trenes.cargarTren({modelo,...op}); exigir(g?.isGroup,'falló la carga de '+modelo); guardados.push(g); return g; };
  try{
    const g=await poner({fecha:'2026-12-31',nivel:'cerca',calidad:2});
    const d=g.userData, ficha=d.ficha;
    exigir(cerca(d.length,ficha.largo_total),'longitud '+d.length+' ≠ '+ficha.largo_total);
    exigir(ficha.formacion.length===d.count,'composición distinta de la ficha');
    for(const cotejo of ficha.exactitud||[])exigir(Math.abs(cotejo.diferencia)<.006,'dimensión '+cotejo.que+' desajustada '+cotejo.diferencia);
    if(ficha.plazas)exigir(d.asientos().length===ficha.plazas,'aforo de '+ficha.plazas+', dentro hay '+d.asientos().length+' asientos');
    const aforo=d.aforo();
    const numeros=new Set(d.asientos().map(p=>p.coche+'/'+p.plaza));
    exigir(numeros.size===aforo.plazas,'numeración de plaza duplicada');
    exigir(aforo.capacidad===(ficha.plazas||0)+(ficha.de_pie||0),'aforo total desajustado');
    for(const f of [.152,.569,1,0]){
      d.ocupacion(f);
      const actual=d.aforo();
      exigir(actual.viajeros===Math.round(actual.capacidad*f),'número de viajeros');
      exigir(actual.sentados+actual.enPie===actual.viajeros,'reparto de plazas');
      exigir(actual.sentados<=actual.plazas && actual.enPie<=actual.dePie,'sobreocupación');
      if(f===1)exigir(actual.enPie===(ficha.de_pie||0),'viajeros de pie sin colocar');
    }
    const camaras=d.vistasInteriores();
    if(ficha.vehiculos.some(v=>v.interiores)){
      for(const v of camaras){
        exigir(v.ojo.every(Number.isFinite)&&v.mira.every(Number.isFinite),'coordenada de cámara no finita');
        exigir(v.ojo[1]>.8&&v.ojo[1]<4.29&&v.ojo[2]>0&&v.ojo[2]<d.length,'cámara fuera del tren');
      }
      const cab=camaras.find(v=>v.id==='cabina'), cola=camaras.find(v=>v.id==='cabina-cola');
      exigir(cab && cab.ojo[2]>cab.mira[2],'falta cámara de cabina delantera');
      exigir(cab.viaje?.ojo[2]>cab.viaje?.mira[2]&&cab.viaje.fov<cab.fov,'falta vista del recorrido');
      if(cola)exigir(cola.viaje?.ojo[2]<cola.viaje?.mira[2],'falta vista del recorrido en cola');
      if(ficha.formacion.at(-1).girado && ficha.formacion.at(-1).vehiculo===ficha.formacion[0].vehiculo)
        exigir(cola && cola.ojo[2]<cola.mira[2] && cerca(cab.ojo[2]+cola.ojo[2],d.length),'inversión de cámara de la cola');
      if(!ficha.mercancias) {
        const principal=camaras.find(v=>v.id==='salon');
        exigir(principal?.ruta?.length>=3,'falta recorrido a pie del salón de viajeros');
        for(const v of camaras.filter(v=>v.ruta)){
          const inicial=v.ruta[v.indiceRuta];
          exigir(inicial&&inicial.ojo.every((q,i)=>cerca(q,v.ojo[i])),'origen de pasillo incorrecto');
          for(const [j,p] of v.ruta.entries()){
            exigir(p.ojo.every(Number.isFinite)&&p.mira.every(Number.isFinite),'ruta no finita');
            exigir(cerca(p.ojo[0],v.ojo[0])&&cerca(p.ojo[1],v.ojo[1])&&p.ojo[2]>0&&p.ojo[2]<d.length,'salto fuera del pasillo');
            if(j) {
              const paso=(p.ojo[2]-v.ruta[j-1].ojo[2])*Math.sign(p.mira[2]-p.ojo[2]);
              exigir(paso>.31 && paso<1.035,'paso discontinuo o invertido en '+v.id);
            }
          }
        }
        const derecha=camaras.find(v=>v.id==='ventanilla'), izquierda=camaras.find(v=>v.id==='ventanilla-izquierda');
        exigir(derecha?.ojo[0]>.4&&derecha.mira[0]>derecha.ojo[0],'ventanilla derecha fuera de posición');
        exigir(izquierda?.ojo[0]<-.4&&izquierda.mira[0]<izquierda.ojo[0],'ventanilla izquierda fuera de posición');
        for(const v of [derecha,izquierda]){
          const inicial=v.asientos?.[v.indiceAsiento];
          exigir(inicial&&numeros.has(inicial.coche+'/'+inicial.plaza),'ventanilla sin plaza asignada');
          exigir(inicial&&inicial.ojo.every((q,i)=>cerca(q,v.ojo[i])),'falta asiento inicial');
          for(const a of v.asientos){
            exigir(a.coche>=1&&a.coche<=d.count&&a.nombre,'asiento sin identificar');
            exigir(a.ojo.every(Number.isFinite)&&a.mira.every(Number.isFinite)&&a.ojo[2]>0&&a.ojo[2]<d.length,'asiento fuera de tren');
            exigir(Math.sign(a.ojo[0])===Math.sign(v.ojo[0])&&Math.abs(a.mira[0])>Math.abs(a.ojo[0]),'asiento no mira al exterior');
          }
        }
      }
      exigir(g.children.some(o=>o.name==='Instrumentos' && o.visible && o.material.map), 'falta instrumentación');
    }
    const cercaTotal=validar(g,vistos);
    if(['s103','s130'].includes(modelo)) {
      const marco=g.getObjectByName('Perfil interior de la luna');
      exigir(marco?.geometry.index.count>2400,'falta el retorno del parabrisas');
      const lateral=g.getObjectByName('Identificador lateral');
      exigir(lateral?.visible&&lateral.geometry.attributes.position.array.every(Number.isFinite),'sin numeración lateral');
      const version=lateral.material.map.version;
      d.rotular('IC 44','Gijón');
      exigir(lateral.material.map.version>version,'el rótulo lateral no sigue el destino');
    }
    const entradas=puertas(g,vistos), pantos=mecanismos(g,vistos);
    const ejes=numeroInstancias(g,/^(eje|semieje)/,'metal');
    if(ficha.ejes)exigir(ejes===ficha.ejes,'se esperaban '+ficha.ejes+' ejes y hay '+ejes);
    recorrido(T,g,vistos);
    exigir(numeroInstancias(g,/^fuelle /,'mate')===(ficha.intercirculaciones??d.count-1),'cantidad de fuelles');
    if(['s103','s253','s333','r465'].includes(modelo)) {
      const viaje=await poner({fecha:'2026-12-31',calidad:2,linea:'33',destino:'Madrid'});
      const data=viaje.userData;
      const punto=camaras.find(v=>v.id==='cabina').viaje;
      const camara=new T.PerspectiveCamera(punto.fov,1.51,.02,1800);
      camara.position.set(...punto.ojo);camara.lookAt(...punto.mira);
      for (let k=0;k<4;k++)data.tick(.22,{lluvia:true,minuto:705,camara});
      const gotas=viaje.getObjectByName('Gotas en el cristal');
      exigir(gotas?.visible && gotas.material.alphaMap && gotas.material.normalMap,'faltan gotas en el parabrisas');
      const lamina=viaje.getObjectByName('Cara interior del cristal');
      exigir(lamina?.visible && lamina.geometry===gotas.geometry,'falta el paño interior del cristal');
      const mapa=gotas.material.map, panel=mapa?.image;
      exigir(mapa?.channel===1 && gotas.geometry.attributes.uv1,'falta el canal del limpiaparabrisas');
      const agua=panel.getContext('2d').getImageData(0,0,panel.width,panel.height).data;
      let nSeco=0;
      for(let j=3;j<agua.length;j+=4) if(agua[j]<120)nSeco++;
      exigir(nSeco>40&&nSeco<panel.width*panel.height*.52,'huella del limpiaparabrisas incorrecta');
      for (let k=0;k<12;k++)data.tick(.22,{lluvia:false,minuto:706,camara});
      exigir(!gotas.visible,'no se seca la luna');
      const cuadro=viaje.getObjectByName('Instrumentos').material.map;
      const antes=cuadro.version;
      data.tick(.016,{minuto:706,camara,proxima:'Alcalá de Henares',llegada:757});
      exigir(cuadro.version>antes,'no cambia la estación del tablero');
      if(modelo==='s103') {
        const sala=camaras.find(v=>v.id==='salon');
        camara.position.set(...sala.ojo);camara.lookAt(...sala.mira);
        data.tick(.2,{minuto:815,velocidad:-12,camara});
        const monitor=viaje.getObjectByName('Información a bordo');
        exigir(monitor?.parent.visible && monitor.material.map,'falta información a bordo');
        const n=monitor.material.map.version;
        data.rotular('51','Zaragoza');
        exigir(monitor.material.map.version>n,'destino del monitor no actualizado');
        const m=monitor.material.map.version;
        data.tick(.2,{minuto:815,velocidad:-12,camara,proxima:'Calatayud',llegada:1451});
        exigir(monitor.material.map.version>m,'próxima parada del monitor no actualizada');
        const {horaLlegada}=await import('../../dist/complementos/trenes/salon.js');
        exigir(horaLlegada(1451)==='00:11 +1'&&horaLlegada(null)==='','hora de servicio nocturno incorrecta');
      }
      validar(viaje,vistos);
    }
    for (const [clave, variante] of Object.entries(ficha.variantes||{})) {
      const m = await poner({modelo:clave,fecha:'2027-01-01',nivel:'cerca',calidad:2});
      exigir(m.userData.ficha.plazas===variante.plazas,'aforo de la variante '+clave);
      exigir(m.userData.asientos().length===variante.plazas,'butacas de la variante '+clave);
      exigir(cerca(m.userData.length,d.length),'longitud de la variante '+clave);
      validar(m,vistos);
    }
    const op={fecha:'2027-01-01',calidad:1,ancho:1435};
    const m=await poner(op), md=m.userData;
    exigir(md.trackGauge===1435,'no se adapta a la vía');
    const rival={iryo:'etr1000',ouigo:'euroduplex'}[modelo];
    if(rival){
      // El mismo tren corre con los colores del competidor, que no cambian en
      // 2027, y con los de ten fe cuando lo compra el jugador.
      exigir(d.livery===modelo+'-antigua'&&md.livery===d.livery,'librea del competidor incorrecta');
      for(const [fecha,epoca] of [['2026-12-31','antigua'],['2027-01-01','nueva']]){
        const q=await poner({modelo:rival,fecha,calidad:1,nivel:'medio'});
        exigir(q.userData.livery==='ave-'+epoca,'librea de ten fe incorrecta en '+rival);
      }
    }else if(ficha.libreas.some(l=>l.endsWith('-nueva'))){
      exigir(d.livery.endsWith('antigua'),'librea de 2026 incorrecta');
      exigir(md.livery.endsWith('nueva'),'librea de 2027 incorrecta');
    }else exigir(d.livery===md.livery,'cambio inesperado de pintura');
    const camara=new T.PerspectiveCamera(50,1,.05,1500);
    for (const vista of md.vistasInteriores()) {
      const {ojo,mira,fov}=vista.viaje || vista;
      camara.position.set(...ojo);camara.lookAt(...mira);
      camara.fov=fov;camara.updateProjectionMatrix();
      md.tick(.033,{velocidad:-.5,distancia:-.0165,minuto:512,camara});
      validar(m,vistos);
    }
    md.rotular('R3','Barcelona Sants');
    camara.fov=50;camara.updateProjectionMatrix();
    camara.position.set(-5.4,1.7,-3.04);
    camara.lookAt(0,2,2);
    md.actualizar(camara);
    validar(m,vistos);
    camara.position.set(-70,4,md.length*.5);
    md.actualizar(camara);
    const medio=validar(m,vistos);
    camara.position.set(-419,4,md.length*.5);
    md.actualizar(camara);
    const lejano=validar(m,vistos);
    exigir(lejano<medio&&medio<cercaTotal,'los niveles de detalle no reducen geometría');
    if(ficha.acoplable!==false){
      const doble=trenes.crearTren({modelo,...op,coches:d.count*2,nivel:'cerca'});
      exigir(doble,'no se creó la composición desde caché');guardados.push(doble);
      exigir(doble.userData.count===2*d.count,'composición múltiple truncada');
      exigir(doble.userData.aforo().capacidad===2*aforo.capacidad,'aforo de composición múltiple');
      exigir(numeroInstancias(doble,/^fuelle /,'mate')===2*(d.count-1),'fuelles duplicados en el acople');
      exigir(numeroInstancias(doble,/^(eje|semieje)/,'metal')===2*ejes,'ejes duplicados o ausentes al acoplar');
      validar(doble,vistos);
    }
    if(ficha.mercancias)for(const coches of [2,6,25]){
      const carga=await poner({...op,coches,nivel:'cerca'});
      const d=carga.userData;
      exigir(d.count===coches,'composición de carga de longitud variable');
      const diesel=modelo==='s333';
      exigir(cerca(d.length,(diesel?22.33:18.9)+(coches-1)*19.74),'longitud con '+coches+' vehículos');
      exigir(numeroInstancias(carga,/^eje/,'metal')===coches*4+(diesel?2:0),'ejes de las plataformas');
      exigir(d.posicionesPantos().length===(diesel?0:2),'toma de corriente incorrecta');
      if(diesel) {
        const rotor=serie(carga,/^ventilador /)[0];
        exigir(rotor?.count===3,'los tres ventiladores del bloque motor');
        const antes=matriz(rotor);
        d.tick(.12,{velocidad:-5,distancia:-.6});
        exigir(distintas(antes,matriz(rotor)),'los ventiladores del motor están parados');
      }
      exigir(d.asientos().length===0,'asientos de viajeros en un tren de carga');
      for(const proporcion of [0,.5,.75,1]){
        const tablero=carga.getObjectByName('Instrumentos').material.map;
        const anteriores=d.teu.usados, antes=tablero.version;
        d.cargarContenedores(proporcion);
        if(anteriores!==d.teu.usados)exigir(tablero.version>antes,'no cambia el recuento de TEU en cabina');
        const n20=numeroInstancias(carga,/^caja-(abeto|mostaza|vino) /,'satinado');
        const n40=numeroInstancias(carga,/^caja-(teja|frigorifico|oceano) /,'satinado');
        const llenas=Math.round(proporcion*3*(coches-1));
        exigir(n20+2*n40===llenas,'carga de '+llenas+' TEU, aparecen '+(n20+2*n40));
        exigir(d.teu.usados===llenas&&d.teu.capacidad===3*(coches-1),'TEU publicados incorrectos');
      }
      validar(carga,vistos);
    }
    const simple=await poner({fecha:'2026-01-01',calidad:0,coches:Math.max(2,d.count-1)});
    validar(simple,vistos);
    if(['s103','s333','r465','s450'].includes(modelo))await personal(T,m);
    return {modelo,largo:+d.length.toFixed(3),coches:d.count,entradas,pantos,ejes,pinturas:ficha.libreas.length,cerca:cercaTotal,medio,lejano};
  }finally{for(const g of guardados){ g.userData.dispose();g.userData.dispose(); exigir(!vehiculosVisibles(g).length,'recursos activos tras liberar'); }}
}
export async function comprobar(banco,lista){
  const indice=await banco.trenes.listo;
  const ids=lista.includes('todos')?Object.keys(indice):lista;
  exigir(ids.length,'sin trenes para verificar');
  const resultados=[];
  for(const modelo of ids){
    try{resultados.push(await verificar(banco,modelo));}
    catch(e){resultados.push({modelo,error:e.message});console.error(e.stack||e);}
  }
  const trenes=banco.trenes, op={modelo:ids[0],fecha:'2026-03-16',calidad:0};
  exigir(!trenes.crearTren(op),'textura de una composición liberada aún activa');
  const reservas=await trenes.precargar([op,op]);
  exigir(reservas.every(Boolean),'error de precarga compartida');
  const primero=trenes.crearTren(op);
  exigir(primero?.isGroup,'la precarga no permite crear el tren en memoria');
  const segundo=await trenes.cargarTren(op);
  primero.userData.dispose();
  validar(segundo,new Set());
  segundo.userData.dispose();
  exigir(!trenes.crearTren(op),'quedan texturas sin liberar');
  const {estadoLectura}=await import('../../dist/complementos/trenes/malla.js');
  const lectura=estadoLectura();
  exigir(!lectura.pendientes,'quedan mallas pendientes del lector');
  if(typeof Worker==='function')exigir(lectura.completadas>=ids.length,'el banco no ha usado el lector de fondo');
  return resultados;
}
