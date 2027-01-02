// Gestos grabados para la interfaz. Cada fila nombra la acción física que acompaña al control.
// [nombre de muestra, velocidad, espera en segundos, ganancia]. Se pueden superponer dos bancos.
const UNO={
  // Trazar y tramitar una línea
  'example-work':'desplegar','work-point':'pinza','add-via':'trazo','move-node':'regla','drop-node':'corte',
  'work-reverse':'inversor','work-reset':'brocha','axis-open':'regla','axis-auto':'trinquete',
  'axis-tool':'llave','axis-confirm':'seguro','axis-offset':'teclaCorta','axis-center':'pulsador',
  'review-study':'fichas','archive-study':'cierre','revise-study':'brocha','reopen-study':'desplegar','source-info':'hoja',
  'stop-refine':'cierre','structure':'testigo','fit-work':'trazo','station-work':'paso','n-tracks':'acople','land-info':'fichas',
  'order-study':'firma','contract-track':'tintero','fit-draft':'plano','undo-build':'brocha',
  // Circulaciones y horarios
  'incident-train':'aviso','line-tab':'contador','open-service':'perforar','mesh-open':'paletas','mesh-zoom':'pinza',
  'mesh-undo':'corte','mesh-step':'teclaCorta','mesh-apply':'valida','reverse-table':'inversor','board-at':'paletas',
  'trip':'junta','calendar':'reloj','schedules':'paletas','close-trip':'cierre',
  'rival-modo':'paletas','rival-rel':'perforar','route-solo':'trazo','obra-ficha':'valida','slot-vista':'lector',
  'edit-line':'trazo','deja-senda':'cierre','slot-hora':'paletas','line-hora':'contador','line-mas':'pinza','slot-pick':'perforar','slot-elige':'valida','slot-estacion':'lector','slots':'paletas','dispatch-page':'trinquete','dx-page':'hoja','time-day':'hoja','time-mas':'contador','elige-ruta':'aguja2','award-select':'ficha','award-see':'selloObra','bid-yield':'moneda','rival-pick':'enclava','lines-filter':'teclaCorta','export-schedule':'rodillo',
  'set-price':'moneda','save-fare':'ficha','connections':'enclava','follow':'conmutador','fit-line':'regla',
  // Taller, despacho, estaciones, agenda y periódico
  'pop-oferta':'rodillo','pop-fav':'ficha','pop-ver':'obturador','pop-atras':'pulsador','fleet-tab':'seguro',
  'car-tab':'acople','view-train':'airePuerta','era-train':'obturador','pop-pagar':'recibo',
  'stations-tab':'perforar','station-mode':'lector','board':'paletas','agenda':'fichas','assignment':'pinza',
  'request-line':'trazo','campaign':'desplegar','measure':'perforar','commissions':'selloObra','policies':'fichas',
  'open-letter':'corte','read':'brocha','story-link':'corte','answer':'selloObra','post-place':'rodillo',
  'quote':'rodillo','cash-station':'ficha','money-csv':'perforar','north':'llave','tilt':'inversor',
  'speed-cycle':'conmutador','fit-all':'desplegar','speeds':'seguro','load':'palanca','section':'brocha','scenario':'trazo'
};
const DOS={
  'new-line':[['palanca',1],['aguja2',1.03,.15,.6]],
  'save-line':[['perforar',1],['anden',1,.15,.77]],
  'add-stop':[['pinza',1],['valida',1.17,.085,.38]],
  'remove-stop':[['corte',.86],['llave',.92,.1,.51]],
  'mesh-auto':[['rodillo',1.65,0,.72],['valida',1.18,.41,.69]],
  'refine':[['regla',1.16],['trazo',1.07,.15,.76]],
  'finish-work':[['acople',1],['campanilla',1,.25,.71]],
  'bid-match':[['ficha',1.1],['ficha',1.25,.11,.8]],
  'advance-public':[['billetes',1.1,0,.6],['anden',1.08,.3,.6]],
  'hacer':[['regla',1.1,0,.6],['campanilla',1.12,.07,.55]],
  'first-line':[['aguja2',1],['anden',1.05,.18,.6]],
  'skip':[['fichas',1.44,0,.71],['contador',1.6,.01,.58]],
  'compare-fleet':[['obturador',1],['pestana',1.15,.095,.64]],
  'model':[['cierre',1.03],['airePuerta',1.25,.04,.48]],
  'buy':[['ficha',1.04],['moneda',.95,.11,.73]],
  'sign-purchase':[['firma',1.45],['caja',1.26,.39,.62]],
  'pop-compra':[['monedero',1.23,0,.7],['caja',1.14,.28,.7],['valida',1.19,.55,.49]],
  'overhaul':[['encaje',1],['llave',1.15,.355,.71]],
  'visit':[['lector',1],['airePuerta',1.1,.10,.7]],
  'place':[['paso',1],['timbre',1.17,.08,.56]],
  'station-upgrade':[['encaje',1.1],['valida',1.23,.38,.55]],
  'claim-station':[['tintero',1],['campanilla',1,.22,.52]],
  'dispatch':[['pulsador',.97],['paletas',1.75,.08,.49]],
  'article':[['pinza',.98,0,.5],['pagina',1.16,.025,.78]],
  'boardroom':[['tintero',.84],['gaveta2',1.21,.16,.56]],
  // Dinero, tratos y prensa
  'loan':[['firma',1.5,0,.7],['billetes',1.02,.42,.9],['monedero',1.05,.95,.6]],
  'repay':[['monedas',1.08,0,.85],['sello2',1.02,.55,.8]],
  'credit-step':[['trinquete',1.7,0,.45]],
  'credit-mode':[['conmutador',1.06,0,.7]],
  'sell':[['billetes',1.06],['monedas',1.1,.5,.7]],
  'pop-vende':[['firma',1.5,0,.7],['caja',1.1,.4,.8]],
  'pop-acepta':[['taco',1.1,0,.9],['campanilla',1.3,.16,.5]],
  'pop-chat':[['madera2',1.75,0,.8],['madera2',2.1,.1,.6]],
  'pop-fav':[['roble',.74,0,.9],['roble',.66,.15,.65]],
  'fleet-use':[['llave',1.05],['palanca',1.05,.12,.8]],
  'paper':[['diario',1.05],['pagina',1.12,.5,.5]],
  'read':[['hoja',1.14,0,.9],['pagina2',1.04,.24,.5]],
  'section':[['pagina2',1.12,0,.8]]
};
const FICHAS={
  'alt':{0:'enclava',1:'palanca',2:'contador',3:'inversor'},
  'work-tab':{path:'desplegar',details:'regla',cost:'rodillo'},
  'edit-tab':{route:'pinza',time:'contador',train:'acople'},
  'dispatch-action':{crew:'encaje',care:'valida',carry:'contador'},
  'dispatch-tab':{open:'aviso',all:'reloj',log:'fichas'},
  'line-tab':{detail:'lector',times:'paletas',numbers:'contador'},
  'money-tab':{today:'ficha',reports:'recibo',loans:'billetes',ledger:'fichas'},
  'fleet-tab':{mine:'pestillo',orders:'fichas'},
  'station-tab':{plans:'desplegar',served:'lector',manage:'valida'},
  'pop-ya':{'':'reloj',1:'maleta'}
};
const HERRAMIENTA={
  wall:'roble',window:'vidrio',door:'pestillo',tile:'ficha',stone:'taco',wood:'madera',
  seat:'pulsador',planter:'paso',board:'teclaCorta',clock:'contador',dispenser:'moneda',bin:'cierre',rope:'pinza',
  secure:'valida',public:'llave',check:'lector',exit:'airePuerta',
  undo:'brocha',redo:'trazo',apply:'selloObra',discard:'corte',move:'pinza',erase:'brocha',rotate:'conmutador',
  'Distribución':'regla','Acabados':'fichas','Equipamiento':'encaje','Servicios':'lector','Accesos':'aviso'
};
const MONTAJE={
  wall:'taco',window:'vidrio',door:'cierre',tile:'vidrio',stone:'roble',wood:'taco',
  seat:'encaje',planter:'roble',board:'paletas',clock:'reloj',dispenser:'acople',bin:'testigo',rope:'seguro',
  secure:'lector',public:'paso',check:'valida',exit:'airePuerta',erase:'brocha',move:'taco',fail:'aviso'
};
const VISITA={
  editor:'desplegar',roof:'pestana',light:'conmutador',board:'lector','board-departures':'paletas',
  'board-arrivals':'valida',trains:'rodillo','car-platform':'paso','car-cab':'palanca','car-window':'vidrio',
  'car-room':'airePuerta',shot:'obturador',city:'testigo',quality:'llave',timetable:'fichas','replay-start':'anden',
  'journey-speed':'trinquete','new-service':'acople',departure:'anden',dismiss:'cierre',back:'pulsador'
};
const una=(n,v=1,g=1)=>n?[[n,v,0,g]]:null;
const busca=(obj,id)=>Object.hasOwn(obj,id)?obj[id]:undefined;
const nivel=id=>Number(String(id).match(/-?\d+/)?.[0]||0);
export function gestos(g,key,visita,id=''){
  if(visita){
    if(key==='level'){
      const altura=nivel(id),arriba=altura-nivel(g.viewer?.api?.status?.level?.id);
      return [['pulsador',1,0,.65],['campanilla',Math.max(.74,Math.min(1.38,1+altura*.07+Math.sign(arriba)*.09)),.068,.43]];
    }
    if(key==='tool')return una(busca(HERRAMIENTA,id),1,.76);
    if(key==='place-piece')return una(busca(MONTAJE,id)||'roble',1,.82);
    return una(busca(VISITA,key),1,.83);
  }
  if(key==='confirm'){
    if(g.confirmSound==='study')return [['pinza',1.1,0,.72],['selloObra',1,.065,.94]];
    if(g.confirmSound==='works')return [['firma',1.44,0,.85],['sello',.95,.39,.8]];
  }
  if(key==='structure'){
    const w=g.work;
    const r=g.page?.kind==='build'?w?.routes?.[w?.chosen]||w?.candidate:g.s?.jobs?.find(j=>j.id===g.page?.id)?.route;
    const tramo=r?.structures?.[Number(id)];
    if(tramo?.type===1)return [['testigo',.89,0,.8],['cierre',.79,.16,.51]];
    if(tramo?.type===2)return [['junta',1.18,0,.76],['acople',1.32,.095,.46]];
  }
  // Cuanto más deprisa corre el tiempo, más agudo suena el mecanismo. Parar suelta el aire.
  if(key==='speed'){const v=Number(id)||0;return v?[['trinquete',.86+Math.min(5,v)*.12,0,.62],['conmutador',.92+Math.min(5,v)*.1,.05,.4]]:una('airePuerta',.9,.6)}
  if(key==='design-at')return una('conmutador',.83+Math.max(0,Math.min(350,Number(id)||0))*.0013,.83);
  if(key==='pop-n')return una('ficha',Number(id)>0?1.12:.9,.8);
  if(key==='plate-mode'){
    const modo=String(id).split('|').at(-1);
    return modo==='pair'?una('pestana',1.22):una('airePuerta',1.37,.7);
  }
  const variantes=busca(FICHAS,key),voz=variantes&&busca(variantes,id);
  if(voz)return una(voz,1,.91);
  return busca(DOS,key)||una(busca(UNO,key));
}
