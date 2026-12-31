// A small, station-specific floor light map. The actual footprints of the
// columns, lamps, shops and platforms provide the input. Rasterising these
// soft shadows locally keeps the section useful even without shadow maps.
import * as T from './vendor/three.js';
import {canvasOf,drawnTexture} from './materials.js';
import {rad,clamp} from './layout.js';

const surfaces=new Set(['granite','concrete','ballast','Pavimento podotáctil','floor']);
const pi=Math.PI;
const cache=new Map();
function brush(col,edge=.16){
  const key=col+'|'+edge;
  if(cache.has(key))return cache.get(key);
  const c=canvasOf(96,96),g=c.getContext('2d');
  const ramp=g.createRadialGradient(48,48,0,48,48,48);
  for(const [t,a] of [[0,1],[edge,.926],[edge+(1-edge)*.52,.343],[.965,.01],[1,0]]){
    ramp.addColorStop(t,'rgba('+col+','+a+')');
  }
  g.fillStyle=ramp;g.fillRect(0,0,96,96);
  cache.set(key,c);
  return c;
}
function dab(g,s,x,z,w,d,a,angle=0){
  if(w<=.001||d<=.001||a<=0)return;
  g.save();g.translate(x,z);
  if(angle)g.rotate(angle);
  g.globalAlpha=Math.min(1,a);
  g.drawImage(s,-w*.5,-d*.5,w,d);
  g.restore();
}
function tile(g,r,color,alpha,fade=0,margin=0){
  if(!fade){
    g.save();g.translate(r.x,r.z);g.rotate(-rad(r.angle||0));
    g.globalAlpha=alpha;g.fillStyle=color;
    g.fillRect(-r.w*.5,-r.d*.5,r.w,r.d);
    g.restore();
    return;
  }
  const n=7;
  g.save();g.translate(r.x,r.z);g.rotate(-rad(r.angle||0));
  g.globalAlpha=1-Math.pow(1-alpha,1/n);
  g.fillStyle=color;
  for(let i=0;i<n;i++){
    const shift=margin+fade*(i/(n-1)-.5);
    const w=r.w+2*shift,d=r.d+2*shift;
    if(w>0&&d>0)g.fillRect(-w*.5,-d*.5,w,d);
  }
  g.restore();
}

function collect(level,groups){
  const vertices=[],contact=[],lamps=[],obstacles=[];
  // Batches are in world coordinates. Do not copy duplicate slab bottoms or
  // roof tiles into the receiver. Holes for escalators remain unpainted.
  for(const obj of groups){
    for(const mesh of obj.children){
      if(!mesh.isMesh)continue;
      const name=mesh.material.name;
      if(mesh.isInstancedMesh){
        if(mesh.material.transparent||mesh.material.map)continue;
        const m=mesh.instanceMatrix.array;
        for(let i=0;i<mesh.count*16;i+=16){
          const x=m[i+12],y=m[i+13]-level.y,z=m[i+14];
          const h=Math.abs(m[i+1])+Math.abs(m[i+5])+Math.abs(m[i+9]);
          const lamp=name==='light';
          if(lamp?y<2.15||y>22.4:y-h*.5>.291||h<.259||y<.036)continue;
          const w=Math.hypot(m[i],m[i+2]),d=Math.hypot(m[i+8],m[i+10]);
          if(lamp){
            if(w+d<1.061||Math.min(w,d)>1.43)continue;
          }else if(w+d>61||Math.min(w,d)<.029||w*d>48)continue;
          const angle=Math.atan2(m[i+2],m[i]);
          (lamp?lamps:contact).push({x,z,w,h,d,y,angle});
          if(!lamp&&h>1.3&&w>.176&&d>.176&&w<2.8&&d<2.8){
            obstacles.push({x,z,r:Math.max(w,d)*.51,height:y+h*.5});
          }
        }
      }else if(surfaces.has(name)){
        const pos=mesh.geometry.attributes.position;
        const normals=mesh.geometry.attributes.normal;
        const idx=mesh.geometry.index;
        const n=idx?.count||pos.count;
        for(let i=0;i<n;i+=3){
          const a=idx?idx.getX(i):i;
          const y=pos.getY(a);
          if(Math.abs(y-level.y)>.94||normals.getY(a)<.986)continue;
          for(let j=0;j<3;j++){
            const k=idx?idx.getX(i+j):i+j;
            vertices.push(pos.getX(k),pos.getY(k)+.0075,pos.getZ(k));
          }
        }
      }
    }
  }
  return {vertices,contact,lamps,obstacles};
}
function ceilingWash(lights,el,level,look){
  if(!lights.length)return;
  const vertices=[],uv=[];
  for(const {x,z,y,w,d,angle} of lights){
    if(w+d<1.58||y<3.19)continue;
    const c=Math.cos(angle),s=Math.sin(angle);
    const box=[Math.max(w*1.1,w+1.481),Math.max(d*1.1,d+1.481)];
    for(const [u,v] of [[0,0],[1,0],[1,1],[1,1],[0,1],[0,0]]){
      const a=(u-.5)*box[0],b=(v-.5)*box[1];
      vertices.push(x+a*c-b*s,y+level.y-.087,z+a*s+b*c);uv.push(u,v);
    }
  }
  if(!vertices.length)return;
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  const map=drawnTexture(brush('255,228,176',.26));
  const mat=new T.MeshBasicMaterial({transparent:true,map,opacity:.115,blending:T.AdditiveBlending,
    side:T.FrontSide,depthWrite:false,toneMapped:false});
  const mesh=new T.Mesh(geo,mat);
  mesh.name='Reflejo de las luminarias';mesh.renderOrder=3;
  el.add(mesh);
  return mat;
}

