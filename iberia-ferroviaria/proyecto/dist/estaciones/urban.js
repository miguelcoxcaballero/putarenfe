// The city is a single plane. A paper map and a larger-scale paving plan
// share the same OSM coordinates. Their transition depends on eye distance.
import {curvaActiva} from './curva.js';
import * as T from './vendor/three.js';
import {canvasOf,drawnTexture} from './materials.js';
import {seeded,clamp,rad} from './layout.js';
import {ascensorCalle,detallesBoca,tipoBoca} from './bocas.js';
import {Batch,footprint,tone} from './geometry.js';

import {streetLevel,trench,excavation,surfacePlan,contour} from './subsuelo.js';
export {streetLevel};
const palette={
  paper:'#e3e3da', water:'#91bbc1',waterEdge:'#75aab2',
  park:'#b2c4ac', green:'#93af98', building:'#c5c6bf', outline:'#acafa8', building2:'#cdd0c7',
  road:'#fdfbf4', roadLine:'#bfbeb1', roadCenter:'#e7dcc8', path:'#f5f2ea',
  rail:'#b5ac9f', ballast:'#d5cfc4', line:'#948e83',grid:'#c2bbac'
};
const streetScale={
  motorway:13, trunk:12, primary:10.5, secondary:8.5, tertiary:7.5,
  residential:5.7, unclassified:5.1, living_street:4.7, pedestrian:4,
  cycleway:2.4, footway:2, service:3.5, path:1.75, steps:2.25
};
function project(c,center,extent,w,h){
  c.translate(w*.5,h*.5);
  c.scale(w/extent.w,h/extent.d);
  c.translate(-center.x,-center.z);
  c.lineCap=c.lineJoin='round';
}
function streetsOf(roads){
  return roads.map(o=>({path:way(o.points||o),w:streetScale[String(o.type).replace(/_link$/,'')]||5,
    walk:/^(path|footway|pedestrian|steps|cycleway)$/.test(o.type)})).sort((a,b)=>a.w-b.w);
}
function extent(pts,xy){
  let x0=Infinity,z0=Infinity,x1=-Infinity,z1=-Infinity;
  for(const [x,z] of pts){x0=Math.min(x,x0);x1=Math.max(x,x1);z0=Math.min(z,z0);z1=Math.max(z,z1)}
  if(xy)return {x0,z0,x1,z1};
  return Math.max(x1-x0,z1-z0);
}
function way(pts,close=false) {
  const path=new Path2D();
  for(let i=0;i<pts.length;i++){
    const [x,z]=pts[i];
    if(!i)path.moveTo(x,z);else path.lineTo(x,z);
  }
  if(close)path.closePath();
  return path;
}
export function paperSpan(layout){
  const {w,d}=layout.bounds;
  return Math.max(layout.district?.image.width||layout.districtReady?3670:1550,Math.max(w,d)*2.65);
}
export function cartography(layout,span,detailed,n=detailed?4096:2048,canvas=canvasOf(n,n)){
  const c=canvas.getContext('2d',{alpha:false,willReadFrequently:n<2048});
  const center=layout.bounds, random=seeded(layout.id+'-cartografía');
  const {roads=[],blocks=[],parks=[],water=[],rails=[]}=layout.urban;
  const p=palette;
  c.fillStyle=p.paper;c.fillRect(0,0,n,n);
  c.save();
  project(c,center,{w:span,d:span},n,n);
  // Mantener la precisión de las calles y portales en el núcleo y
  // prolongar la red viaria más allá del recorte de los edificios.
  const area=layout.district;
  if(area?.image.width){
    const edge=area.span*.5;
    c.save();c.globalAlpha=.91;
    c.drawImage(area.image,-edge,-edge,area.span,area.span);
    const inner=clamp(Math.max(center.w,center.d)*.44,180,368);
    const fade=c.createRadialGradient(center.x,center.z,inner*.67,center.x,center.z,inner*1.52);
    fade.addColorStop(0,p.paper);fade.addColorStop(1,'#e3e3da00');c.fillStyle=fade;
    c.globalAlpha=1;c.fillRect(center.x-span*.5,center.z-span*.5,span,span);
    c.restore();
  }
  function stroke(path,col,w,a=1){
    c.globalAlpha=a;c.strokeStyle=col;c.lineWidth=w;c.stroke(path);c.globalAlpha=1;
  }
  function fill(path,col,a=1){
    c.globalAlpha=a;c.fillStyle=col;c.fill(path);c.globalAlpha=1;
  }
  function grid(){
    c.save();c.translate(center.x,center.z);
    const line=new Path2D(), marks=new Path2D();
    for(let i=-Math.floor(span/100)*50;i<span*.5;i+=50){
      line.moveTo(i,-span*.5);line.lineTo(i,span*.5);
      line.moveTo(-span*.5,i);line.lineTo(span*.5,i);
      if(i%100===0)for(let j=-Math.floor(span/200)*100;j<span*.5;j+=100){
        marks.moveTo(i-1.6,j);marks.lineTo(i+1.6,j);marks.moveTo(i,j-1.6);marks.lineTo(i,j+1.6);
      }
    }
    stroke(line,p.grid,.4,roads.length?.17:.31);
    stroke(marks,p.line,.74,roads.length?.39:.52);
    c.restore();
  }
  grid();
  for(const a of parks){
    const points=a.points||a;
    if(points.length<3)continue;
    const poly=way(points,true);
    fill(poly,p.park);stroke(poly,p.green,.46);
    c.save();c.clip(poly);
    const {x0,z0,x1,z1}=extent(points,true);
    const count=Math.min(2500,Math.floor((x1-x0)*(z1-z0)/90));
    const crowns=new Path2D();
    for(let j=0;j<count;j++){
      const x=x0+(x1-x0)*random(),z=z0+(z1-z0)*random(),r=.7+random()*2;
      crowns.moveTo(x+r,z);crowns.arc(x,z,r,0,Math.PI*2);
    }
    fill(crowns,p.green,.55); c.restore();
  }
  for(const a of water){
    const pts=a.points||a;
    if(pts.length<2)continue;
    const path=way(pts,true);
    fill(path,p.water);stroke(path,p.waterEdge,.6);
    c.save();c.clip(path);
    stroke(path,'#e1ece9',3,.63);
    c.restore();
  }
  const streets=streetsOf(roads);
  for(const {path,w} of streets)if(w>3)stroke(path,p.roadLine,w+1,.75);
  for(const {path,w} of streets)stroke(path,w>3?p.road:p.path,w,.99);
  for(const {path,w} of streets)if(w>=8)stroke(path,p.roadCenter,1.05);
  const empty=!blocks.length&&!roads.length;
  for(const a of blocks){
    const pts=a.points||a;if(pts.length<3)continue;
    const b=way(pts,true);
    c.save();c.translate(.75,1.05);fill(b,'#9b9483',.21);c.restore();
    fill(b,random()>.5?p.building:p.building2,.97);
    stroke(b,p.outline,.4);
  }
  const lines=rails.map(o=>way(o.points||o));
  if(layout.playa){
    c.lineCap=c.lineJoin='round';
    const v=(layout.playa.v||[]).filter(v=>!v.b).map(({p})=>{const q=[];for(let i=0;i<p.length;i+=2)q.push([p[i]/10,p[i+1]/10]);return way(q)});
    for(const [ancho,color] of [[15,'#c9c3b4'],[11,'#aaa392']])for(const path of v)stroke(path,color,ancho);
    c.lineCap='butt';
  }
  for(const track of lines)stroke(track,p.ballast,3.8,.7);
  for(const track of lines){
    stroke(track,p.rail,1.25);
    stroke(track,p.paper,.55);
    c.setLineDash([.38,1.2]);stroke(track,p.line,2.1,.65);c.setLineDash([]);
  }
  // Fade at the edge of the OSM data, so clipping is invisible even at a
  // grazing camera angle. Beyond this the table is a warm neutral background.
  const inside=clamp(Math.max(center.w,center.d)*.5+130,240,span*.38);
  const vignette=c.createRadialGradient(center.x,center.z,inside*.69,center.x,center.z,span*.49);
  vignette.addColorStop(0,'rgba(234,231,222,0)');vignette.addColorStop(.55,'rgba(234,231,222,.41)');
  vignette.addColorStop(1,p.paper);
  c.fillStyle=vignette;
  c.fillRect(center.x-span*.5,center.z-span*.5,span,span);
  // A cut-paper edge under the building gives a feeling of scale, yet costs no
  // extra geometry. The urban painting deliberately never occludes a rail.
  for(const r of [...layout.halls,...layout.roofs,...layout.platforms]){
    if(r.y<streetLevel(layout))continue;
    c.save();c.translate(r.x,r.z);c.rotate(-rad(r.angle||0));
    const s=empty?.68:.88;
    // Soft edges pin the footprint to the map when directional shadows
    // are unavailable. Broader buildings cast a slightly longer shade.
    const shade=clamp((r.h||.7)*.36,.71,6.53);
    for(let i=8;i>0;i--){
      const gap=shade*i/8;
      c.fillStyle='rgba(35,40,41,.043)';
      c.fillRect(-r.w*.5-gap*.67,-r.d*.5-gap*1.1,r.w+2*gap,r.d+2*gap);
    }
    c.fillStyle='rgba(81,70,53,.13)';
    c.fillRect(-r.w*.5-1.2,-r.d*.5-1.2,r.w+2.4,r.d+2.4);
    c.fillStyle='#cec9bf';c.globalAlpha=s;
    c.fillRect(-r.w*.5-.52,-r.d*.5-.52,r.w+1.04,r.d+1.04);
    c.restore();
  }
  c.restore();
  return canvas;
}

