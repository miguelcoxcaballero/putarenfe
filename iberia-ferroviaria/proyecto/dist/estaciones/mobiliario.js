// Cada visita conserva sus referencias al mobiliario de serie. El identificador
// de la partida no depende del orden de carga de los ficheros ni del nivel de
// detalle que estaba activo al abrir el editor.
const inventory=new WeakMap();
function registry(layout){
  if(!inventory.has(layout))inventory.set(layout,{pieces:new Map(),removed:new Set(),revision:0});
  return inventory.get(layout);
}
const formats=new Map([
  ['banco-anden',['seat',2.86,.71]],['banco-vestibulo',['seat',2.86,.71]],
  ['expendedora-tenfe',['dispenser',.9,.86]],['expendedora-rodalies',['dispenser',.9,.86]],
  ['papelera',['bin',.47,.47]]
]);
export function stockFixture(layout,model,p){
  if(!layout?.levels?.length||!formats.has(model))return null;
  const [kind,w,d]=formats.get(model);
  const level=layout.levels.reduce((a,b)=>Math.abs(p.y-a.y)<Math.abs(p.y-b.y)?a:b);
  if(Math.abs(level.y-p.y)>.54)return null;
  const t=registry(layout);
  let hash=2166136261;
  for(const s of model+':'+Math.round(p.x*100)+':'+Math.round(p.z*100))hash=Math.imul(hash^s.charCodeAt(0),16777619);
  const id=kind+':'+level.id+':'+(hash>>>0);
  if(!t.pieces.has(id))t.pieces.set(id,{id,level:level.id,kind,original:true,
    x:p.x,z:p.z,w,d,angle:(p.giro||0)*180/Math.PI,retired:t.removed.has(id)});
  return t.pieces.get(id);
}
export function applyStock(layout,design){
  const t=registry(layout);
  t.removed=new Set(design?.removed||[]);
  for(const q of t.pieces.values())q.retired=t.removed.has(q.id);
  t.revision++;
}
export const stockRevision=layout=>inventory.get(layout)?.revision||0;
export const stockItems=(layout,level,design)=>[...registry(layout).pieces.values()]
  .filter(q=>q.level===level.id&&!design.removed.includes(q.id));
