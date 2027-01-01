// Costes de juego en euros por m² o M€ por km de vía. La cartografía de
// ocupación no delimita parcelas ni determina su situación jurídica.
import {file,clamp} from './geo.js';

const RATE=[0,68,104,144,195,255,325,420,525,650,800,970,1180,1450,1800,2200];
const GROUP=12,GRID=500,SIDE=GROUP*GRID,PACK=GROUP*GROUP/2;
let coverage,waiting;
export function installLand(input){
  const bytes=new Uint8Array(input),r=new DataView(bytes.buffer);
  if(r.getUint32(0)!==0x54465355||r.getUint16(4,true)!==1||r.getUint16(6,true)!==SIDE)throw Error('Formato de suelo desconocido');
  const layers=new Map();
  let j=12;
  for(let n=r.getUint32(8,true);n;n--){
    const key=r.getInt16(j,true),count=r.getUint32(j+2,true);j+=6;
    if(layers.has(key)||count>GRID*GRID)throw Error('Sector de suelo no válido');
    const map=new Uint32Array(GRID*GRID);
    for(let b=0;b<count;b++){
      const index=r.getUint32(j,true);
      if(index>=map.length||map[index])throw Error('Celda de suelo no válida');
      map[index]=j+4;j+=4+PACK;
    }
    layers.set(key,map);
  }
  if(j!==bytes.length||!layers.size)throw Error('Capa urbana incompleta');
  coverage={layers,bytes};
  return layers.size;
}
export async function loadLand(){
  if(coverage)return coverage.layers.size;
  if(!waiting)waiting=(async()=>{
    const r=await fetch(file('red/atlas/suelo.bin'));
    if(!r.ok)throw Error('No se pudo leer la ocupación del suelo');
    const stream=r.body.pipeThrough(new DecompressionStream('gzip'));
    return installLand(await new Response(stream).arrayBuffer());
  })().catch(e=>{waiting=null;throw e});
  return waiting;
}
export function landPrice(lon,lat,mask=0){
  if(coverage){
    const u=Math.floor(lon/3),v=Math.floor(lat/3);
    const lookup=coverage.layers.get(v*64+32+u);
    if(lookup){
      const x=Math.floor((lon-u*3)*2000),y=SIDE-1-Math.floor((lat-v*3)*2000);
      const group=lookup[(y/GROUP|0)*GRID+(x/GROUP|0)];
      if(!group)return 0;
      const code=coverage.bytes[group+((y%GROUP)*GROUP+(x%GROUP)>>1)];
      return RATE[x&1?code>>4:code&15];
    }
  }
  return (mask&2)&&!(mask&5)?220:0;
}

const widthAt=norm=>(norm.tracks===1?13:19)+(norm.speed>200?3:0);
export function landChoice(price,norm){
  if(!(price>0))return {penalty:0,bore:false};
  const single=norm.tracks===1,w=widthAt(norm);
  // El coste de la plataforma rural y de la vía ya figura en alineacion.
  // El incremento contempla reposiciones y construcciones afectadas.
  const acquire=price*w*.001*(1.17+Math.min(.92,price*.00083))+2.15+price*.008;
  const tunnel=(single?20.2:28.5)+(single?5.4:7.6)+price*.0024;
  const mode=norm.landMode||'auto';
  const bore=mode==='tunnel'||(mode!=='acquire'&&acquire>tunnel);
  const penalty=mode==='avoid'?90+.93*acquire:bore?tunnel:acquire;
  return {penalty,bore};
}

const round=(x,n=2)=>Math.round(x*10**n)/10**n;
// Las muestras son intervalos, no puntos. Los portales se cuentan solo
// al inicio y final reales de un túnel, nunca al cruzar el borde del casco.
export function landAssessment({step,price,kind,z,rail,norm}){
  let area=0,easement=0,tempArea=0,portals=0,openCut=0,deepBore=0,surface=0,raised=0;
  let value=0,protection=0,relocation=0,hazard=0,acquiredValue=0;
  const w=widthAt(norm),single=norm.tracks===1;
  const factor=single?.72:1;
  for(let i=1;i<price.length;i++){
    const p=price[i];
    if(!(p>0))continue;
    const urban=Math.min(1,p/1000),cut=z[i]-rail[i];
    let take=0,protect=0,temp=0;
    if(kind[i]===1){
      // Se reserva subsuelo y se protegen cimentaciones. Un falso túnel
      // necesita también ocupación temporal en superficie durante la obra.
      protect=w*.88*step*1000;
      if(cut<15){
        openCut+=step;temp=(w+8)*step*1000;
        protection+=step*factor*(10+6*urban);
        hazard+=step*(.043+.045*urban);
      }else{
        deepBore+=step;
        protection+=step*factor*(5.2+2.6*urban);
        hazard+=step*(.012+.019*urban);
      }
      const ends=Number(i===1||kind[i-1]!==1)+Number(i===price.length-1||kind[i+1]!==1);
      portals+=ends;
      take=ends*32*w;temp+=ends*42*(w+6);
      protection+=ends*factor*(.65+urban*.81);
      hazard+=ends*.034;
    }else if(kind[i]===2){
      raised+=step;take=step*1000*w*.13;protect=step*1000*w*.87;temp=step*1000*(w+5);
      protection+=step*factor*(3.25+3.45*urban);hazard+=step*(.025+.055*urban);
    }else{
      surface+=step;
      // Franja de obra ampliada al crecer las tierras o el desmonte.
      take=step*1000*(w+Math.min(13,Math.abs(cut)*1.45));
      temp=step*1000*(single?6:9);
      protection+=step*(1.4+3.7*urban);
      hazard+=step*(.036+.126*urban);
    }
    // El justiprecio no se aplica al alquiler temporal completo. El
    // suplemento por construcciones y realojos depende de la densidad.
    const realestate=take*p/1e6;
    const site=realestate*(.18+.86*urban);
    value+=realestate+site+protect*p*.045/1e6+temp*p*.057/1e6;
    relocation+=site;
    area+=take;tempArea+=temp;easement+=protect;
    acquiredValue+=realestate+site;
  }
  const impact=surface+raised*.51+openCut*.74+deepBore*.2+portals*.31;
  const mutual=impact>0?clamp(.895-.079*Math.log1p(impact)-.13*relocation/(1+acquiredValue),.23,.9):1;
  const premium=.05*acquiredValue*(1-mutual);
  const baseline=(surface+raised*.13)*.52;
  const acquisition=Math.max(0,value+premium-baseline);
  const months=impact>0?Math.min(32,Math.ceil(1.32*Math.sqrt(impact)+2.35*Math.log1p(relocation*.11)+.16*portals)):0;
  const risk=impact>0?Math.min(.82,1-Math.exp(-hazard-.0043*months-.002*relocation)):0;
  return {acquisition:round(acquisition,3),protection:round(protection,3),months,risk:round(risk,4),
    area:Math.round(area),tempArea:Math.round(tempArea),easement:Math.round(easement),portals,
    openCut:round(openCut,3),deepBore:round(deepBore,3),surface:round(surface,3),raised:round(raised,3),
    mutual:round(mutual,3),premium:round(premium,3),relocation:round(relocation,3),
    source:coverage?'worldcover':'atlas'};
}