// At street level the map becomes a matte relief drawing. Keep it two
// dimensional, even at entrances. Kerbs and road markings are paint, with
// their widths expressed in metres to suit a pedestrian or aerial camera.
function paving(layout,detailed,alongLine=false){
  const {roads=[],blocks=[],parks=[],water=[],rails=[]}=layout.urban;
  const b=layout.bounds,extent={w:b.w+460,d:b.d+460};
  const density=Math.min(alongLine?1.83:detailed?4.65:2.86,
    (alongLine?1536:detailed?4096:2304)/Math.max(extent.w,extent.d));
  const w=Math.ceil(extent.w*density),h=Math.ceil(extent.d*density);
  const cv=canvasOf(w,h),c=cv.getContext('2d',{alpha:false});
  c.fillStyle='#9f9e98';c.fillRect(0,0,w,h);
  project(c,b,extent,w,h);
  function line(path,color,size,alpha=1){
    c.strokeStyle=color;c.lineWidth=size;c.globalAlpha=alpha;c.stroke(path);c.globalAlpha=1;
  }
  function polygon(poly,color,edge){
    const path=way(poly.points||poly,true);
    c.fillStyle=color;c.fill(path);
    if(edge)line(path,edge,.49);
  }
  for(const a of parks)polygon(a,'#748871','#697961');
  for(const a of water)polygon(a,'#4e787d','#6d9294');
  for(const a of blocks)polygon(a,'#818581','#666c69');
  const streets=streetsOf(roads);
  for(const s of streets)line(s.path,s.walk?'#8a8b81':'#777873',s.w+1.18,.75);
  for(const s of streets)line(s.path,'#c7c5b9',s.w+.56,.94);
  for(const {path,w,walk} of streets){
    if(walk){line(path,'#aeada3',w);continue}
    line(path,'#595d60',w);
    line(path,'#42464a',w-.478);
    line(path,'#4c5153',w-.946);
  }
  c.lineCap='butt';
  for(const {path,w} of streets){
    if(w<6.9)continue;
    c.setLineDash([3.43,4.87]);line(path,'#f9f8ee',.215,.83);
    c.setLineDash([]);
  }
  if(layout.playa){
    c.lineCap='round';
    const v=(layout.playa.v||[]).filter(v=>!v.b).map(({p})=>{const q=[];for(let i=0;i<p.length;i+=2)q.push([p[i]/10,p[i+1]/10]);return way(q)});
    for(const [ancho,color] of [[14,'#6d685d'],[10,'#5d584f']])for(const path of v)line(path,color,ancho);
    c.lineCap='butt';
  }else for(const a of rails){
    const path=way(a.points||a);
    line(path,'#756d64',3.3,.89);line(path,'#4c4a49',1.72,.92);
    line(path,'#716960',1.34);c.setLineDash([.25,.39]);line(path,'#514f4c',2.52,.72);c.setLineDash([]);
  }
  for(const r of [...layout.halls,...layout.roofs,...layout.platforms]){
    if(r.y<streetLevel(layout))continue;
    c.save();c.translate(r.x,r.z);c.rotate(-rad(r.angle||0));
    const shade=clamp((r.h||.7)*.32,.9,6.53);
    for(let i=8;i>0;i--){
      const gap=shade*i/8;
      c.fillStyle='rgba(33,38,44,.066)';
      c.fillRect(-r.w*.5-gap*.67,-r.d*.5-gap*1.1,r.w+2*gap,r.d+2*gap);
    }
    c.restore();
  }
  if(layout.id==='60000'){
    const nave=layout.halls.find(a=>a.style==='atocha-historic');
    if(nave){
      c.save();c.translate(nave.x,nave.z);c.rotate(-rad(nave.angle||0));
      for(const s of [-1,1]){
        c.save();c.scale(s,1);
        const path=way([[6.65,-146],[22,-142],[35,-133],[41.45,-121],[44,-108],[35,-111],[20,-116],[6.65,-118]],true);
        c.fillStyle='#667960';c.fill(path);line(path,'#c4c0af',.582);
        line(way([[7.1,-145.9],[7.1,-118.4]]),'#51574e',.4,.74);
        c.restore();
      }
      c.restore();
    }
  }
  const map=drawnTexture(cv,detailed?12:5);
  return {map,extent};
}

