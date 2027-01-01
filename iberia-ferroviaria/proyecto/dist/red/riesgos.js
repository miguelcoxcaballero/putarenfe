import {clamp} from './geo.js';
const risk=(p)=>clamp(p,0,.68);
const money=x=>Math.round(x*10)/10;
const cases={
  ground:['Geología','La excavadora encuentra roca más dura de lo previsto. Hay que cambiar las cabezas de corte.'],
  water:['Agua subterránea','Una filtración obliga a drenar y reforzar el revestimiento antes de montar la vía.'],
  deck:['Cimentación','Los sondeos de los apoyos aconsejan profundizar los pilotes del viaducto.'],
  urban:['Servicios urbanos','La obra obliga a desviar conducciones y accesos que no figuraban en el inventario inicial.'],
  prices:['Suministros','El nuevo lote de acero y cable de cobre llega con una revisión de precio.'],
  integration:['Pruebas de circulación','Las pruebas de señalización requieren otra ventana de circulación sin viajeros.']
};
// These are tunable simulation parameters, not actuarial data.
export function exposure(route,{study=false,accelerate=false}={}){
  const total=Math.max(.2,route.km);
  const relief=clamp((route.max-route.min)/1250,0,1.35);
  const underground=route.tunnels/total,bridges=route.bridges/total;
  const confidence=({native:.24,mdt05:.20,mdt02:.07})[route.survey?.level]||0;
  const survey=1-confidence*clamp((route.survey?.coverage??100)/100,0,1);
  const city=route.urban+.65*(route.urbanBore||0);
  const adjust=(study?.64:1)*(accelerate?1.32:1);
  const hazards=[
    ['urban',.09,route.land?.risk??(city>.1?.02+.54*city/total+.003*city:0),.08,4],
    ['ground',.24,.018+.17*relief+.33*underground+route.earth/(total*2.8),.16,7],
    ['water',.42,route.tunnels>.05?.046+.36*underground+.00009*route.depth:0,.18,9],
    ['deck',.53,route.bridges>.05?.03+.39*bridges+.0013*route.height:0,.14,6],
    ['prices',.68,.041+.072*Math.min(1,route.months/65),.085,2],
    ['integration',.91,.013+Math.max(0,route.speed-140)*.0004+(route.gauge==='mixto'?.035:0),.043,3]
  ].map(([kind,when,p,max,months])=>({kind,when,p:risk(p*adjust*(['water','deck','ground'].includes(kind)?survey:1)),max,months,name:cases[kind][0]}));
  const probability=1-hazards.reduce((a,b)=>a*(1-b.p),1);
  const base=money(route.cost*(1+(study?.025:0)+(accelerate?.13:0)));
  const reserve=money(base*hazards.reduce((a,b)=>a+b.p*b.max*.61,0));
  const duration=Math.max(2,Math.round(route.months*(accelerate?.76:1))+(study?2:0));
  return {base,reserve,duration,probability,hazards};
}
export function riskEvents(route,opts,random){
  const {base,hazards}=exposure(route,opts);
  return hazards.filter(h=>random()<h.p).map(h=>{
    const severity=.24+random()*.76;
    return {phase:h.when,key:h.kind,title:cases[h.kind][0],text:cases[h.kind][1],amount:money(base*h.max*severity),days:Math.round(30*h.months*severity),applied:false};
  });
}
