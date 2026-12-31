// Las peticiones se atienden una a una. Al terminar se transfiere cada
// bloque de vértices e índices al visor sin copiar los datos descomprimidos.
import {leerDatos} from './malla.js';

let turno=Promise.resolve();
self.onmessage=({data:{id,datos}})=>{
  turno=turno.then(async ()=>{
    try {
      const modelo=await leerDatos(datos);
      const bloques=new Set();
      for(const grupos of Object.values(modelo.mallas))for(const g of grupos)
        for(const a of [g.pos,g.nor,g.uv,g.col,g.ind])if(a)bloques.add(a.buffer);
      self.postMessage({id,modelo},[...bloques]);
    } catch {
      self.postMessage({id,modelo:null});
    }
  });
};