// Reuse the same georeferenced streets seen in a station visit. Sink the
// outermost shoulders below the landscape instead of leaving the map on a
// floating rectangular base when looking out of a side window.
export function passingMap(layout,y){
  if(!(layout.urban?.roads?.length||layout.urban?.blocks?.length))return null;
  const {map,extent}=paving(layout,false,true);
  const surface=new T.PlaneGeometry(extent.w,extent.d,24,32);
  const pos=surface.getAttribute('position');
  for(let i=0;i<pos.count;i++){
    const edge=Math.min(extent.w*.5-Math.abs(pos.getX(i)),extent.d*.5-Math.abs(pos.getY(i)));
    if(edge<37)pos.setZ(i,-15*(1-Math.max(0,edge)/37));
  }
  surface.computeVertexNormals();
  const mesh=new T.Mesh(surface,new T.MeshStandardNodeMaterial({map,roughness:.92}));
  mesh.name='Calles de acceso · OpenStreetMap';
  mesh.rotation.x=-Math.PI*.5;mesh.position.set(layout.bounds.x,y,layout.bounds.z);
  mesh.receiveShadow=false;
  return mesh;
}

function cityMaterial(layout,look,span){
  // Dos planos de 4096 ocupan 160 MB de vídeo: en pantallas táctiles basta la mitad de lado.
  const fine=look.detailed&&!globalThis.matchMedia?.('(pointer:coarse)').matches;
  const paper=drawnTexture(cartography(layout,span,fine),look.detailed?8:4);
  if(layout.districtReady){
    let active=true;
    paper.addEventListener('dispose',()=>{active=false});
    layout.districtReady.then(ready=>{
      if(!ready||!active||look.disposed)return;
      const finish=()=>{
        if(!active||look.disposed||!layout.district?.image.width)return;
        cartography(layout,span,fine,paper.image.width,paper.image);
        paper.needsUpdate=true;look.invalidate();
      };
      if(globalThis.requestIdleCallback)requestIdleCallback(finish,{timeout:850});
      else requestAnimationFrame(finish);
    });
  }
  if(!look.textures)return new T.MeshStandardMaterial({roughness:1,metalness:0,map:paper});
  const {map:urban,extent}=paving(layout,fine);
  const S=T.TSL,material=new T.MeshStandardNodeMaterial({roughness:1,metalness:0,map:paper});
  const wet=S.uniform(0),uv=S.uv(),scale=S.vec2(span/extent.w,span/extent.d);
  const metric=uv.sub(.5).mul(scale).add(.5);
  const road=S.texture(urban,metric).rgb;
  const close=S.smoothstep(42,182,S.distance(S.cameraPosition,S.positionWorld)).oneMinus();
  const edge=S.smoothstep(.415,.5,S.max(metric.x.sub(.5).abs(),metric.y.sub(.5).abs())).oneMinus();
  const blend=close.mul(edge);
  const ground=S.texture(paper,uv).rgb;
  const stoneWeight=S.uniform(0);
  // Use a single repeating survey of cast concrete on the pedestrian areas.
  // Its joints are in station metres and do not stretch with map extent.
  const tex=new T.TextureLoader().load(new URL('./textures/concrete_tiles_02_diff_1k.jpg',import.meta.url).href,
    t=>{if(look.disposed){t.dispose();return}stoneWeight.value=.97;look.invalidate()},undefined,()=>{stoneWeight.value=0});
  tex.wrapS=tex.wrapT=T.RepeatWrapping;
  tex.anisotropy=12;
  const detail=S.texture(tex,S.positionWorld.xz.mul(S.vec2(.287,-.287))).rgb;
  const threshold=S.smoothstep(.066,.227,road.r);
  const stone=detail.mul(2.61).clamp(.24,1.67);
  const relief=S.mix(S.vec3(1),stone,stoneWeight.mul(threshold.mul(.82).add(.18)));
  const street=road.mul(relief).mul(S.float(1).sub(wet.mul(.27)));
  material.colorNode=S.mix(ground,street,blend);
  material.roughnessNode=S.mix(1,S.float(.89).sub(wet.mul(.51)),blend);
  material.userData.wet=wet;material.userData.texturas=[urban];
  material.addEventListener('dispose',()=>{urban.dispose();tex.dispose()});
  return material;
}

