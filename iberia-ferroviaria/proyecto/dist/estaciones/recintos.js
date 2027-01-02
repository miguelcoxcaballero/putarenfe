// Initial game districts in the coordinates of the playable floor plans.
// They intentionally describe a possible arrangement for the simulation.
// Nothing here is an inventory or access map of a railway installation.
import {clamp,rad} from './layout.js';

export const MODULE_WIDTH=3.2;
export const forward=(f,u,v)=>{
  const a=rad(f.angle||0),c=Math.cos(a),s=Math.sin(a);
  return {x:f.x+c*u+s*v,z:f.z-s*u+c*v};
};

// Which side of the check row faces the boarding lounge, in plan coordinates.
// Some plans give the direction one approaches the desk from instead.
const headings={
  '71801':180,'04307':-90,'78400':90,'03410':90,'02030':180,'02003':180,
  '04040':180,'70600':90,'11014':90,'14100':90,'08004':-90,'30200':90,
  '08240':-90,'37200':90,'37300':90,'03208':-90,'60600':90,'04007':-90,
  '11511':180,'22100':90
};

// Fit the equipment to the game floor, leaving enough room for both queues
// and landings. The row width includes a separate, one-way automatic exit.
const fit={
  '17000':{x:-18.5},
  '60911':{x:-44},
  '71801':{x:40.67,z:-57.6,n:3},
  '03410':{z:-185.3},
  '04040':{x:-32.4,z:207},
  '05000':{x:16.5},
  '08004':{x:19},
  '50500':{x:-3},
  '70600':{x:-24.8},
  '11511':{z:36,x:25.5},
  '15100':{x:23},
  '14100':{x:-11.3},
  '37300':{x:-17},
  '22100':{x:-16},
  '61200':{x:10,z:-88},
  '04307':{x:40.5}
};

