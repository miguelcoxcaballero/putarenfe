// Regenerar con «node tools/red/empalmes.mjs» cuando cambien los planos,
// las vías o los apeaderos del catálogo. No hay descargas durante la partida.
import {writeFile} from 'node:fs/promises';
import {catalogo,leer,resource} from './pruebas/archivo.mjs';
import {coordinates,RAD,clamp,distance} from '../../dist/red/geo.js';
import {decode} from '../../dist/red/catalogo.js';

const [cat,ways]=await Promise.all([catalogo(),leer('red/atlas/vias.bin')]);
const bins=new Map(),key=(x,y)=>x*10000+y;
for(const [mask,,,type,shape] of ways){
  const pts=decode(shape);
  for(let i=1;i<pts.length;i++){
    const a=pts[i-1],b=pts[i];
    const v={a,b,mask,type};
    for(let x=Math.floor(Math.min(a[0],b[0])*100);x<=Math.floor(Math.max(a[0],b[0])*100);x++)
      for(let y=Math.floor(Math.min(a[1],b[1])*100);y<=Math.floor(Math.max(a[1],b[1])*100);y++){
        const k=key(x,y);
        if(!bins.has(k))bins.set(k,[]);
        bins.get(k).push(v);
      }
  }
}
function nearTrack(anchor,plan){
  const [lon,lat]=anchor,sx=111195*Math.cos(lat*RAD),sy=111195;
  const x=Math.floor(lon*100),y=Math.floor(lat*100);
  const items=[];
  for(let i=x-1;i<=x+1;i++)for(let j=y-1;j<=y+1;j++){
    for(const {a,b,mask} of bins.get(key(i,j))||[]){
      const dx=(b[0]-a[0])*sx,dy=(b[1]-a[1])*sy;
      const len=Math.hypot(dx,dy);
      if(len<2)continue;
      const t=clamp(((lon-a[0])*sx*dx+(lat-a[1])*sy*dy)/(len*len),0,1);
      const p=[a[0]+t*dx/sx,a[1]+t*dy/sy];
      const d=Math.hypot((lon-p[0])*sx,(lat-p[1])*sy);
      if(d>(plan?140:215))continue;
      let dir=(Math.atan2(dx,dy)/RAD+360)%360;
      const err=plan?Math.abs((dir-plan.bearing+450)%180-90):0;
      if(plan){
        if(err>20)continue;
        if(Math.abs((dir-plan.bearing+540)%360-180)>90)dir=(dir+180)%360;
      }
      const score=d+Math.max(0,30-len)*.36+err*2.7+Math.max(0,10-len*Math.min(t,1-t))*.25;
      items.push({score,p,mask,dir});
    }
  }
  return items.sort((a,b)=>a.score-b.score);
}
const rows={},tally={};
for(const n of [...cat.stations,...cat.terminals]){
  const plan=n.plan?.file?await leer('estaciones/planos/'+n.plan.file):null;
  const point=coordinates(n),candidate=plan?.origin?coordinates(plan.origin):point;
  const anchor=distance(candidate,point)<.55?candidate:point;
  const nearby=nearTrack(anchor,plan),list=[];
  const stationMask=plan?.tracks.reduce((m,t)=>m|(t.gauge===1000?4:t.gauge===1668?1:t.gauge===1435?2:0),0)||0;
  // En un haz mixto se distingue la vía de ancho solicitado cuando hay
  // evidencia de ella en el plano o a pocos metros de la más próxima.
  for(const g of [0,1,2,4]){
    if(g&&stationMask&&!(g&stationMask))continue;
    const c=nearby.find(it=>g?it.mask&g:!stationMask||it.mask&stationMask)||(!g?nearby[0]:null);
    if(g&&(!c||!stationMask&&c.score>nearby[0].score+40))continue;
    if(!c&&!plan)continue;
    const centre=c?.p||anchor;
    const dir=c?.dir??plan.bearing;
    const tracks=plan?.tracks.filter(t=>g===0||g===(t.gauge===1000?4:t.gauge===1668?1:2))||[];
    const stub=!!tracks.length&&tracks.every(t=>!t.through);
    const length=tracks.length?clamp(Math.round(Math.max(...tracks.map(t=>t.z1-t.z0))/2),65,225):0;
    const data=[Math.round(centre[0]*1e8),Math.round(centre[1]*1e8),Math.round(dir*1e3),c?.mask||stationMask,stub?-length:length];
    if(!list.some(row=>row.every((v,i)=>v===data[i])))list.push(data);
  }
  if(list.length)rows[n.id]=list;
  tally[list.length]=(tally[list.length]||0)+1;
}
const entries=Object.entries(rows).map(([id,line])=>'  '+JSON.stringify(id)+':'+JSON.stringify(line));
const header=`// Generado por tools/red/empalmes.mjs con los planos de estación y vías
// © colaboradores de OpenStreetMap · ODbL 1.0. Véase la atribución del atlas.
// Cada fila codifica lon/lat × 10⁸, azimut × 1000, máscara de anchos y
// semilongitud de andén en metros (negativa en vías de fondo de saco).
export const AXES={`;
await writeFile(resource('red/ejes.js'),header+'\n'+entries.join(',\n')+'\n};\n');
console.log('Estaciones y terminales por número de ejes',tally);