// The surveyed Atocha pack ends at the landing on the Carlos V forecourt.
// The last 24 m to the paper street plan are a scenic transition. All work
// stays within the station forecourt. There is no model of the city beyond.
function forecourt(layout,look,base){
  const hall=layout.halls.find(a=>a.style==='atocha-historic');
  if(!hall)return null;
  const b=new Batch(look,'Acceso de Carlos V · rasante aproximada');
  const z0=-123.18,z1=-146.9,w=6.17,h0=1.139,h1=base+.031;
  const dx=(x,z)=>[x,h0+(h1-h0)*(z-z0)/(z1-z0),z];
  const random=seeded('Atocha · parterre');
  footprint(b,hall,()=>{
    b.panel([dx(-w,z0),dx(w,z0),dx(w,z1),dx(-w,z1)],
      look.textures?tone(0xfffaf0,look.detailed?1.69:2.13):0xbbb5ab,'granite');
    for(let i=1;i<12;i++){
      const z=z0+(z1-z0)*i/12;
      const q=dx(0,z);
      b.box(0,q[1]+.006,z,w*2,.011,.078,0x6a6b69,'stone',0,-.091);
    }
    for(const s of [-1,1]){
      const side=s*w;
      const a=dx(side,z0),d=dx(side,z1);
      b.panel([a,d,[side,base,z1],[side,base,z0]],0x90725e,'brick');
      b.beam(a,d,.226,.139,0xa9a699,'concrete');
      const edge=p=>[p[0],p[1]+.973,p[2]];
      b.tube(edge(a),edge(d),.032,0x656d6e,'steel');
      for(let i=0;i<14;i++){
        const q=dx(side,z0+(z1-z0)*i/13);
        b.tube(q,edge(q),.028,0x596165,'steel');
      }
      const stations=[
        [z1,7.15,base+.048],[z1+4.8,20.7,base+.28],[-134,30,base+.584],
        [-126,39.7,base+.91],[-117.91,31.8,base+.89]
      ];
      for(let i=1;i<stations.length;i++){
        const section=([z,x,h])=>{
          const inner=dx((w+.153)*s,Math.min(z0,z));
          inner[1]-=.087;
          return [inner,[x*s,h,z],[x*s,base+.003,z]];
        };
        const [l,r,c]=section(stations[i-1]),[L,R,C]=section(stations[i]);
        const grass=look.textures?tone(0xefffdf,look.detailed?1.74:2.27):0x718758;
        const uv=pts=>pts.map(([x,,z])=>[x,z]);
        b.panel([L,R,r],grass,'turf',uv([L,R,r]));
        b.panel([L,r,l],grass,'turf',uv([L,r,l]));
        b.panel([r,R,C,c],0x8c8781,'concrete');
        b.beam(r,R,.27,.25,0xafaba3,'stone');
        const n=Math.ceil(Math.hypot(R[0]-r[0],R[2]-r[2])/.78);
        for(let j=0;j<n;j++){
          const t=j/n;
          const x=r[0]+(R[0]-r[0])*t-s*.83,y=r[1]+(R[1]-r[1])*t,z=r[2]+(R[2]-r[2])*t;
          const tint=[0x708457,0x7f9057,0x879a61,0x728650][Math.floor(random()*4)];
          b.ball(x,y+.146,z,1.71,.89+random()*.17,1.43,tint,'leaf','lowball',random()*2);
        }
      }
    }
  });
  return b.finish();
}

