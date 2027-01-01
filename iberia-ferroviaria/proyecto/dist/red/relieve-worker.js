import {Ground} from './geo.js';
import {Patch} from './lidar.js';
import {build} from './relieve-capa.js';

const source={};
onmessage=({data})=>{
  if(data.fine){Ground.get(data.fine,true).then(g=>{source.fine=g;postMessage({fine:data.fine})}).catch(()=>{});return}
  for(const [key,item] of Object.entries(data.changes)){
    if(item?.ground)Object.setPrototypeOf(item.ground,Ground.prototype);
    if(key==='local'&&item)Object.setPrototypeOf(item,Patch.prototype);
    source[key]?.img?.close();
    source[key]=item;
  }
  const grid=build(source,data.job);
  grid.surface=grid.surface.transferToImageBitmap();
  const transfer=[grid.surface,grid.heights.buffer];
  if(grid.buffers)for(const array of Object.values(grid.buffers))transfer.push(array.buffer);
  postMessage(grid,transfer);
};
