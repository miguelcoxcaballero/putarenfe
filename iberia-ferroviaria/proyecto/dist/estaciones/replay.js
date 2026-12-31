// The visit never advances the player's simulation. This short local replay
// is derived from one published (or player-created) departure at a time.
// The timetable supplies the stop time where available. Speeds, acceleration,
// berths and shunting time are illustrative.
import {clamp,departureAt,upcoming} from './layout.js';

export function dwellTime(row,track=row.track){
  const local=row.type==='cer'||row.local;
  const observed=Number(row.dep)-Number(row.arrival);
  if(row.arrival!=null&&observed>0&&observed<180)return observed;
  if(track?.through){
    if(observed===0)return local?.65:1.75;
    return local?3.5:9;
  }
  return local?9:32;
}
function distance(seconds,acceleration,limit){
  const ramp=Math.min(seconds,limit/acceleration);
  return acceleration*ramp*(seconds-ramp*.5);
}
export function approach(row,minute,stay=dwellTime(row),track=row.track){
  const t=departureAt(row,minute)-minute;
  const local=row.type==='cer'||row.local;
  const max=track?.through?16.67:11.11;
  if(t<0)return distance(-t*60,local?.624:.364,max);
  if(t>stay)return distance((t-stay)*60,local?.532:.309,max)*(track?.through?-1:1);
  return 0;
}

const rates=[1,3,6,12];
export class Replay {
  constructor(rows,settings,notify){
    this.rows=upcoming(rows,settings.minute,62).filter(r=>r.track);
    this.base=settings.minute;this.notify=notify;
    this.active=false;this.running=false;
    this.index=0;this.rate=1;this.cursor=0;this.arrival=false;
    this.timer=0;this.last=0;this.turn=now=>this.frame(now);
  }
  get state(){
    if(!this.active)return null;
    const row=this.rows[this.index];
    const when=departureAt(row,this.base);
    const dwell=dwellTime(row);
    const start=this.arrival?when-dwell-.52:when-.2;
    const duration=this.arrival?Math.min(.52+dwell,.776):1.172;
    return {row,minute:start+duration*this.cursor,progress:this.cursor,
      duration,running:this.running,rate:rates[this.rate],arrival:this.arrival,
      count:this.rows.length,index:this.index};
  }
  sync(change){
    cancelAnimationFrame(this.timer);this.timer=0;
    this.notify(this.state,change);
    if(this.running)this.timer=requestAnimationFrame(this.turn);
  }
  select(key,arrival=false){
    if(!this.rows.length)return false;
    const i=this.rows.findIndex(row=>row.key===key);
    this.index=i<0?0:i;
    this.active=true;this.running=true;
    this.arrival=arrival;this.cursor=0;this.last=0;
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
        return this.select(this.rows[i].key,this.arrival);
      }
      case 'phase':return this.select(this.rows[this.index].key,!this.arrival);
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
