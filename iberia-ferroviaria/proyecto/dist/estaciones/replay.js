// The visit never advances the player's simulation. This short local replay
// is derived from one published (or player-created) departure at a time.
// The timetable supplies the stop time where available. Speeds, acceleration,
// berths and shunting time are illustrative.
import {clamp,departureAt,upcoming,arrivalAt,upcomingArrivals} from './layout.js';

// Paradas de juego: lo justo para ver entrar, abrir, cerrar y salir sin esperas.
export function dwellTime(row,track=row.track){
  if(row.paso)return 0;
  if(row.estancia)return row.estancia.sale-row.estancia.llega;
  const local=row.type==='cer'||row.local;
  if(row.last||row.arrivalOnly)return local?1.5:track?.through?2.5:4;
  if(row.first)return local?1.5:track?.through?3:6;
  const observed=Number(row.dep)-Number(row.arrival);
  if(row.arrival!=null&&observed>0&&observed<180)return Math.min(observed,local?1:track?.through?2.5:5);
  return local?track?.through?.62:1.5:track?.through?1.75:5;
}
// A terminating service has no published departure. The time before it is
// cleared from the platform is simulated and never appears on either board.
export function clearanceAt(row,minute,stay=dwellTime(row)){
  if(row.paso)return row.at;
  if(row.estancia)return row.estancia.sale;
  if(!row.last&&!row.arrivalOnly)return departureAt(row,minute);
  return (arrivalAt(row,minute)??departureAt(row,minute))+stay;
}
// Marcha con tirón limitado: la aceleración crece poco a poco, así el tren
// arranca sin brusquedad y, leída al revés, se detiene con la misma suavidad.
function distance(t,acceleration,limit,soft){
  if(t<=soft)return acceleration*t**3/(6*soft);
  const top=limit/acceleration+soft/2,q=Math.min(t,top)-soft,v0=acceleration*soft/2;
  return acceleration*soft**2/6+v0*q+acceleration*q*q/2+limit*Math.max(0,t-top);
}
// Velocidades de entrada en agujas: 35 km/h en vías de tope y 48 km/h en las de paso.
export function approach(row,minute,stay=dwellTime(row),track=row.track){
  // El que no para mantiene su marcha: cero es el instante en que cruza el andén.
  if(row.paso)return (minute-row.at)*60*row.v*(row.sale||1);
  const t=clearanceAt(row,minute,stay)-minute;
  const local=row.type==='cer'||row.local;
  const max=track?.through?local?14:13.2:9.6;
  if(t<0)return distance(-t*60,local?.56:.34,max*1.2,local?3:5)*(track?.through?row.sale||1:1);
  if(t>stay)return distance((t-stay)*60,local?.54:.33,max,local?2.8:4.6)*(track?.through?row.entra||-1:1);
  return 0;
}
// Segundos que tarda en detenerse desde que asoma por el extremo del andén.
export const runIn=(row,track=row.track)=>{
  const local=row.type==='cer'||row.local;return local?track?.through?28:31:track?.through?43:48;
};

// Dentro de una estación el tiempo va de real a treinta veces más rápido, nunca más.
const rates=[1,2,3,5,15,30];
export class Replay {
  constructor(rows,settings,notify){
    this.departures=upcoming(rows,settings.minute,96).filter(r=>r.track);
    this.arrivals=upcomingArrivals(rows,settings.minute,96).filter(r=>r.track);
    this.rows=this.departures;
    this.base=settings.minute;this.notify=notify;
    this.active=false;this.running=false;
    this.index=0;this.rate=0;this.cursor=0;this.arrival=false;
    this.timer=0;this.last=0;this.turn=now=>this.frame(now);
  }
  get state(){
    if(!this.active)return null;
    const row=this.rows[this.index];
    const dwell=dwellTime(row);
    const when=clearanceAt(row,this.base,dwell);
    const lead=runIn(row)/60+.03;
    const start=this.arrival?when-dwell-lead:when-.3;
    const duration=this.arrival?lead+Math.min(dwell,.3):1.3;
    return {row,minute:start+duration*this.cursor,progress:this.cursor,
      duration,running:this.running,rate:rates[this.rate],arrival:this.arrival,
      phase:!row.first&&!row.last&&!row.arrivalOnly,
      count:this.rows.length,index:this.index};
  }
  sync(change){
    cancelAnimationFrame(this.timer);this.timer=0;
    this.notify(this.state,change);
    if(this.running)this.timer=requestAnimationFrame(this.turn);
  }
  select(key,arrival=false,keepList=false){
    if(!keepList)this.rows=arrival?this.arrivals:this.departures;
    if(!this.rows.length)return false;
    const i=this.rows.findIndex(row=>row.key===key);
    this.index=i<0?0:i;
    this.active=true;this.running=true;
    const row=this.rows[this.index];
    this.arrival=!!(row.last||row.arrivalOnly||arrival&&!row.first);this.cursor=0;this.last=0;
    this.sync('select');
    return true;
  }
  command(key,value){
    if(!this.active)return false;
    switch(key){
      case 'stop':
        this.dispose();this.notify(null,'stop');return true;
      case 'prev':case 'next':{
        const n=this.rows.length;
        const i=(this.index+(key==='next'?1:-1)+n)%n;
        return this.select(this.rows[i].key,this.arrival,true);
      }
      case 'phase':return this.state.phase&&this.select(this.rows[this.index].key,!this.arrival,true);
      case 'toggle':
        if(this.cursor>=1)this.cursor=0;
        this.running=!this.running;break;
      case 'reset':this.cursor=0;this.running=true;break;
      case 'rate':this.rate=(this.rate+1)%rates.length;break;
      case 'seek':
        this.cursor=clamp(Number(value)||0,0,1);this.running=false;
        break;
      default:return false;
    }
    this.last=0;
    this.sync(key);
    return true;
  }
  frame(now){
    if(!this.active||!this.running)return;
    const elapsed=clamp(now-(this.last||now),0,650);
    this.last=now;
    const duration=this.state.duration;
    this.cursor=Math.min(1,this.cursor+elapsed*rates[this.rate]/(60000*duration));
    if(this.cursor>=1)this.running=false;
    this.sync('frame');
  }
  dispose(){
    cancelAnimationFrame(this.timer);
    this.timer=0;this.active=false;this.running=false;
  }
}