// Con la estación en curva, la franja donde hay huecos se dobla con ella y el resto del mapa pintado
// queda en su sitio: un cuadrado con el hueco exacto de esa franja, triangulado por orejas.
function pavimentoCurvo(curva,span,cx,cz,holes){
  const dentro=holes.filter(h=>Math.abs((h[0]+h[1])/2-cx)<span/2&&Math.abs((h[2]+h[3])/2-cz)<span/2);
  const x0=Math.min(...dentro.map(h=>h[0]))-.6,x1=Math.max(...dentro.map(h=>h[1]))+.6,z0=Math.min(...dentro.map(h=>h[2]))-.6,z1=Math.max(...dentro.map(h=>h[3]))+.6;
  const xs=[...new Set([x0,x1,...dentro.flatMap(h=>[h[0],h[1]])])].sort((a,b)=>a-b),zs=[z0];
  for(const z of [...new Set([z1,...dentro.flatMap(h=>[h[2],h[3]])])].sort((a,b)=>a-b)){
    const a=zs.at(-1),n=Math.ceil((z-a)/curva.tramo);for(let i=1;i<=n;i++)zs.push(a+(z-a)*i/n);
  }
  const p=[],uv=[],index=[],q={};
  const pon=(x,y)=>{p.push(x,y,0);uv.push(x/span+.5,y/span+.5);return p.length/3-1};
  for(const z of zs)for(const x of xs){curva.va(x,z,q);pon(q.x-cx,cz-q.z)}
  for(let j=1;j<zs.length;j++)for(let i=1;i<xs.length;i++){
    const x=(xs[i]+xs[i-1])/2,z=(zs[j]+zs[j-1])/2;
    if(dentro.some(h=>x>h[0]&&x<h[1]&&z>h[2]&&z<h[3]))continue;
    const a=(j-1)*xs.length+i-1,b=a+1,c=a+xs.length,e=c+1;index.push(a,c,b,b,c,e);
  }
  // Borde de la franja, en sentido horario visto desde arriba: es el hueco del cuadrado.
  const w=xs.length,n=zs.length,borde=[];
  for(let j=0;j<n;j++)borde.push(j*w+w-1);
  for(let i=w-2;i>=0;i--)borde.push((n-1)*w+i);
  for(let j=n-2;j>=0;j--)borde.push(j*w);
  for(let i=1;i<w-1;i++)borde.push(i);
  const X=i=>p[i*3],Y=i=>p[i*3+1],area=l=>{let s=0;for(let i=0;i<l.length;i++){const a=l[i],b=l[(i+1)%l.length];s+=X(a)*Y(b)-X(b)*Y(a)}return s};
  if(area(borde)>0)borde.reverse();
  const s=span/2,marco=[pon(-s,-s),pon(s,-s),pon(s,s),pon(-s,s)];
  // Puente desde el punto más a la derecha hasta el lado derecho del marco.
  let m=0;for(let i=1;i<borde.length;i++)if(X(borde[i])>X(borde[m]))m=i;
  const k=pon(s,Y(borde[m])),l=[marco[0],marco[1],k,...borde.slice(m),...borde.slice(0,m+1),k,marco[2],marco[3]];
  const giro=(a,b,c)=>(X(b)-X(a))*(Y(c)-Y(a))-(Y(b)-Y(a))*(X(c)-X(a));
  let i=0,vueltas=0;
  while(l.length>3&&vueltas<=l.length){
    const t=l.length,a=l[(i+t-1)%t],b=l[i%t],c=l[(i+1)%t];
    if(giro(a,b,c)>1e-9&&!l.some(o=>o!==a&&o!==b&&o!==c&&!(X(o)===X(a)&&Y(o)===Y(a)||X(o)===X(c)&&Y(o)===Y(c))&&giro(a,b,o)>=0&&giro(b,c,o)>=0&&giro(c,a,o)>=0)){
      index.push(a,b,c);l.splice(i%t,1);vueltas=0;i=(i+1)%l.length;
    }else if(Math.abs(giro(a,b,c))<=1e-9){l.splice(i%t,1);vueltas=0;i%=l.length}
    else{i=(i+1)%t;vueltas++}
  }
  if(l.length===3)index.push(...l);
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(index);g.computeVertexNormals();
  return g;
}
function pavement(span,cx,cz,holes){
  const curva=curvaActiva();if(curva&&holes.length)return pavimentoCurvo(curva,span,cx,cz,holes);
  const inside=(v,c)=>Math.abs(v-c)<span*.5;
  const xs=[...new Set([cx-span*.5,...holes.flatMap(h=>[h[0],h[1]]).filter(v=>inside(v,cx)),cx+span*.5])].sort((a,b)=>a-b);
  const zs=[...new Set([cz-span*.5,...holes.flatMap(h=>[h[2],h[3]]).filter(v=>inside(v,cz)),cz+span*.5])].sort((a,b)=>a-b);
  const p=[],uv=[],index=[];
  for(const z of zs)for(const x of xs){
    p.push(x-cx,cz-z,0);uv.push((x-cx)/span+.5,(cz-z)/span+.5);
  }
  for(let j=1;j<zs.length;j++)for(let i=1;i<xs.length;i++){
    const x=(xs[i]+xs[i-1])*.5,z=(zs[j]+zs[j-1])*.5;
    if(holes.some(h=>x>h[0]&&x<h[1]&&z>h[2]&&z<h[3]))continue;
    const a=(j-1)*xs.length+i-1,b=a+1,c=a+xs.length,e=c+1;
    index.push(a,c,b,b,c,e);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(index);g.computeVertexNormals();
  return g;
}

export function buildTable(layout,look,building) {
  const {x,z,w,d}=layout.bounds;
  const span=paperSpan(layout);
  const {street,holes,cuts,portals}=surfacePlan(layout),base=street;

  const plane=new T.Mesh(pavement(span,x,z,holes),cityMaterial(layout,look,span));
  plane.rotation.x=-Math.PI*.5;plane.position.set(x,base,z);
  plane.name='Entorno cartográfico · OpenStreetMap';
  plane.receiveShadow=true;
  // Keep the entire inner square open. Two overlapping kilometre-wide
  // planes compete for the same depth at oblique angles on mobile.
  const ring=new T.BufferGeometry();
  const vertices=[],indices=[];
  for(const a of [.5,4])for(const [i,j] of [[-1,1],[1,1],[1,-1],[-1,-1]])
    vertices.push(i*span*a,0,j*span*a);
  for(let i=0;i<4;i++){
    const j=(i+1)%4;
    indices.push(i,i+4,j+4,i,j+4,j);
  }
  ring.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  ring.setIndex(indices);ring.computeVertexNormals();
  const surround=new T.Mesh(ring,new T.MeshStandardMaterial({color:palette.paper,roughness:1,metalness:0}));
  surround.position.set(x,base,z);
  const group=new T.Group();
  group.name='Ciudad en planta';
  group.userData.wet=plane.material.userData.wet;
  group.add(plane,surround);
  group.userData.street=street;
  group.userData.cut=null;
  const surface=new Batch(look,'Accesos a nivel de calle');
  for(const p of portals)streetEntrance(surface,p,layout);
  for(const [x0,x1,z0,z1,y] of cuts){
    const h=street-y,cx=(x0+x1)*.5,cz=(z0+z1)*.5;
    surface.floor(cx,y,cz,x1-x0,z1-z0,0x928d81,'ballast');
    for(const s of [-1,1]){
      const x=cx+s*((x1-x0)*.5+.2);
      surface.box(x,y+h*.5+.12,cz,.4,h+.24,z1-z0,0xb9b3a6,'concrete');
      surface.box(x,street+1.12,cz,.072,.076,z1-z0,0x3c5355,'steel');
      for(let z=z0;z<=z1;z+=2.2)surface.box(x,street+.64,z,.06,1.02,.06,0x3c5355,'steel');
    }
  }
  const access=surface.finish();access.userData.curva=true;group.add(access);
  // Solo cambia la abertura del plano. El mapa y los bloques mantienen su
  // posición y UV, también al seleccionar un segundo o tercer sótano.
  const sections=new Map();
  for(const level of layout.levels){
    if(level.y>=street-.3)continue;
    const extent=excavation(level),q=new T.Group();
    const sheet=new T.Mesh(pavement(span,x,z,extent),plane.material);
    sheet.position.copy(plane.position);sheet.rotation.copy(plane.rotation);sheet.receiveShadow=true;
    q.name='Sección constructiva · '+level.name;
    const muros=lining(look,level,extent,street);muros.userData.curva=true;q.add(sheet,muros);
    q.visible=false;group.add(q);sections.set(level.id,q);
  }
  group.userData.section=(level,cut)=>{
    const id=cut&&sections.has(level?.id)?level.id:null;
    if(id===group.userData.cut)return;
    group.userData.cut=id;
    plane.visible=access.visible=!id;
    for(const [key,q] of sections)q.visible=key===id;
  };
  if(layout.id==='60000'&&building?.levels.get('P0')?.base){
    const plaza=forecourt(layout,look,base);
    if(plaza){plaza.userData.curva=true;group.add(plaza)}
  }
  return group;
}

export function streetEntrance(b,p,layout){
  footprint(b,p,()=>{
    if(p.lift)return ascensorCalle(b,p);
    const style=tipoBoca(layout,p);
    const {w,d,drop}=p,n=Math.ceil(drop/.17),run=(d-1.2)/n;
    for(let i=0;i<n;i++){
      const y=-drop*(1-i/n),z=-d/2+run*(i+.5);
      b.box(0,y-.09,z,w,.18,run+.008,0xbcb7aa,'concrete');
      b.box(0,y+.006,z-run*.42,w,.012,.042,0x726f65,'steel');
    }
    b.floor(0,0,d/2-.6,w,1.21,0xcac7ba,'concrete');
    b.floor(0,.012,d/2-.97,w-.2,.29,0xe6b64e,'paint');
    // Trasdós y desembarco. Desde la calle se ve el acceso al vestíbulo
    // aunque la geometría del nivel inferior esté descargada u oculta.
    b.box(0,-drop/2+.065,-d/2-.072,w+.12,drop+.13,.15,0x939789,'concrete');
    b.box(0,1.17-drop,-d/2+.009,w-.5,2.34,.04,0x344447,'paint');
    b.box(0,2.31-drop,-d/2+.052,w-.31,.057,.12,0xffedcd,'light');
    for(let i=1;i<drop/.58;i++)b.box(0,-i*.58,-d/2+.014,w,.012,.02,0x666d69,'paint');
    b.box(0,-drop*.51,d/2-.57,w,drop,1.13,0x888d89,'concrete');
    for(const s of [-1,1]){
      const x=s*(w/2+.065);
      b.box(x,-drop/2+.14,0,.2,drop+.28,d,0x898c8b,'concrete');
      b.box(x-s*.11,-.22,0,.048,.095,d-.14,0xffedcd,'light');
      b.tube([x-s*.19,.87-drop,-d/2],[x-s*.19,.87,d/2-1.2],.04,0x858d90);
    }
    detallesBoca(b,p,layout,style);
  });
}
function lining(look,level,rects,street){
  const {floor,edges}=contour(rects),base=level.y-1.052;
  const b=new Batch(look,'Muros pantalla · '+level.id);
  for(const [a,c,n,f] of floor)b.floor((a+c)/2,base,(n+f)/2,c-a,f-n,0x837c74,'cutBed');
  for(const [x,z,u,v,side] of edges){
    const len=Math.hypot(u-x,v-z);if(len<.002)continue;
    const h=street-base;
    b.at((x+u)/2,base,(z+v)/2,x===u?Math.PI*.5*side:side>0?0:Math.PI,()=>{
      b.wall(0,h/2,0,len,h,0x9a9c9b,'cutConcrete');
      b.wall(0,.29,.012,len,.58,0x545e62,'cutConcrete');
      b.wall(0,h-.23,.013,len,.46,0x3e5057,'paint');
      b.wall(0,h-.058,.022,len,.073,0xc6975b,'steel');
      b.floor(0,h+.025,-.18,len,.39,0x425057);
      for(let q=1.5;q<len;q+=3)b.wall(q-len/2,h/2,.009,.033,h-.9,0x666766);
      if(len>6&&h>3.5){
        const n=Math.max(1,Math.floor(len/6.5));
        for(let i=0;i<n;i++){
          const x=len*((i+.5)/n-.5),y=Math.min(3.9,h-.83);
          b.wall(x,y,.021,2.52,.184,0x293d45,'flat');
          b.wall(x,y,.027,2.34,.071,0xf8ebc9,'light');
        }
      }
      if(len>12)b.sign(0,h-.244,.035,3.4,.318,level.id+'    '+level.y.toFixed(2).replace('.',',')+' m',0,{bg:'#36494e',fg:'#fbf6ed'});
    });
  }
  return b.finish();
}
