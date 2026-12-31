// Cada menú suena a lo suyo: agujas en las líneas, pala y yunque en las obras,
// timbre y canceladora en las estaciones, aire y pestillos en los trenes, dinero
// en las finanzas, sello y lápiz en los retos y papel en la prensa.
// Una receta es una lista de [muestra, tono, retardo, nivel].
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
  // Líneas: todo lo que mueve la vía pasa por la palanca
  'new-line':[['aguja2',1],['espadin',1,.2,.6]],'edit-line':[['aguja2',1.08]],'save-line':[['aguja',1],['enclava',1,.24],['timbre',1.2,.42,.7]],'clone-line':[['aguja2',1.1],['aguja2',1.1,.17]],
  'add-stop':[['enclava',1.12]],'remove-stop':[['enclava',.8]],'move-up':[['cerrojo',1.2]],'move-down':[['cerrojo',.88]],'invert-line':[['aguja',1.1],['aguja',.92,.2]],
  'pause-line':[['cadena',.95]],'remove-line':[['espadin',.8]],'line-mode':[['aguja2',1]],'fit-line':[['plano',1.1,0,.7]],'example-line':[['aguja',1.05]],'delta-count':[['cerrojo',1.12,0,.7]],
  'freight-line':[['espadin',.88],['cadena',.9,.1,.6]],cargo:[['espadin',.9]],'reset-price':[['moneda',.92]],'export-schedule':[['recibo',1]],schedules:[['tecla',1],['tecla',1.1,.09],['tecla',.95,.17]],dispatch:[['mecanismo',1]],
  // Obras
  'build-line':[['pala',1],['yunque',1,.3]],'build-from':[['pala',1.06],['martillo',1,.24]],'approve-work':[['sello',1],['yunque',.95,.25]],project:[['plano',1.08]],projects:[['yunque',1,0,.8]],'undo-build':[['pala',.82]],'pause-work':[['martillo',.8]],develop:[['pala',1],['pala',1.1,.3]],
  // Dinero
  buy:[['monedas',1]],sell:[['billetes',1],['caja',1.05,.5]],'sign-purchase':FIRMA,sign:FIRMA,'place-order':FIRMA,loan:[['billetes',.95],['monedero',1,.6,.7]],repay:[['monedas',.92],['sello2',1,.45]],quote:[['recibo',1.05]],
  'money-tab':[['moneda',1.05]],'money-csv':[['recibo',.95]],overhaul:[['mecanismo',.92],['moneda',1,.6]],annual:[['cajon',.92],['hoja',1,.3]],'cash-station':[['monedas',1.05]],
  // Trenes Pop
  trenespop:[['madera',1.3],['madera',1.6,.09]],'pop-ver':[['foto',1.05]],'pop-fav':[['madera',1.5]],'pop-chat':[['madera',1.35],['tecla',1,.1]],'pop-oferta':[['tecla',1],['tecla',1.12,.07],['madera',1.5,.2]],'pop-acepta':[['sello2',1.1]],'pop-pagar':[['recibo',1.05]],'pop-compra':FIRMA,'pop-vende':[['billetes',1],['caja',1.05,.5]],'pop-n':[['moneda',1.1]],'pop-atras':[['madera',.95]],
  // Trenes
  'fleet-tab':[['pestillo',1.15]],'view-train':[['aire',1.1,0,.8]],model:[['foto',1],['pestillo',1,.1,.6]],'compare-fleet':[['foto',1.05],['foto',1.05,.12]],'era-train':[['foto',.95]],
  // Estaciones
  visit:[['timbre',1],['canceladora',1,.22]],'station-tab':[['canceladora',1.15]],'station-mode':[['canceladora',1.02]],'station-upgrade':[['martillo',1],['timbre',1.1,.25]],'claim-station':[['sello',1],['timbre',1,.25]],contract:[['sello',1],['hoja',1,.25]],place:[['timbre',1.12,0,.75]],
  // Retos y dirección
  'apply-policy':[['sello',.95],['libro',1,.3,.6]],answer:[['sello2',1.05]],'select-actor':[['gaveta',1.05]],boardroom:[['gaveta2',1]],commissions:[['sello2',1.1]],policies:[['libro',1.1]],achievements:[['aplauso',1]],'scenario-success':[['timbre',1],['aplauso',1,.2]],'direction-tab':[['lapiz',1.1]],'post-place':[['tecla',1],['tecla',.92,.08],['timbre',1.35,.2,.5]],'learn-line':[['libro',1.05]],
  // Prensa
  paper:[['diario',1]],article:[['pagina2',1]],read:[['pagina2',1.05]],section:[['pagina',1.08]],'news-panel':[['diario',1.05]],'story-link':[['hoja',1.1]],
  // Mapa y tiempo
  layers:[['plano',1]],layer:[['madera',1.12]],lookup:[['plano',1.12,0,.7]],tilt:[['foto',.9]],north:[['madera',1.25]],zoom:[['madera2',1.1]],jump:[['madera',1.05],['plano',1.15,.05,.5]],
  speed:[['mecanismo',1.3,0,.5]],speeds:[['interruptor',1.1]],'speed-cycle':[['interruptor',1.18]],pause:[['aire',1.25,0,.7]],calendar:[['pagina',.95]],
  // Partida
  save:[['gaveta',1],['sello2',1,.22]],saves:[['gaveta2',1.05]],load:[['gaveta2',.95],['aire',1,.35]],launch:[['aguja',1],['aire',.95,.3]],resume:[['aguja',1],['aire',.95,.3]],quick:[['aguja',1.05],['timbre',1,.35]],scenarios:[['libro',1]],scenario:[['pagina',1.05]],home:[['cadena',1,0,.7]],title:[['cadena',.92]],settings:[['interruptor',1]],help:[['libro',1.08]],credits:[['hoja',1]],sources:[['hoja',1.06]],'delete-slot':[['hoja',.75]],confirm:[['sello2',1]]
};
// Botones del visor de estaciones.
const VISITA={
  back:[['timbre',.8,0,.7]],trains:[['tecla',1],['tecla',1.12,.07],['tecla',.94,.14]],'board-departures':[['tecla',1],['tecla',1.1,.07]],'board-arrivals':[['tecla',.92],['tecla',.84,.07]],
  board:[['pestillo',1],['aire',1.1,.25]],'car-platform':[['pestillo',.85]],'car-cab':[['interruptor',1],['interruptor',.9,.12]],'car-room':[['pestillo',1.1]],'car-window':[['foto',1]],
  shot:[['foto',1]],plan:[['plano',1.05]],level:[['mecanismo',1.25,0,.6]],city:[['madera',1.05]],light:[['interruptor',1.1]],roof:[['gaveta2',1]],quality:[['interruptor',.92]],
  'replay-rate':[['interruptor',1.18]],'journey-speed':[['interruptor',1.18]],'see-row':[['timbre',1.1,0,.8]],departure:[['timbre',1.1,0,.8]],'replay-start':[['timbre',1.1,0,.8]],'new-service':[['aguja2',1],['espadin',1,.2,.6]],timetable:[['pagina',1]],dismiss:[['canceladora',.84,0,.8]]
};
// Un matiz fijo para cada botón: dos botones del mismo menú no suenan idénticos.
const matiz=k=>{let h=7;for(const c of k)h=(h*31+c.charCodeAt(0))%997;return .94+h/997*.13};
export const menuActual=g=>g.modalName?menuDe[g.modalName]||'system':menuDe[g.page?.kind]||(g.page?'goals':'map');
export function receta(g,key,visita=false){
  if(visita)return VISITA[key]||[['canceladora',matiz(key),0,.8]];
  if(key==='close-modal'||key==='close-panel'||key==='dismiss'||key==='back')return MENUS[menuActual(g)].cierra;
  if(MENUS[key])return g.page?.kind===key?MENUS[key].cierra:MENUS[key].abre;
  if(BOTONES[key])return BOTONES[key];
  const m=menuDe[key]||menuActual(g);
  return MENUS[m].boton.map(([n,t,d,v])=>[n,t*matiz(key),d,v]);
}
export class Clics{
  constructor(ctx,salida){
    this.ctx=ctx;this.salida=ctx.createGain();this.salida.gain.value=.62;this.salida.connect(salida);this.ultimo={};
    const base=new URL('sonidos/',import.meta.url);
    this.listo=Promise.all([fetch(new URL('botones.json',base)).then(r=>r.json()),fetch(new URL('botones.mp3',base)).then(r=>r.arrayBuffer()).then(b=>ctx.decodeAudioData(b))])
      .then(([i,b])=>{this.indice=i;this.audio=b}).catch(()=>{});
  }
  toca(lista){
    if(!this.audio)return;
    const t=this.ctx.currentTime;
    for(const [n,tono=1,retardo=0,nivel=1] of lista){
      const f=this.indice[n];if(!f||t+retardo-(this.ultimo[n]||-1)<.035)continue;
      this.ultimo[n]=t+retardo;
      const s=this.ctx.createBufferSource(),v=this.ctx.createGain();
      s.buffer=this.audio;s.playbackRate.value=tono*(.985+Math.random()*.03);v.gain.value=nivel;
      s.connect(v);v.connect(this.salida);s.start(t+retardo,f[0],f[1]);s.onended=()=>v.disconnect();
    }
  }
}
// Deslizadores e interruptores: el trinquete corre con el dedo.
export function escucha(g){
  let paso=0;
  document.addEventListener('input',e=>{
    if(e.target.type!=='range'||e.timeStamp-paso<70)return;
    paso=e.timeStamp;const r=e.target,q=(r.value-r.min)/(r.max-r.min||1);
    g.audio?.clic?.([[menuActual(g)==='finances'?'moneda':'madera2',.85+q*.45,0,.55]]);
  },{passive:true});
  document.addEventListener('change',e=>{
    if(e.target.type==='checkbox')g.audio?.clic?.([['interruptor',e.target.checked?1.08:.9]]);
    else if(e.target.tagName==='SELECT')g.audio?.clic?.([['pestillo',1.2,0,.7]]);
  },{passive:true});
}
