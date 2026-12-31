import * as T from './vendor/three.js';
import {clamp} from './layout.js';
import {corridor} from './corridor.js';
import {landscape,countryside} from './landscape.js';
import {Cielo} from '../complementos/imagen/cielo.js';

const speeds={
  s100:300,s103:310,s104:250,s106f:330,s106v:330,s106avlo:330,s112:330,s114:250,
  s120:250,s130:250,s730:250,av2030:320,iryo:300,ouigo:300,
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
  return {...countryside(options),length:stock.length,gauge,top,ac,diesel,
    dual,spacing,terrace:spacing/2,wireHeight:diesel?0:gauge===1000?4.72:ac?5.3:5.48,
    speed,width:v.width,height:v.height};
}

export function previewRoute(options,stock,gauge,look){
  const profile=lineProfile(options,stock,gauge);
  const group=new T.Group();group.name='Recorrido de muestra';
  const line=corridor(look,profile);
  const land=landscape(look,profile);
  let sky=null;
  group.add(land.group,line.group);
  const steps=[...new Set([40,80,120,160,200,250,300,profile.speed,profile.top])]
    .filter(n=>n<=profile.top).sort((a,b)=>a-b);
  return {
    active:false,playing:false,speed:profile.speed,distance:23,group,profile,
    show(on){
      this.active=group.visible=on;
      this.playing=on&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
    },
    play(){
      this.playing=!this.playing;
      return this.playing;
    },
    step(){
      this.speed=steps[(steps.indexOf(this.speed)+1)%steps.length];
      return this.speed;
    },
    sky(active,camera,light){
      if(active){
        if(!sky){sky=new Cielo();group.add(sky.malla)}
        sky.malla.visible=true;
        sky.dia({...light,cloud:Math.max(light.cloud,.47)});
        sky.sigue(camera);
      }else if(sky)sky.malla.visible=false;
    },
    day(daylight,data){land.day(daylight,data.cloud||0)},
    tick(dt,camera){
      // Infinite track, finite integer coordinates. The train itself remains
      // close to origin, preserving its cab controls down to the millimetre.
      const distance=this.playing?this.speed*dt/3.6:0;
      this.distance=(this.distance+distance)%162000;
      line.move(this.distance);land.move(this.distance,camera);
      return distance;
    },
    dispose(){if(sky){sky.malla.removeFromParent();sky.dispose();sky=null}}
  };
}
