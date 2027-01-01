// El papel del plano se prolonga hasta el resto del barrio. Compartimos una
// sola imagen entre la maqueta y el visor, nunca una por planta o por fase.
import {file,RAD} from './geo.js';
const base='red/atlas/calles/periferia/';
let catalogue;
const pages=()=>catalogue??=fetch(file(base+'index.json'),{priority:'low'})
  .then(r=>{if(!r.ok)throw Error('Callejero no disponible');return r.json()})
  .catch(()=>{catalogue=null;return null});

export class District {
  cancel(){
    this.loading?.ctrl.abort();this.loading=null;
  }
  dispose(){
    this.cancel();this.current?.image.close();this.current=null;this.missing=null;
  }
  seek(id){
    if(!id||navigator.connection?.saveData)return this.cancel();
    if(this.current?.id===id){this.cancel();return}
    if(this.loading?.id===id)return this.loading;
    this.cancel();
    // observe() se ejecuta por fotograma. Un recurso ausente o la pérdida
    // temporal de red no deben producir una petición por cada movimiento.
    if(this.missing?.id===id&&performance.now()<this.missing.retry)return;
    const ctrl=new AbortController(),ask=this.loading={id,ctrl};
    ask.ready=this.load(ask);
    return ask;
  }
  async load(ask){
    const {id,ctrl:{signal}}=ask;
    try{
      const data=await pages(),place=data?.pages[id];
      if(!place||signal.aborted)return;
      const r=await fetch(file(base+id+'.webp')+'?v='+place.hash,{signal,priority:'low'});
      if(!r.ok||signal.aborted)return;
      const image=await createImageBitmap(await r.blob());
      if(signal.aborted){image.close();return}
      this.current?.image.close();
      this.current={image,id,span:data.span,place};
      this.missing=null;
    }catch{
      // El plano conserva sus propias calles sin esta prolongación.
    }finally{
      if(!signal.aborted&&this.current?.id!==id)this.missing={id,retry:performance.now()+45000};
      if(this.loading===ask)this.loading=null;
    }
  }
  attach(layout,survey){
    const row=this.current;
    if(row?.id!==layout.id||!row?.image.width)return false;
    const {x,y,bearing}=row.place;
    // Si una fase futura se traslada o cambia de eje, no repetir la
    // cuadrícula del antiguo edificio encima de sus calles.
    if(Math.hypot(survey.e-x,survey.s-y)*survey.k>2||Math.abs(survey.heading-bearing*RAD)>.001)return false;
    Object.defineProperty(layout,'district',{value:row,configurable:true});
    return true;
  }
}
