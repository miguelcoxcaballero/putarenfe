import * as T from './vendor/three.js';
import {Batch,footprint} from './geometry.js';
import {fareMachine} from './interiors.js';
import {bin} from './infrastructure.js';
import {boardContent} from './materials.js';
import {Pintura} from './suelos3d.js';
import {isGate,isZone,isFloor,tools,builtPieces} from './reformas.js';

// Mobiliario de serie de la red: [modelo, altura del anclaje].
const SERIE={seat:['banco-vestibulo',0],bin:['papelera',0],dispenser:['expendedora-tenfe',0],board:['teleindicador',3.42],clock:['reloj-doble',3.16],
  mural:['pantalla-mural',2.1],vertical:['pantalla-vertical',0],monitor:['monitor-colgado',3.95],panel:['panel-led',3.62],banco:['banco-anden',0],retardies:['expendedora-rodalies',0],
  info:['mostrador-info',0],embarque:['mostrador-embarque',0],bolardo:['bolardo',0]};
const CUELGA=new Set(['mural','monitor','panel']);
function piece(b,r,rows,minute,order,serie){
  if(serie&&SERIE[r.kind]){
    const [id,y]=SERIE[r.kind],s=Math.sin((r.angle||0)*Math.PI/180),c=Math.cos((r.angle||0)*Math.PI/180);
    serie.push({id,x:r.x,y:r.y+y,z:r.z,giro:(r.angle||0)*Math.PI/180,datos:{fijo:true,uso:r.kind==='vertical'?'vertical':'salidas'}});
    if(!CUELGA.has(r.kind))b.contact(0,.012,0,r.w*1.2,r.d*1.4);
    if(r.kind==='monitor'&&r.techo>4)for(const k of [-.31,.31])b.column(k,(3.9+r.techo)/2,0,.026,r.techo-3.9,0x2a2e31,'metal');
    if(r.kind==='panel')for(const k of [-.72,.72])b.column(k,(3.6+r.techo)/2,0,.042,r.techo-3.6,0x2a2e31,'metal');
    if(r.kind==='board'){for(const k of [-1,1]){b.box(k*1.66,1.72,0,.05,3.44,.05,0x2a2e31,'metal');b.box(k*1.66,.008,0,.26,.016,.34,0x2a2e31,'metal')}b.box(0,3.45,0,3.37,.05,.05,0x2a2e31,'metal')}
    if(r.kind==='clock'){b.column(-.56,1.6,0,.07,3.2,0x2a2e31,'metal');b.column(-.56,.01,0,.34,.02,0x2a2e31,'metal');b.box(-.26,3.18,0,.64,.045,.045,0x2a2e31,'metal')}
    return;
  }
  // Sin el juego de modelos, las pantallas y el mobiliario nuevo se resuelven con formas sencillas.
  if(['mural','vertical','monitor','panel'].includes(r.kind)){const y=r.kind==='mural'?2.1:r.kind==='vertical'?1.05:2.7,h=r.kind==='vertical'?1.6:.56;b.box(0,y,0,r.w,h,.04,0x15191c,'metal');b.sign(0,y,.022,r.w-.04,h-.04,boardContent(rows,minute),0,{style:'board',bg:'#121c2c',resolution:240});return}
  if(['banco','retardies','info','embarque','bolardo'].includes(r.kind)){const h={banco:.45,retardies:1.9,info:1.1,embarque:1.1,bolardo:.9}[r.kind];b.box(0,h/2,0,r.w,h,r.d,r.kind==='retardies'?0xe0701c:0x9aa4a8,'paint');return}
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

export function fittingsLayer(layout,levels,look,options,traffic,props){
  let layers=[],serie=null,ghost=null;
  const pintura=new Pintura(levels,look);
  const techo=(row,r)=>{let h=3.95;for(const s of row.level.halls)if(Math.abs(r.x-s.x)<=s.w/2&&Math.abs(r.z-s.z)<=s.d/2)h=Math.max(h,Math.min(s.h||0,14));return h};
  const conj=()=>{try{return serie||=props?.reforma||null}catch{return null}};
  const free=group=>{
    group.removeFromParent();conj()?.olvida(group);
    // Las texturas de la estación y el atlas de carteles son compartidos.
    group.traverse(o=>{if(o.isInstancedMesh)o.dispose();else o.geometry?.dispose()});
  };
  function clear(){for(const group of layers)free(group);layers=[]}
  // Lo que se construye se dibuja al momento, sin pasar por el revelado de la estación.
  function build(name,row,pieces,rows,minute,apart=null){
    const b=new Batch(look,name),extra=conj()?[]:null;let order=0;
    for(const r of pieces)footprint(b,{...r,y:row.level.y},()=>piece(b,{...r,y:row.level.y,techo:r.kind==='monitor'||r.kind==='panel'?techo(row,r):0},rows,minute,isFloor(r.kind)?++order:order,extra));
    const g=b.finish();
    if(extra?.length)conj().colocar(apart||g,extra).catch(e=>options.onExtensionIssue?.('reforma.mobiliario',e));
    g.userData.serie=extra?.[0]||null;
    return g;
  }
  function show(data,rows=traffic,minute=options.minute){
    clear();pintura.muestra(data.suelos);props?.cambiaPantallas?.(data.pantallas)?.catch?.(e=>options.onExtensionIssue?.('pantallas',e));
    for(const row of levels){
      const list=builtPieces(data.items).filter(r=>r.level===row.level.id&&!isGate(r.kind)&&!isZone(r.kind));
      if(!list.length)continue;
      const g=build('Reforma · '+row.level.name,row,list,rows,minute);layers.push(g);row.container.add(g);
    }
    look.invalidate();
  }
  // Pieza que se lleva en la mano: se rehace solo si cambia de medida.
  function phantom(r){
    if(!r||isZone(r.kind)||isGate(r.kind)){if(ghost){free(ghost.g);free(ghost.fijo);ghost=null;look.invalidate()}return}
    const key=[r.kind,r.w,r.d,r.level].join('|'),row=levels.find(q=>q.level.id===r.level);if(!row)return;
    if(ghost?.key!==key){
      if(ghost){free(ghost.g);free(ghost.fijo)}
      const fijo=new T.Group(),g=build('En la mano',row,[{...r,x:0,z:0,angle:0}],traffic,options.minute,fijo);
      row.container.add(g,fijo);ghost={key,g,fijo,serie:g.userData.serie};
    }
    // Las mallas propias se mueven con el grupo; las de serie, por su sitio en el mundo.
    const a=(r.angle||0)*Math.PI/180;
    ghost.g.position.set(r.x,0,r.z);ghost.g.rotation.y=a;ghost.g.updateMatrixWorld(true);
    if(ghost.serie)conj().mueve(ghost.fijo,{x:r.x,y:ghost.serie.y,z:r.z,giro:a});
    look.invalidate();
  }
  if(options.reforma?.items?.length||options.reforma?.suelos?.length)show(options.reforma);
  return {show,clear,phantom,get pantallas(){return props?.pantallas||[]},trazo:p=>pintura.trazo(p),dispose(){phantom(null);pintura.dispose();clear()}};
}
