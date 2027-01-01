import * as T from './vendor/three.js';
import {clamp} from './layout.js';
import {corridor,trackSection} from './corridor.js';
import {routeAxis,TravelClock} from './alignment.js';
import {trackShape,offsetPoles} from './line-shape.js';
import {trackWorks} from './line-works.js';
import {stationJourney} from './line-station.js';
import {landscape,countryside} from './landscape.js';
import {Cielo} from '../complementos/imagen/cielo.js';

const speeds={
  s100:300,s103:310,s104:250,s106f:330,s106v:330,s106avlo:330,s112:330,s114:250,
  s120:250,s130:250,s730:250,av2030:320,iryo:300,ouigo:300,etr1000:300,euroduplex:300,
  s253:120,s333:120,s334:200,r465:120,r599:160,r592:120,s594:160,s449:160,
  s446:100,s440:140,s450:140,s452:140,s2400:80,s2700:100,s3600:100
};
export function lineProfile(options,stock,gauge){
  const v=stock.v,top=speeds[v.model]||(v.local?120:200);
  const diesel=/^(r592|r599|s594|s33[34]|s2400|s2700)$/.test(v.model);
  const ac=!diesel&&gauge===1435;
  const dual=gauge!==1000&&!diesel||diesel&&top>160;
  const spacing=dual?(ac?4.7:4.05):0;
  const signal=Number(options.speed);
  const speed=clamp(Math.round(signal>0?signal:top*.78),1,top);
  return trackSection({...countryside(options),length:stock.length,gauge,top,ac,diesel,freight:!!v.freight,
    dual,spacing,terrace:spacing/2,wireHeight:diesel?0:gauge===1000?4.72:ac?5.3:5.48,
    speed,width:v.width,height:v.height},options.recorrido);
}

export function previewRoute(options,stock,gauge,look){
  const profile=lineProfile(options,stock,gauge);
  const axis=routeAxis(options.recorrido,profile);
  const clock=axis&&new TravelClock(axis,options,profile);
  const group=new T.Group();group.name=axis?'Recorrido de la línea':'Recorrido de muestra';
  const shape=axis&&trackShape(axis,look);
  const clear=offsetPoles();
  const line=axis?trackWorks(look,profile,axis,shape,clear):corridor(look,profile,clear);
  const land=landscape(look,profile);
  const sites=axis&&stationJourney(axis,profile,look,options,group,line);
  for(const node of land.tiles)shape?.apply(node,true);
  let sky=null,playing=false,terrain=0,tunnel=0,speed=profile.speed;
  group.add(land.group,line.group);
  const lamp=axis&&new T.SpotLight(0xffefd7,0,161,.389,.639,1.63);
  if(lamp){
    lamp.position.set(0,2.591,-.36);lamp.target.position.set(0,.162,-23);
    group.add(lamp,lamp.target);
    sites?.update(clock.s);shape.update(clock.s);line.move(clock.s);
  }
  const steps=[...new Set([40,80,120,160,200,250,300,profile.speed,profile.top])]
    .filter(n=>n<=profile.top).sort((a,b)=>a-b);
  return {
    active:false,distance:clock?.s??23,group,profile,clock,
    get playing(){return clock?.playing??playing},
    get speed(){return clock?.speed??speed},
    get velocity(){return clock?.velocity??speed},
    get km(){return clock?.km||0},
    get pk(){return this.distance*.001},
    get terrain(){return terrain},
    get tunnel(){return tunnel},
    get date(){return clock?.date},
    get minute(){return clock?.minute},
    get section(){return clock&&axis.section(Math.min(axis.end-.001,clock.s))},
    get coords(){return clock&&axis.geo(clock.s)},
    get heading(){return clock&&axis.point(clock.s).heading},
    get alignment(){return axis?.local||null},
    get station(){return sites?.current||null},
    eye(camera,range,train,aperture){
      clear.eye(camera,range);
      sites?.current?.move(clock,camera,train,aperture);
      line.cut?.(terrain===1&&range>11&&camera.position.y>3,camera,this.distance);
    },
    show(on){
      this.active=group.visible=on;
      playing=on&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
      if(clock)clock.playing=playing&&!clock.arrived;
    },
    play(){
      if(clock)return clock.play();
      return playing=!playing;
    },
    step(){
      speed=steps[(steps.indexOf(this.speed)+1)%steps.length];
      if(clock){clock.speed=speed;clock.manualSpeed=true}
      return speed;
    },
    command(name,value){
      if(name==='play')return this.play();
      if(name==='speed')return this.step();
      if(!clock)return false;
      if(name==='rate')return clock.faster();
      if(name==='seek')clock.seek(value);
      else if(name==='next'||name==='prev')clock.jump(name==='next');
      else if(name==='restart'){clock.seek(0);clock.play()}
      else return false;
      this.distance=clock.s;
      return true;
    },
    sky(active,camera,light){
      if(active){
        if(!sky){sky=new Cielo();group.add(sky.malla)}
        sky.malla.visible=true;
        sky.dia({...light,cloud:Math.max(light.cloud,.47)});
        sky.sigue(camera);
      }else if(sky)sky.malla.visible=false;
    },
    day(daylight,data){
      if(lamp)lamp.visible=true;
      sites?.current?.day(daylight,data);
      land.day(daylight,data.cloud||0);
    },
    tick(dt,camera){
      if(clock){
        const distance=clock.tick(dt);
        this.distance=clock.s;
        sites?.update(clock.s);
        const site=sites?.current;
        const z=clamp(camera.position.z,0,profile.length);
        const s=clock.s-z,run=axis.works(s);
        const stopped=site&&s>=site.entry&&s<=site.exit;
        terrain=run?.type||0;
        tunnel=terrain===1?clamp(Math.min(s-run.s,run.end-s)/13,0,1):0;
        if(stopped){
          terrain=site.under?1:0;
          tunnel=site.under?.55:0;
        }
        const reach=axis.works(clock.s+33);
        lamp.intensity=(tunnel||reach?.type===1?777:look.night?552:0);
        shape.update(clock.s);
        line.move(clock.s);land.move(clock.s,camera);
        return distance;
      }
      // Infinite track, finite integer coordinates. The train itself remains
      // close to origin, preserving its cab controls down to the millimetre.
      const distance=this.playing?this.speed*dt/3.6:0;
      this.distance=(this.distance+distance)%162000;
      line.move(this.distance);land.move(this.distance,camera);
      return distance;
    },
    dispose(){
      sites?.dispose();line.dispose?.();clear.dispose();shape?.dispose();
      if(sky){sky.malla.removeFromParent();sky.dispose();sky=null}
    }
  };
}
