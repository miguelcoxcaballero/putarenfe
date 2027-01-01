import {Plans,paint} from './calles-capa.js';
const plans=new Plans(data=>postMessage(data));
let grid=null;
onmessage=({data})=>{
  if(data.keys){plans.cover(data.keys,data.compact);return}
  if(Object.hasOwn(data,'grid'))grid=data.grid;
  const frame=paint(plans.tiles.values(),data.frame,grid);
  postMessage(frame,[frame.image]);
};
