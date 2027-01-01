// A qué parte de la estación pertenece una pantalla: alta velocidad, cercanías o general.
// Manda el plano (nombre del vestíbulo, control de equipajes, tornos de cercanías) y, donde
// el plano no basta, la lista de abajo: [planta, x mínima, x máxima, z mínima, z máxima, zona].
const FIJAS={
  17000:[['P1',-200,-12,-400,0,'av'],['P1',56,200,-400,0,'cer'],['N1',56,113,-400,0,'cer'],['N1',-200,-21,-400,0,'av']],
  60000:[['P1',-200,200,-400,0,'av']],
  '04040':[['P1',-60,0,100,260,'av'],['P1',-200,200,-400,400,null]],
  '03216':[['P0',-200,200,-400,400,null]],
  65000:[['P0',-200,200,-400,400,null]]
};
const CERCA=/cercan|rodali|retardi/i,ALTA=/alta velocidad/i;
export function zonaDe(layout,s){
  if(!layout?.levels)return null;
  const planta=layout.levels.filter(l=>s.y>=l.y-.3).sort((a,b)=>b.y-a.y)[0]||layout.levels[0];
  if(!planta)return null;
  const fija=FIJAS[layout.id]?.find(([n,a,b,c,d])=>n===planta.id&&s.x>=a&&s.x<=b&&s.z>=c&&s.z<=d);
  if(fija)return fija[5];
  const sala=(planta.halls||[]).find(h=>Math.abs(s.x-h.x)<h.w/2&&Math.abs(s.z-h.z)<h.d/2&&(ALTA.test(h.name)||CERCA.test(h.name)));
  if(sala)return ALTA.test(sala.name)?'av':'cer';
  let mejor=null,dm=10;
  for(const f of planta.features||[]){
    const n=f.name||'',z=f.kind==='check'||ALTA.test(n)?'av':CERCA.test(n)&&/gate|ticket/.test(f.kind)?'cer':null;
    if(!z)continue;
    const d=Math.hypot(f.x-s.x,f.z-s.z);if(d<dm){dm=d;mejor=z}
  }
  return mejor;
}
const local=r=>r.type==='cer'||!!r.local||/cercan|rodali|retardi|^C-?\d|^R-?\d|^RT-?\d/i.test(r.product||'');
const rapido=r=>/^av(e|lo|mi|ant)|ouigo|iryo|ouioui|yair|euromed|alta.velocidad/i.test(r.product||'');
// Un Alvia también embarca por la zona de alta velocidad si sale de una de sus vías.
const deAlta=r=>!local(r)&&(rapido(r)||/alvia|intercity/i.test(r.product||'')&&(r.track?.gauge===1435||r.gauge===1435));
export const esDe=(r,zona)=>zona==='cer'?local(r):zona==='av'?deAlta(r):true;
// Si la estación no tiene ningún tren de esa clase en todo el día, la pantalla es general.
export const deZona=(rows,zona)=>{
  if(!zona)return rows;
  const v=rows.filter(r=>esDe(r,zona));return v.length?v:rows;
};
export const rotuloZona=(layout,zona)=>zona==='av'?'Alta velocidad':zona==='cer'?(/^7/.test(layout?.id||'')?'Retardies':'Cercanías'):'';
