// El viaje, andando. Quien se queda dentro cuando el tren sale de la estación sigue en el mismo coche,
// con los mismos mandos, mientras el paisaje pasa. En cada parada se abren las puertas y se baja andando.
import {Abordo} from './abordo.js';
import {Paths} from './paths.js';
import {Matrix4,Vector3} from './vendor/three.js';

const OJO=1.697,v=new Vector3();

export class ViajeApie{
  constructor(studio,lugar){
    const {rig,handlers,model}=studio;
    Object.assign(this,{studio,rig,handlers,lugar,inversa:new Matrix4(),mode:'walk',room:'A bordo',level:{id:'P0',name:'Andén',y:0}});
    // El tren del viaje, con los mismos datos que tiene uno de la estación.
    const item=this.item={key:'viaje',level:'P0',inScene:true,row:{product:model.stock.v.label},
      get group(){return model.train},
      get side(){return model.journey?.station?.side||null},
      get aperture(){return item.offset?0:model.aperture},
      get offset(){const c=model.journey?.clock;return c?.stop?0:30}};
    this.model={fleet:{items:[item],focusKey:null}};
    this.layout={byId:new Map([['P0',this.level]])};
    this.paths={surface:(l,x,z)=>this.suelo(x,z),closest:()=>({}),approach:()=>false};
    this.abordo=new Abordo(this);
  }
  get status(){return this.studio.status}
  planta(){}
  focus(){return false}
  get sitio(){const j=this.model.fleet.items[0].offset?null:this.studio.model.journey?.station;return j||null}
  // El andén de la parada: el mismo plano de la estación, puesto donde está ahora junto al tren.
  cuadra(){
    const s=this.sitio;
    if(s&&s!==this.anterior){
      this.anterior=s;this.caminos=new Paths(s.layout,{levels:s.layout.levels.map(level=>({level,lighting:{}}))});
      this.anden=s.layout.byId.get(s.level);
    }
    if(!s)return null;
    this.inversa.copy(s.root.matrixWorld).invert();
    this.level.y=v.set(s.x,this.anden.y,s.z).applyMatrix4(s.root.matrixWorld).y;
    return s;
  }
  dentro(x,z){v.set(x,this.level.y,z).applyMatrix4(this.inversa);return {x:v.x,z:v.z}}
  suelo(x,z){
    if(!this.sitio||!this.caminos)return null;
    const q=this.dentro(x,z);return this.caminos.surface(this.anden,q.x,q.z);
  }
  walkDelta(x,z,p){
    const s=this.sitio;if(!s||!this.caminos)return p;
    const a=this.dentro(p.x,p.z),b=this.dentro(x,z);
    const q=this.caminos.move(this.anden,b.x,b.z,{...p,x:a.x,z:a.z,y:this.anden.y+OJO});
    if(q.level&&q.level!==this.anden)return p;
    v.set(q.x,q.y,q.z).applyMatrix4(s.root.matrixWorld);return {x:v.x,y:v.y,z:v.z};
  }
  avanza(x,z,p){return this.abordo.mueve(x,z,p)||this.walkDelta(x,z,p)}
  // Coloca a quien viaja en el mismo punto del mismo coche en que iba.
  sube(){
    const {item,lugar}=this,A=this.abordo.andable(item);if(!A)return false;
    const i=Math.max(0,Math.min(A.coches.length-1,lugar?.coche??1)),c=A.coches[i];
    A.prepara((c.z0+c.z1)/2);
    const firme=(x,z)=>{for(const y of [lugar?.y??1.25,1.25,1,.7]){const s=A.pisa(x,z,y,()=>false);if(s>-9)return s}return NaN};
    let x=lugar?.x??0,z=c.z0+Math.min(c.z1-c.z0-.5,lugar?.z??(c.z1-c.z0)/2),y=firme(x,z);
    for(let d=0;!(y>-9)&&d<12;d+=.1)for(const k of [d,-d]){if(!(y>-9)){const w=c.z0+Math.max(.5,Math.min(c.z1-c.z0-.5,(lugar?.z??12)+k)),s=firme(0,w);if(s>-9){x=0;z=w;y=s}}}
    if(!(y>-9))return false;
    const e=this.abordo.en={item,x,z,y,giro:0,ojo:OJO},q={},s=this.abordo.situa(item,x,z);e.giro=s.giro;
    this.abordo.pon(q,y);this.abordo.alza=0;
    this.rig.go({x:q.x,y:q.y,z:q.z,yaw:(lugar?.yaw??0)+s.giro,tilt:lugar?.tilt??.03,range:0},{instant:true,walk:true});
    this.rig.suelto=true;return true;
  }
  tick(dt){
    const {rig,studio}=this,s=this.cuadra(),vivo=this.abordo.tick(dt);rig.suelto=true;
    rig.floor=this.level.y;
    if(this.abordo.en||!this.anterior||this.ido)return vivo;
    // Ya en el andén. Cuando se aleja del tren, o el tren va a salir, sigue en la estación de verdad.
    const clock=studio.model.journey.clock,p=rig.pose;this.fuera=(this.fuera||0)+dt;
    const t=this.abordo.enTren(this.item,p.x,p.z);
    if(s&&(clock.dwell<1.6&&!clock.arrived||clock.arrived&&this.fuera>2||!t||Math.abs(t.x)>4.2)){
      this.ido=true;clock.playing=false;
      const q=this.dentro(p.x,p.z),g=Math.atan2(s.root.matrixWorld.elements[8],s.root.matrixWorld.elements[10]);
      this.handlers.apea?.(s.stop.id,{level:s.level,x:q.x,y:this.anden.y+OJO,z:q.z,yaw:p.yaw-g,tilt:p.tilt,range:0});
    }
    return vivo;
  }
}