const clockRates=rates;
const dayAt=(date,delta)=>{
  if(!delta)return date;
  const d=new Date(String(date).slice(0,10)+'T12:00:00Z');
  if(!Number.isFinite(d.getTime()))return date;
  d.setUTCDate(d.getUTCDate()+delta);
  return d.toISOString().slice(0,10);
};

// Minuto justo antes de que entre el próximo tren o salga uno ya estacionado.
export function nextMove(rows,minute){
  let best=Infinity;
  for(const row of rows){
    if(!row.track)continue;
    const out=clearanceAt(row,minute),at=(row.first&&!row.estancia?out-.6:out-dwellTime(row)-runIn(row)/60-.05);
    if(at>minute+.25&&at<best)best=at;
  }
  return best<minute+240?best:undefined;
}
// An independent clock for a visit. The simulation owns its own time and
// never receives a write from here. A board provider allows midnight rollover.
export class VisitClock{
  constructor(options,notify){
    this.base=options.date;this.minute=options.minute;
    this.hasProvider=typeof options.getBoard==='function';
    this.notify=notify;this.timer=0;this.last=0;this.rate=0;
    this.active=false;this.running=false;this.turn=now=>this.frame(now);
  }
  // Vuelve a la hora de la partida sin parar la estación.
  reset(options){
    this.base=options.date;this.minute=options.minute;this.running=true;this.last=0;
    this.sync('settled');return true;
  }
  get state(){
    if(!this.active)return null;
    const day=Math.floor(this.minute/1440);
    const minute=this.minute-day*1440;
    return {visit:true,date:dayAt(this.base,day),minute,running:this.running,
      rate:clockRates[this.rate],progress:minute/1440};
  }
  sync(command){
    cancelAnimationFrame(this.timer);this.timer=0;
    if(!this.hasProvider&&(this.minute<0||this.minute>=1440)){
      this.minute=clamp(this.minute,0,1439+59/60);this.running=false;
    }
    this.notify(this.state,command);
    if(this.running)this.timer=requestAnimationFrame(this.turn);
  }
  start(){
    this.running=this.active=true;this.last=0;
    this.sync('select');return true;
  }
  command(key,value){
    if(!this.active)return false;
    switch(key){
      case 'stop':this.dispose();this.notify(null,'stop');return true;
      case 'rate':this.rate=(this.rate+1)%clockRates.length;break;
      case 'prev':this.minute-=5;break;
      case 'next':this.minute=Number.isFinite(value)?value:this.minute+5;break;
      case 'toggle':this.running=!this.running;break;
      case 'seek':
        this.minute=Math.floor(this.minute/1440)*1440+clamp(Number(value)||0,0,1)*1439;
        break;
      default:return false;
    }
    this.last=0;
    this.sync(key);
    return true;
  }
  frame(now){
    if(!this.running||!this.active)return;
    const dt=clamp(now-(this.last||now),0,650);
    this.last=now;
    this.minute+=dt*clockRates[this.rate]/60000;
    this.sync('frame');
  }
  dispose(){
    cancelAnimationFrame(this.timer);
    this.timer=0;this.active=false;this.running=false;
  }
}
