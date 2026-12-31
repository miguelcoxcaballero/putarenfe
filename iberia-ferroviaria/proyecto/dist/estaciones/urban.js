// The context is cartography, not a second, invented model of the city.
// All features go into a single horizontal, lit texture, including tram/rail
// approaches and the white space separating the model from the map.
import * as T from './vendor/three.js';
import {canvasOf,drawnTexture} from './materials.js';
import {seeded,clamp,rad} from './layout.js';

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
export function cartography(layout,span,detailed){
  const n=detailed?4096:2048;
  const canvas=canvasOf(n,n);
  const c=canvas.getContext('2d',{alpha:false});
  const center=layout.bounds, random=seeded(layout.id+'-cartografía');
  const {roads=[],blocks=[],parks=[],water=[],rails=[]}=layout.urban;
  const p=palette;
  c.fillStyle=p.paper;c.fillRect(0,0,n,n);
  c.save();
  c.translate(n*.5,n*.5);
  c.scale(n/span,n/span);
  c.translate(-center.x,-center.z);
  c.lineCap=c.lineJoin='round';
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
  const streets=roads.map(o=>({path:way(o.points||o),w:streetScale[String(o.type).replace(/_link$/,'')]||5}))
    .sort((a,b)=>a.w-b.w);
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

export function buildTable(layout,look) {
  const {x,z,w,d}=layout.bounds;
  const span=Math.max(1550,Math.max(w,d)*2.65);
  const base=layout.bottom-1.025;
  const plane=new T.Mesh(new T.PlaneGeometry(span,span),
      new T.MeshStandardMaterial({roughness:1,metalness:0,map:drawnTexture(cartography(layout,span,look.detailed),look.detailed?8:4)}));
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
  group.add(plane,surround);
  return group;
}