export function floorLighting(layout,level,look,groups){
  const target=new T.Group();
  target.name='Luz indirecta · '+level.id;
  const {vertices,contact,lamps,obstacles}=collect(level,[groups.base,groups.rails,groups.services,groups.cover]);
  if(!vertices.length)return {target,day(){}};
  const bounds=level.bounds,width=bounds.w+6,depth=bounds.d+6,left=bounds.left-3,near=bounds.near-3;
  const density=Math.min(look.detailed?9:5,(look.detailed?2304:1536)/Math.max(width,depth),
    Math.sqrt((look.detailed?2900000:1050000)/(width*depth)));
  const u=Math.max(32,Math.ceil(width*density)),v=Math.max(32,Math.ceil(depth*density));
  const uv=[];
  for(let i=0;i<vertices.length;i+=3){
    uv.push((vertices[i]-left)/width,1-(vertices[i+2]-near)/depth);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  const layer=(name,light,quality=1)=>{
    const canvas=canvasOf(Math.ceil(u*quality),Math.ceil(v*quality));
    const g=canvas.getContext('2d');
    g.scale(canvas.width/width,canvas.height/depth);g.translate(-left,-near);
    const map=drawnTexture(canvas,look.detailed?4:2);
    const material=new T.MeshBasicMaterial({transparent:true,map,opacity:1,depthWrite:false,
      blending:light?T.AdditiveBlending:T.NormalBlending,polygonOffset:true,
      polygonOffsetFactor:-.42,polygonOffsetUnits:-.42,toneMapped:false});
    const mesh=new T.Mesh(geo,material);
    mesh.name=name;mesh.renderOrder=light?1:-1;target.add(mesh);
    return {canvas,g,material,map};
  };
  const shade=layer('Oclusión de contacto',false),pools=layer('Luz de los vestíbulos',true,.63);
  const penumbra=brush('13,23,30',.23),feet=brush('24,20,19',.39),
    warm=brush('255,211,148',.055),cold=brush('213,239,255',.092);
  const floor=shade.g,light=pools.g;

  for(const r of level.roofs){
    const tunnel=['slab','sants','atocha-cercanias'].includes(r.style);
    tile(floor,r,'#172837',tunnel?.43:.263,Math.min(11.9,r.w*.67));
    if(r.style==='atocha-av'){
      for(let x=r.x-r.w*.5+7.86;x<r.x+r.w*.5;x+=16.88){
        for(let z=r.z-r.d*.5+8.1;z<r.z+r.d*.5;z+=16.61){
          dab(light,cold,x,z,19.41,12.737,.41);
        }
      }
    }
  }
  for(const r of level.halls){
    const historic=r.style==='atocha-historic';
    tile(floor,r,'#0d2028',historic?.164:.31,Math.min(r.w,r.d,14.61));
    const stretch=Math.max(1.7,Math.min(21,Math.min(r.w,r.d)*.33));
    const angle=-rad(r.angle);
    const x=Math.cos(angle)*r.w*.41,z=Math.sin(angle)*r.w*.41;
    for(const s of [-1,1]){
      dab(light,cold,r.x+s*x,r.z+s*z,stretch,r.d*1.53,.237,angle);
      dab(floor,penumbra,r.x+s*x,r.z+s*z,stretch*.73,r.d*1.337,.148,angle);
    }
    if(historic){
      dab(light,warm,r.x,r.z,18.86,r.d*1.41,.627,angle);
      for(let i=0;i<10;i++){
        const d0=r.d*((i+.5)/10-.5);
        dab(light,cold,r.x-d0*Math.sin(angle),r.z+d0*Math.cos(angle),r.w*.96,4.867,.377,angle);
      }
    }
  }
  for(const r of level.features){
    const angle=-rad(r.angle);
    if(['garden','ticket','cafe','retail','check','lounge','info','gate'].includes(r.kind)){
      dab(floor,penumbra,r.x,r.z,r.w*1.69+2.7,r.d*1.774+2.7,.485,angle);
    }
    if(r.kind==='check'||r.kind==='retail'||r.kind==='ticket'){
      const d0=r.d*.484;
      dab(light,warm,r.x-d0*Math.sin(angle),r.z+d0*Math.cos(angle),
        r.w*1.69+2.7,r.d+6.9,.45,angle);
    }
  }
  for(const {x,z,w,h,d,angle} of contact){
    const f=Math.min(1,h*.68);
    dab(floor,penumbra,x,z,w*1.218+.84+f,d*1.218+.84+f,.274+f*.115,angle);
    dab(floor,feet,x,z,w*1.196+.492,d*1.196+.492,.65,angle);
  }
  for(const {x,z,w,d,y,angle} of lamps){
    const penumbra=clamp(y*.882,2.4,11.44);
    const weight=clamp(3.125/y,.259,.96);
    const lamp=(Math.round(x+z)%4)===0?cold:warm;
    dab(light,lamp,x,z,w*1.497+penumbra,d*1.497+penumbra,.6*weight,angle);
    if(Math.max(w,d)>3)dab(light,lamp,x,z,w*1.16+.823,d*1.16+.823,.264*weight,angle);
  }
  const wash=ceilingWash(lamps,groups.cover,level,look);
  let multiplier=1,daylight=1;
  function refresh(){
    shade.material.opacity=multiplier*(look.detailed?.657:.784)*(.86+.14*daylight);
    pools.material.opacity=multiplier*((look.detailed?.162:.193)+.272*(1-daylight));
    if(wash)wash.opacity=.123+.132*(1-daylight);
  }
  refresh();
  return {target,obstacles,
    day(n){daylight=n;refresh()},
    cover(show){multiplier=show?1:.72;refresh()}
  };
}
