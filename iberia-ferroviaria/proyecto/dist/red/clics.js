// Cada menú suena a lo suyo: agujas en las líneas, pala y yunque en las obras,
// timbre y canceladora en las estaciones, aire y pestillos en los trenes, dinero
// en las finanzas, sello y lápiz en los retos y papel en la prensa.
// Una receta es una lista de [muestra, tono, retardo, nivel].
import {gestos} from './acciones-sonoras.js';
const MENUS={
  lines:{abre:[['aguja',1]],boton:[['cerrojo',1]],cierra:[['enclava',.86]]},
  build:{abre:[['pala',1],['martillo',1.05,.26,.7]],boton:[['martillo',1]],cierra:[['pala',.88,0,.8]]},
  stations:{abre:[['timbre',1]],boton:[['canceladora',1.08]],cierra:[['timbre',.8,0,.6]]},
  fleet:{abre:[['aire',1],['pestillo',1,.2]],boton:[['pestillo',1.1]],cierra:[['pestillo',.84]]},
  finances:{abre:[['cajon',1]],boton:[['moneda',1]],cierra:[['gaveta',.92]]},
  goals:{abre:[['libro',1]],boton:[['lapiz',1.05]],cierra:[['libro',.88]]},
  paper:{abre:[['diario',1]],boton:[['pagina',1]],cierra:[['hoja',.86]]},
  map:{abre:[['plano',1]],boton:[['madera',1]],cierra:[['madera',.82]]},
  system:{abre:[['interruptor',1]],boton:[['interruptor2',1]],cierra:[['madera2',.85]]}
};
const PAGINAS={
  lines:'lines line editor train cargo dispatch incident-train schedules journey connections combination',
  build:'build projects project infra',stations:'stations place management',fleet:'fleet model trenespop',finances:'finances',
  goals:'goals guide boardroom campaign direction commissions assignment policies measure territory request-line platform annual achievements agenda lesson',
  paper:'news paper article newspaper read',map:'layers lookup explore'
};
const menuDe={};
for(const [m,l] of Object.entries(PAGINAS))for(const k of l.split(' '))menuDe[k]=m;
const FIRMA=[['sello',1],['caja',1,.22]];
const BOTONES={
  // Edición de líneas
  'clone-line':[['aguja2',1.1],['aguja2',1.1,.17]],
  'move-up':[['cerrojo',1.2]],'move-down':[['cerrojo',.88]],'invert-line':[['aguja',1.1],['aguja',.92,.2]],
  'pause-line':[['cadena',.95]],'remove-line':[['espadin',.8]],'line-mode':[['aguja2',1]],'example-line':[['aguja',1.05]],
  'delta-count':[['cerrojo',1.12,0,.7]],
  'freight-line':[['espadin',.88],['cadena',.9,.1,.6]],cargo:[['espadin',.9]],'reset-price':[['moneda',.92]],
  // Obras
  'build-line':[['pala',1],['yunque',1,.3]],'build-from':[['pala',1.06],['martillo',1,.24]],
  'approve-work':[['sello',1],['yunque',.95,.25]],project:[['plano',1.08]],projects:[['yunque',1,0,.8]],
  'pause-work':[['martillo',.8]],develop:[['pala',1],['pala',1.1,.3]],
  // Dinero
  sell:[['billetes',1],['caja',1.05,.5]],sign:FIRMA,'place-order':FIRMA,loan:[['billetes',.95],['monedero',1,.6,.7]],
  repay:[['monedas',.92],['sello2',1,.45]],
  'money-tab':[['moneda',1.05]],annual:[['cajon',.92],['hoja',1,.3]],
  // Trenes Pop
  // Tableta: desbloqueo y aplicaciones; el resto lo elige tableta.js
  tableta:[['seguro',1.25,0,.7],['pulsador',1.45,.09,.5]],'tab-app':[],'tab-inicio':[],'tab-cierra':[],'tab-ve':[['pulsador',1.1,0,.5]],'tab-papel':[['obturador',1.05,0,.6]],'tab-capa':[['madera',1.12]],
  trenespop:[['madera',1.3],['madera',1.6,.09]],'pop-chat':[['madera',1.35],['tecla',1,.1]],'pop-acepta':[['sello2',1.1]],
  'pop-vende':[['billetes',1],['caja',1.05,.5]],
  // Estaciones
  'station-tab':[['canceladora',1.15]],contract:[['sello',1],['hoja',1,.25]],
  // Retos y dirección
  'apply-policy':[['sello',.95],['libro',1,.3,.6]],'select-actor':[['gaveta',1.05]],achievements:[['aplauso',1]],
  'scenario-success':[['timbre',1],['aplauso',1,.2]],'direction-tab':[['lapiz',1.1]],'learn-line':[['libro',1.05]],
  // Prensa
  paper:[['diario',1]],'news-panel':[['diario',1.05]],
  // Mapa y tiempo
  layers:[['plano',1]],layer:[['madera',1.12]],lookup:[['plano',1.12,0,.7]],zoom:[['madera2',1.1]],
  jump:[['madera',1.05],['plano',1.15,.05,.5]],
  speed:[['mecanismo',1.3,0,.5]],pause:[['aire',1.25,0,.7]],
  // Partida
  save:[['gaveta',1],['sello2',1,.22]],saves:[['gaveta2',1.05]],launch:[['aguja',1],['aire',.95,.3]],
  resume:[['aguja',1],['aire',.95,.3]],quick:[['aguja',1.05],['timbre',1,.35]],scenarios:[['libro',1]],
  home:[['cadena',1,0,.7]],title:[['cadena',.92]],settings:[['interruptor',1]],help:[['libro',1.08]],credits:[['hoja',1]],
  sources:[['hoja',1.06]],'delete-slot':[['hoja',.75]],confirm:[['sello2',1]],
};
// Botones del visor de estaciones.
const VISITA={
  plan:[['plano',1.05]],
  'replay-rate':[['interruptor',1.18]],'see-row':[['timbre',1.1,0,.8]],
};
// Un matiz fijo para cada botón: dos botones del mismo menú no suenan idénticos.
const matiz=k=>{let h=7;for(const c of k)h=(h*31+c.charCodeAt(0))%997;return .94+h/997*.13};
export const menuActual=g=>g.modalName?menuDe[g.modalName]||'system':menuDe[g.page?.kind]||(g.page?'goals':'map');
export function receta(g,key,visita=false,id=''){
  const nuevo=gestos(g,key,visita,id);
  if(nuevo)return nuevo;
  if(visita)return VISITA[key]||[['canceladora',matiz(key),0,.8]];
  if(key==='close-modal'||key==='close-panel'||key==='dismiss'||key==='back')return MENUS[menuActual(g)].cierra;
  if(MENUS[key])return g.page?.kind===key?MENUS[key].cierra:MENUS[key].abre;
  if(BOTONES[key])return BOTONES[key];
  const m=menuDe[key]||menuActual(g);
  return MENUS[m].boton.map(([n,t,d,v])=>[n,t*matiz(key),d,v]);
}
export class Clics{
  constructor(ctx,salida){
    this.ctx=ctx;this.salida=ctx.createGain();this.salida.gain.value=.62;this.salida.connect(salida);this.ultimo=Object.create(null);this.muestras=new Map();
    const base=new URL('sonidos/',import.meta.url);
    // Publicar cada banco en cuanto esté decodificado. Si uno falla, el otro sigue disponible.
    const recurso=async nombre=>{
      const r=await fetch(new URL(nombre,base));
      if(!r.ok)throw Error(nombre);
      return r;
    };
    const cargar=async nombre=>{
      const [indice,buffer]=await Promise.all([
        recurso(nombre+'.json').then(r=>r.json()),
        recurso(nombre+'.mp3').then(r=>r.arrayBuffer()).then(b=>ctx.decodeAudioData(b))
      ]);
      for(const [k,[inicio,duracion]] of Object.entries(indice)){
        if(inicio>=0&&duracion>0&&inicio+duracion<=buffer.duration+.001)
          this.muestras.set(k,{buffer,inicio,duracion});
      }
    };
    this.listo=Promise.allSettled(['botones','gestos'].map(cargar));
  }
  toca(lista){
    if(!this.muestras.size)return;
    const t=this.ctx.currentTime;
    for(const [n,tono=1,retardo=0,nivel=1] of lista){
      const f=this.muestras.get(n)||this.muestras.get('madera2')||this.muestras.get('teclaCorta');
      if(!f||t+retardo-(this.ultimo[n]??-1)<.035)continue;
      this.ultimo[n]=t+retardo;
      const s=this.ctx.createBufferSource(),v=this.ctx.createGain();
      s.buffer=f.buffer;s.playbackRate.value=tono*(.985+Math.random()*.03);v.gain.value=nivel;
      s.connect(v);v.connect(this.salida);s.start(t+retardo,f.inicio,f.duracion);s.onended=()=>{s.disconnect();v.disconnect()};
    }
  }
}
// Deslizadores e interruptores: el trinquete corre con el dedo.
export function escucha(g){
  const pasos=new WeakMap();
  document.addEventListener('input',e=>{
    const r=e.composedPath()[0];
    if(r?.type!=='range'||e.timeStamp-(pasos.get(r)??-Infinity)<85)return;
    pasos.set(r,e.timeStamp);
    const q=Math.max(0,Math.min(1,(+r.value-Number(r.min||0))/(Number(r.max||100)-Number(r.min||0)||1)));
    const voz=r.dataset.track==='speed'?'teclaCorta':r.matches('[data-curtain],[data-plate],.plate-slider')?'pinza':
      ({finances:'moneda',fleet:'pinza',lines:'pulsador',build:'teclaCorta'})[menuActual(g)]||'madera2';
    g.audio?.clic?.([[voz,.85+q*.45,0,.52]]);
  },{passive:true});
  document.addEventListener('change',e=>{
    if(e.target.type==='checkbox')g.audio?.clic?.([['interruptor',e.target.checked?1.08:.9]]);
    else if(e.target.tagName==='SELECT'){
      const nombre=({overlay:'inversor',landMode:'trazo',gauge:'acople',power:'conmutador'})[e.target.dataset.track]||'pestillo';
      g.audio?.clic?.([[nombre,1.12,0,.7]]);
    }
  },{passive:true});
}
