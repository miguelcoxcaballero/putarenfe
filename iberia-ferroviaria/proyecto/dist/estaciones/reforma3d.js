import {Batch,footprint} from './geometry.js';
import {fareMachine} from './interiors.js';
import {bin} from './infrastructure.js';
import {boardContent} from './materials.js';
import {isGate,isZone,isFloor,tools,builtPieces} from './reformas.js';

function piece(b,r,rows,minute,order){
  const {w,d,kind:k}=r,steel=0x5c6669,oak=0xb9865a,frame=0x273b42,tint=Number.parseInt(tools[k][4].slice(1),16);
  if(isFloor(k)){
    const y=.019+order*.00036;
    b.floor(0,y,0,w,d,tint,k==='wood'?'paint':'concrete');
    const size=k==='wood'?.26:1.2;
    for(let i=size;i<w;i+=size)b.floor(i-w/2,y+.00022,0,.009,d,k==='wood'?0x977154:0x858985);
    for(let j=k==='wood'?2.4:size;j<d;j+=k==='wood'?2.4:size)b.floor(0,y+.00022,j-d/2,w,.009,0x737573);
    return;
  }
  if(k==='wall'||k==='window'||k==='door'){
    const glass=k==='window',h=3.24;
    if(k!=='door'){
      b.box(0,1.608,0,w,3.18,d,glass?0xc2dedf:0xd9d8d1,glass?'glass':'paint');
      b.box(0,.091,0,w,.182,d+.052,steel,'steel');
    }
    b.box(0,h-.065,0,w,.13,d+.042,frame,'steel');
    if(k==='door')b.box(0,2.77,0,w,.72,d,0xcac8c2);
    if(k!=='wall'){
      const n=k==='door'?1:Math.ceil(w/1.82);
      for(let j=0;j<=n;j++)b.box(w*j/n-w/2,1.58,0,.064,3.16,d+.05,frame,'steel');
      if(glass)for(const y of [1,1.48])b.box(0,y,0,w,.052,d+.006,0xe5e8df);
    }
    return;
  }
  if(k==='dispenser')return fareMachine(b,0,-.076,0);
  if(k==='bin')return bin(b,0,0,0);
  if(k==='rope'){
    const n=Math.max(1,Math.ceil(w/2.5));
    for(let i=0;i<=n;i++){
      const x=-w/2+.155+(w-.31)*i/n;
      b.column(x,.025,0,.154,.05,steel,'aluminium');
      b.column(x,.478,0,.033,.913,steel,'aluminium');
      b.column(x,.927,0,.05,.116,frame,'metal');
      b.contact(x,.009,0,.48,.48);
    }
    b.box(0,.938,0,w-.306,.068,.018,0xa32640,'paint');
    return;
  }
  b.contact(0,.02,0,w*1.35,d*1.55);
  if(k==='seat'){
    for(const s of [-1,1])b.box(s*.78,.22,0,.067,.44,.47,steel,'steel');
    b.box(0,.34,0,w,.086,.093,frame,'steel');
    for(let j=-1;j<3;j++){
      const x=(j-.5)*.546;
      b.box(x,.446,.01,.51,.092,.48,oak);
      b.box(x,.708,-.253,.51,.524,.071,oak,'paint',0,-.16);
      b.box(x-.258,.566,0,.029,.252,.035,steel,'steel');
      b.box(x-.258,.698,.016,.047,.051,.365,steel,'steel');
    }
  }else if(k==='planter'){
    b.box(0,.266,0,w,.532,d,0xb7b8ac,'concrete');
    b.floor(0,.535,0,w-.11,d-.11,0x534031);
    for(let i=0;i<32;i++){
      const t=i*2.39996,x=.62*Math.sin(t*3),z=.199*Math.cos(t*2),y=.71+.162*Math.sin(i);
      b.tube([x*.83,.52,z*.6],[x,y+.23,z],.011,0x647744);
      b.ball(x,y+.103,z,.31,.52,.15,[0x658442,0x44684b,0x76985b][i%3],'leaf','lowball',t);
    }
  }else{
    const clock=k==='clock',h=clock?.84:1.37,y=2.31;
    b.box(0,y/2,0,.109,y,.108,frame,'steel');b.box(0,.06,0,.39,.12,.37,steel,'steel');
    b.box(0,y,0,w,h,.166,0x16252b,'metal');
    for(const s of [-1,1])b.sign(0,y,s*.087,w-.071,h-.071,clock?String(Math.floor(minute)):boardContent(rows,minute),
      s>0?0:Math.PI,{style:clock?'clock':'board',bg:'#121c2c',resolution:307});
  }
}

export function fittingsLayer(layout,levels,look,options,traffic){
  let layers=[];
  function clear(){
    for(const group of layers){
      group.removeFromParent();
      // Las texturas de la estación y el atlas de carteles son compartidos.
      group.traverse(o=>{if(o.isInstancedMesh)o.dispose();else o.geometry?.dispose()});
    }
    layers=[];
  }
  function show(data,rows=traffic,minute=options.minute){
    clear();
    for(const row of levels){
      let order=0;
      const b=new Batch(look,'Reforma · '+row.level.name);
      for(const r of builtPieces(data.items))if(r.level===row.level.id&&!isGate(r.kind)&&!isZone(r.kind)){
        footprint(b,{...r,y:row.level.y},()=>piece(b,r,rows,minute,isFloor(r.kind)?++order:order));
      }
      const g=b.finish();
      if(g.children.length){layers.push(g);row.container.add(g)}
    }
    look.invalidate();
  }
  if(options.reforma?.items?.length)show(options.reforma);
  return {show,clear};
}
