// Coordinación de la carrera. La única parte que se guarda es «datos».
// Nomenclátor, índices de caminos, diccionarios de textos y capas del mapa se
// reconstruyen a demanda. Cada efecto económico se entrega una sola vez.
import {pulso,porque,buscarPueblo,VITALIDAD} from './pulso.js';
import {iniciar,progreso,verCarrera,abrirTodo} from './carrera.js';
import {NEUTRO,abiertos,historial,cuenta,recuerdos,evaluar,proponer,resolver} from './encargos.js';
import {cerrarMes as cierreDireccion,fijar,decidir,verPoliticas,dilemaAbierto} from './politicas.js';
import {mensajes} from './anden.js';
import {cerrarMes as cierreMemoria,verLogros,verAnios,legado} from './legado.js';

const fechaMes=iso=>typeof iso==='string'&&/^\d{4}-(0[1-9]|1[012])(?:-\d{2})?$/.test(iso)?iso.slice(0,7):'';
const junta=(...arrays)=>arrays.flat().filter(Boolean);
const limite=(v,a,b)=>Math.max(a,Math.min(v,b));
const capital=(v,n=1)=>Number.isFinite(v)?v:n;

function combinar(foto,region,encargo,politica,nivel){
  const cuenta=NEUTRO();
  for(const grupo in cuenta.demanda){
    cuenta.demanda[grupo]=limite(capital(encargo.demanda[grupo])*capital(politica.demanda[grupo]),.68,1.48);
  }
  // Importe exacto de las medidas. El factor de operación estimado por el
  // módulo de políticas describe los mismos costes, no se añade de nuevo.
  cuenta.costeOperacion=capital(encargo.costeOperacion);
  cuenta.fijoMes=capital(politica.costeMes,0);
  cuenta.ingresoMes=capital(politica.ingresoMes,0);
  cuenta.ritmoObra=capital(politica.ritmoObra);
  cuenta.puntualidad=capital(politica.puntualidad,0);
  cuenta.satisfaccion=limite(encargo.satisfaccion+politica.satisfaccion+nivel.satisfaccion,-14,14);
  cuenta.subvencionMes=encargo.subvencionMes+politica.subvencionMes;
  cuenta.ingresoUnico=encargo.ingresoUnico+politica.ingresoUnico+nivel.ingresoUnico;
  cuenta.co2Mes=politica.co2Mes;
  // Solo influyen los núcleos servidos. La población modelada varía lentamente
  // con las mejoras y los cierres. El resto del nomenclátor sigue en el mapa.
  for(const est of foto.estaciones||[]){
    const id=est.pueblo;
    if(!id)continue;
    const c=region.pueblos.get(String(id));
    const tasa=c?.base?c.poblacion/c.base:1;
    const multiplicador=limite(tasa*capital(politica.demandaPueblo[id])*capital(encargo.demandaPueblo[id]),.7,1.35);
    if(Math.abs(multiplicador-1)>.0001)cuenta.demandaPueblo[id]=+multiplicador.toFixed(5);
  }
  return cuenta;
}
const CAMBIOS={
  'primer-tren':['recupera el tren','La nueva oferta facilita los viajes a los núcleos cercanos.'],
  'sin-tren':['pierde conexiones','Revisa las frecuencias y los enlaces de sus habitantes.'],
  crece:['vuelve a crecer','La previsión de población para los próximos doce meses vuelve a ser positiva.'],
  'se-apaga':['vuelve a perder habitantes','La previsión de población ha cambiado de signo.']
};
function hitos(p){
  const lista=p.hitos.map(id=>p.pueblos.get(id)).filter(c=>c&&CAMBIOS[c.hito]);
  return lista.slice(0,2).map(c=>{
    const [texto,cuerpo]=CAMBIOS[c.hito];
    return {tipo:'pueblo',id:'local-'+c.codigo+'-'+p.fecha,titulo:c.nombre+' '+texto,
      texto:cuerpo,peso:1,codigo:c.codigo,lugar:[c.lon,c.lat]};
  });
}
function nuevo(datos){
  return {version:1,semilla:datos?.semilla??1,fecha:datos?.fecha||'',cierre:'',libre:!!datos?.libre,
    buzon:[],muro:[],informe:null,subida:null};
}
export class Proposito{
  constructor(datos){
    this.datos=datos?.version===1?datos:nuevo(datos);
    this.foto=null;
    this.region=null;
    this.inicio=null;
  }
  get nivel(){return this.datos.libre?14:this.datos.carrera?.nivel||0}
  get pendiente(){
    return abiertos(this.datos).filter(t=>t.fase==='oferta').length+(dilemaAbierto(this.datos)?1:0);
  }
  // Fija la red heredada antes de que el jugador cree o retire ningún tren.
  // Al reabrir una partida no vence ningún contrato ni se avanza un mes.
  abrir(foto){
    const d=this.datos;
    this.foto=foto;
    if(!d.carrera){
      d.fecha=foto.fecha;d.semilla=foto.semilla;
      this.region=pulso(d,foto);
      iniciar(d,foto,this.region);
      if(d.libre)abrirTodo(d);
      const oferta=proponer(d,foto,this.region);
      this.guardarAvisos(oferta.avisos);
      d.muro=mensajes(d,foto,this.region,5);
    }else{
      const antes=fechaMes(d.pulso?.mes)||d.cierre||fechaMes(foto.fecha);
      this.region=pulso({pulso:d.pulso},{...foto,fecha:antes+'-01'});
    }
    return this;
  }
  actualizar(foto){
    this.foto=foto;
    const d=this.datos;
    const mes=fechaMes(d.pulso?.mes)||d.cierre||fechaMes(foto.fecha);
    this.region=pulso({pulso:d.pulso},{...foto,fecha:mes+'-01'});
  }
  guardarAvisos(avisos){
    const d=this.datos;
    const lista=avisos.map(a=>({...a,fecha:a.fecha||this.foto?.fecha||d.fecha}));
    d.buzon=junta(lista,d.buzon||[]).slice(0,15);
  }
  cerrarMes(foto){
    const d=this.datos;
    const m=fechaMes(foto?.fecha);
    if(!m||m<=d.cierre)return {repetido:true,avisos:[],efectos:NEUTRO(),desbloqueos:[],mensajes:[],informeAnual:null};
    if(!this.foto)this.abrir(foto);
    d.fecha=foto.fecha;d.semilla=foto.semilla??d.semilla;
    this.foto=foto;
    const p=this.region=pulso(d,foto);
    const encargo=evaluar(d,foto,p);
    const nivel=progreso(d,foto,p,encargo);
    const oferta=proponer(d,foto,p);
    const direccion=cierreDireccion(d,foto,{nivelCarrera:this.nivel});
    const memoria=cierreMemoria(d,foto,p,encargo);
    const escritos=mensajes(d,foto,p,8,encargo);
    const efectos=combinar(foto,p,encargo.efectos,direccion.efectos,nivel.efectos);
    const avisos=junta(nivel.avisos,memoria.avisos,encargo.avisos,oferta.avisos,direccion.avisos,hitos(p))
      .sort((a,b)=>b.peso-a.peso);
    d.cierre=m;
    d.subida=nivel.subida||d.subida;
    d.informe=memoria.informeAnual||d.informe;
    d.muro=junta(escritos,d.muro).slice(0,13);
    this.guardarAvisos(avisos);
    return {repetido:false,avisos,efectos,desbloqueos:junta(encargo.desbloqueos,nivel.desbloqueos),
      subida:nivel.subida,mensajes:escritos,informeAnual:memoria.informeAnual,
      nuevos:oferta.nuevos,cumplidos:encargo.cumplidos,vencidos:encargo.vencidos,logros:memoria.logros};
  }
  dia(foto,hora=24){
    const tramo=typeof hora==='number'?Math.floor(60*hora):1440;
    const dia=foto?.fecha||this.datos.fecha;
    return {mensajes:(this.datos.muro||[]).filter(v=>v.fecha<dia||v.fecha===dia&&
      +v.hora.slice(0,2)*60+(+v.hora.slice(3,5))<=tramo),demanda:this.region?.demanda||{}};
  }
  elegir(id,opcion){
    const d=this.datos;
    const r=dilemaAbierto(d)?.id===id?decidir(d,id,opcion):resolver(d,id,opcion);
    if(r.ok)this.guardarAvisos(r.avisos);
    return r;
  }
  politica(id,nivel,foto=this.foto){
    const r=fijar(this.datos,id,nivel,{fecha:foto.fecha,foto,nivelCarrera:this.nivel});
    if(r.ok)this.guardarAvisos(r.avisos);
    return r;
  }
  carrera(foto=this.foto){return verCarrera(this.datos,foto,this.region)}
  politicas(foto=this.foto){return verPoliticas(this.datos,foto,{nivelCarrera:this.nivel})}
  logros(foto=this.foto){return verLogros(this.datos,foto,this.region)}
  balance(foto=this.foto){return legado(this.datos,foto,this.region)}
  pueblo(codigo,detalle=false){
    const c=buscarPueblo(this.region,codigo);
    if(!c)return;
    return {...c,estado:VITALIDAD[c.nivel],...(detalle?porque(this.foto,c.codigo):{})};
  }
  estado(){
    const d=this.datos;
    return {fecha:d.fecha,cierre:d.cierre,avisos:d.buzon||[],mensajes:d.muro||[],libre:d.libre,
      encargos:abiertos(d),historial:historial(d),cuenta:cuenta(d),recuerdos:recuerdos(d),dilema:dilemaAbierto(d),
      carrera:this.carrera(),subida:d.subida,pais:this.region?.pais,
      demanda:this.region?.demanda,peticiones:this.region?.peticiones,informe:d.informe,anios:verAnios(d)};
  }
  toJSON(){return this.datos}
}

export function capas(p){
  const poblacion=[],accesibilidad=[];
  for(const c of p.region?.pueblos.values()||[]){
    if(c.base<500&&!c.hito&&c.base===c.poblacion)continue;
    const base={codigo:c.codigo,lon:c.lon,lat:c.lat};
    poblacion.push({...base,cambio:c.poblacion-c.base,nivel:c.nivel});
    accesibilidad.push({...base,acceso:c.acceso});
  }
  return {poblacion,accesibilidad};
}
