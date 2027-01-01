// La lectura de los TFC1, la triangulación, la planta de las calles y la
// geometría de vías no deben ocupar el hilo que atiende la rueda y el tacto.
import {cartography} from '../estaciones/urban.js';
import {leerCiudad} from '../complementos/ciudad/index.js';
import {blocks,hull,paired,works,yard} from './maqueta.js';

async function build(layout,signal,q){
  switch(q.part){
    case 'yard':return yard(layout);
    case 'station':return hull(layout.id,signal,layout);
    case 'works':return works(layout,signal);
    case 'pair':{
      const other=q.other;
      const [shell,site]=await Promise.all([hull(other.id,signal,other),works(other,signal)]);
      if(!signal.aborted)return paired(layout,other,shell,site);
      break;
    }
    case 'city':{
      const capa=await leerCiudad(layout,signal,true);
      if(!capa||signal.aborted)return;
      const {idx,fila,raw,datos:{hitos,cab,arboles}}=capa;
      const block=await blocks(layout,capa,q.compact,signal,true);
      if(signal.aborted)return;
      const buf=block?.buf;
      if(block)delete block.buf;
      return {idx,fila,raw,datos:{hitos,cab,arboles},buf,block};
    }
    case 'paper':{
      const {span,size:n,pixels,source,extent}=q;
      const district=source&&{span:extent,image:await createImageBitmap(source)};
      try{
        if(signal.aborted)return;
        const map=cartography({...layout,district},span,false,n,new OffscreenCanvas(n,n));
        const image=pixels?map.getContext('2d').getImageData(0,0,n,n).data:map.transferToImageBitmap();
        return {span,image};
      }finally{district?.image.close()}
    }
  }
}

function transfer(value){
  if(!value)return [];
  if(value.image)return [value.image.buffer||value.image];
  // El índice de la malla está compartido con el visor, se transfiere una vez.
  if(value.buf||value.datos){
    const result=Object.values(value.buf||{}).filter(ArrayBuffer.isView).map(a=>a.buffer);
    if(value.block)result.push(value.block.vertices.buffer);
    if(value.raw)result.push(value.raw);
    return result;
  }
  return [value.vertices.buffer,value.indices.buffer];
}

let active;
self.onmessage=async({data:q})=>{
  if(q.cancel){
    if(q.cancel===active?.key){active.ctrl.abort();active=null}
    return;
  }
  if(q.layout){
    active?.ctrl.abort();
    active={key:q.key,ctrl:new AbortController(),layout:q.layout};return;
  }
  if(active?.key!==q.key)return;
  const {layout,ctrl:{signal}}=active,id=q.id;
  try{
    const value=await build(layout,signal,q);
    if(signal.aborted){value?.image?.close?.();return}
    self.postMessage({id,value},transfer(value));
  }catch(e){
    if(!signal.aborted)self.postMessage({id,error:e.message});
  }
};
self.postMessage({id:0});