export function initialDistricts(layout){
  const zones=[],gates=[];
  const raw=layout.features.filter(f=>f.kind==='check');
  if(!raw.length)return {zones,gates};
  const {id}=layout;
  const zone=(level,x,z,w,d,angle=0)=>zones.push({level,x,z,w,d,angle,secure:true});
  const rect=(level,left,right,near,far)=>zone(level,(left+right)*.5,(near+far)*.5,right-left,far-near);
  // Extend past the footprint so edging is drawn only where it actually cuts
  // a walkable surface. The construction tool can repaint any part later.
  const extent=Math.max(1000,Math.abs(layout.bounds.left)+layout.bounds.w+50,
    Math.abs(layout.bounds.near)+layout.bounds.d+50);
  const all=level=>rect(level,-extent,extent,-extent,extent);
  const gate=(kind,level,x,z,angle)=>{
    const seq=gates.filter(g=>g.kind===kind&&g.level===level).length;
    gates.push({id:kind+':'+level+':'+seq,kind,level,x,z,angle,original:true});
  };
  function row({level,x,z,angle=0,w=10,n=clamp(Math.floor(w/MODULE_WIDTH)-1,1,6),side=1}){
    for(let i=0;i<=n;i++){
      const exit=i===(side===1?n:0);
      const p=forward({x,z,angle},(i-n*.5)*MODULE_WIDTH,0);
      gate(exit?'exit':'check',level,p.x,p.z,angle+(exit?180:0));
    }
  }
  for(const native of raw){
    const f={...native,angle:headings[id]??native.angle,...fit[id]};
    const {x,z,level:l,angle}=f;
    row(f);
    // Axis-aligned concourse, positive longitudinal direction towards trains.
    // On mixed floors the enclosure turns back between platforms.
    const head=(left=-extent,right=extent)=>rect(l,left,right,z,extent);
    const side=(near=-extent,far=extent)=>rect(l,angle===90?x:-extent,angle===90?extent:x,near,far);
    switch(id){
      case '60000':{
        const p=forward(f,0,extent);
        zone(l,p.x,p.z,extent*2,extent*2,angle);
        if(l==='P0'){
          rect('P2',-extent,extent,-127.6,extent);
          gate('exit','P2',70,-127.6,180);
          // Desembarco de la pasarela. El lateral público de llegadas
          // conecta con la escalera mediante dos sentidos independientes.
          rect('P2',62,69.4,-143.5,-126);
          gate('check','P2',69.4,-138,-90);
          gate('exit','P2',69.4,-133.7,90);
        }
        break;
      }
      case '17000':
        head(-extent,-7.2);
        rect('P0',-extent,-7.2,-extent,extent);
        rect('N1',-111.9,-24,-extent,extent);rect('N1',-24,extent,-extent,-116.9);
        gate('exit','N1',-111.9,-121.4,-90);
        gate('exit','N1',-15.75,-116.9,0);
        break;
      case '71801':
        rect('N1',.5,extent,-extent,extent);
        rect(l,34,47.5,-70,z);
        rect(l,3,52,-112,-67);
        break;
      case '04104':
        head();all('P1');
        rect(l,-extent,8,-extent,extent);
        break;
      case '79300': head();all('N2');all('N3');break;
      case '04307': side();all('N1');break;
      case '78400':
        rect(l,x,22,-extent,extent);
        rect(l,-30,-24,115,extent);
        rect('N1',-25,22,-extent,extent);
        row({level:'N1',x:-25,z:103,angle:90,n:1});
        gate('exit','N1',22,103,90);
        break;
      case '03216':head(-24.2,32);break;
      case '60911':head(-extent,-30.8);break;
      case '03410': side();all('P1');break;
      case '03213':
        head();all('N1');rect(l,-9,extent,-extent,extent);break;
      case '05000':head(2);break;
      case '54413':head(-38,2);break;
      case '51003':
        head(-60,8);
        rect('N1',-extent,8,-extent,extent);
        break;
      case '50500':
        head(-37,8);
        rect('N1',-extent,8,-extent,extent);
        break;
      case '02030':
        rect(l,-extent,extent,-extent,z);
        all('N1');break;
      case '02003':
        rect(l,-22,extent,-extent,z);
        rect(l,7.5,16.9,-extent,extent);
        rect('N1',-22,extent,-extent,extent);
        row({level:'N1',x:-22,z:-38,angle:90,n:1});
        break;
      case '04040':
        // Both wings have their own frontage. Keep the public transverse
        // passage and the entrances outside the boarding precincts.
        rect(l,-44,-22,135,z);
        rect(l,-23,-1,125,z-21);
        rect(l,-2,7,90,z-43);
        rect(l,-44,-22,-143,-90);
        rect(l,-23,-1,-165,-108);
        rect(l,-2,7,-187,-130);
        gate('exit',l,-38,-143,180);
        gate('exit',l,-12,-165,180);
        gate('exit',l,2.4,-187,180);
        rect('P0',-extent,7,-extent,extent);
        rect('N1',-extent,7,-extent,extent);
        gate('exit','N1',7,-42,90);
        break;
      case '74200':head(-2);break;
      case '70600':
        rect(l,x,20,-extent,extent);rect('N1',-extent,20,-extent,extent);
        gate('exit','N1',20,-130,90);
        break;
      case '11014':side();all('P1');break;
      case '14100':case '08240':case '03208':case '04007':
        side();all('N1');break;
      case '08004':side();all('P0');break;
      case '15100':
        head(13.5);
        // The second concourse uses an independent bank of controls.
        rect(l,-extent,-15,-110,extent);rect(l,-extent,-17.5,-extent,-110);
        row({level:l,x:-15,z:-71,angle:-90,n:2});
        gate('exit',l,-17.5,-185,90);
        all('N1');
        break;
      case '30200':case '60600':side();all('N1');break;
      case '37200':
        rect(l,x,34,-extent,extent);
        rect('P1',-extent,31.2,-extent,extent);
        gate('exit',l,34,-33,90);
        break;
      case '37300':case '22100':
        rect(l,x,id==='37300'?21:13,-extent,extent);
        rect('N1',-extent,id==='37300'?21:13,-extent,extent);
        gate('exit','N1',id==='37300'?21:13,id==='37300'?51:5,90);
        break;
      case '92102':head(-3.7);break;
      case '11511':
        rect(l,-25,extent,-extent,z);
        rect(l,-25,10,-extent,extent);
        rect('N1',-25,extent,-extent,extent);
        row({level:'N1',x:-25,z:20,angle:90,n:1});
        break;
      case '61200':head(-6,31);all('N1');break;
      default:{
        const p=forward(f,0,extent);
        zone(l,p.x,p.z,extent*2,extent*2,angle);
        break;
      }
    }
  }
  return {zones,gates};
}
