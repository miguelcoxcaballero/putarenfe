// No espera a la descarga de la planimetría fina para mostrar la red básica.
import {masked} from './barrio.js';
import {Camera} from './camara.js';
import {Cartographer} from './carta.js';
import {elevation} from './fotograma.js';
import {softenEdges} from './movimiento.js';

const atlas=new Cartographer(),ready=atlas.load();
let grid,network,warm;
function plate(c,ratio,pad){
  const n=new OffscreenCanvas(Math.round((c.w+2*pad)*ratio),Math.round((c.h+2*pad)*ratio));
  const ctx=n.getContext('2d',{alpha:true});
  ctx.setTransform(ratio,0,0,ratio,pad*ratio,pad*ratio);
  return ctx;
}
function bind(c){
  Object.setPrototypeOf(c,Camera.prototype);
  c.heightAt=(x,y)=>grid&&x>=grid.w&&x<grid.e&&y>=grid.n&&y<grid.s?
    elevation(grid,x,y):c.height;
}
async function print(job){
  await ready;
  if('grid' in job)grid=job.grid;
  if('network' in job)network=job.network?{edges:job.network}:null;
  const {camera:c,night,style,pad,ratio,view}=job;
  bind(c);
  const tracks=plate(c,ratio,pad);
  // A escala nacional no hay calles entre costa y vía. En la ciudad no hay
  // costa ni divisiones. Sólo se necesita una segunda lámina en la transición.
  let base=null;
  if(style.layer==='altitude'||(style.layer!=='aerial'&&c.scale<=23)){
    const separate=c.scale>=6.5||style.layer==='people'||style.layer==='access';
    const ctx=separate?plate(c,ratio,pad):tracks;
    atlas.background(ctx,c,view,style,night,false);
    if(separate)base=ctx.canvas.transferToImageBitmap();
  }
  if(style.layer==='people'||style.layer==='access')tracks.globalAlpha=.5;
  atlas.railways(tracks,c,view,network,style,night,false);
  const image=tracks.canvas.transferToImageBitmap();
  postMessage({base,tracks:image,equidistance:atlas.equidistance},base?[base,image]:[image]);
}
async function mask(data){
  let image,paper;
  try{
    image=await createImageBitmap(data.source);
    paper=masked(image,data.night,data.small);
  }catch{
    // Si falta este anticipo se sigue viendo la carta general.
  }finally{image?.close()}
  postMessage({ticket:data.ticket,paper},paper?[paper]:[]);
}
function sketch(data){
  const {camera:c,night,ratio,pad,view}=data;
  bind(c);
  const ctx=plate(c,ratio,pad);
  atlas.detailed(ctx,c,view,{},night,true);
  softenEdges(ctx,c,pad,62);
  const quick=ctx.canvas.transferToImageBitmap();
  postMessage({quick},[quick]);
}
onmessage=({data})=>{
  if(data.ticket){mask(data);return}
  if(data.sketch){sketch(data);return}
  if(data.warm){
    warm||=atlas.railDetails().then(()=>{if(atlas.rails)postMessage({warm:true})});
    return;
  }
  print(data).catch(e=>{setTimeout(()=>{throw e})});
};
