// Optional local detail packs. Keep the adapters here so that assets can be
// installed independently and the viewer remains usable without the packs.
const available={
  estaciones:true,estaciones3d:true,trenes:true,objetos:true,ciudad:true,
  jardin:true,personas:true,acabados:true,imagen:true
};
const modules={
  estaciones:()=>import('../complementos/estaciones/index.js'),
  estaciones3d:()=>import('../complementos/estaciones3d/index.js'),
  trenes:()=>import('../complementos/trenes/index.js'),
  objetos:()=>import('../complementos/objetos/index.js'),
  ciudad:()=>import('../complementos/ciudad/index.js'),
  jardin:()=>import('../complementos/jardin/index.js'),
  personas:()=>import('../complementos/personas/index.js'),
  acabados:()=>import('../complementos/acabados/index.js'),
  imagen:()=>import('../complementos/imagen/index.js')
};
// Trae los complementos sin montarlos.
export const calienta=()=>Promise.allSettled(Object.values(modules).map(f=>f()));
export async function extensions(options={},layout){
  const flags={...available,...options.extensions};
  const studio=layout?.tier==='studio';
  const issue=(key,error)=>{console.error(`Complemento «${key}» sin cargar:`,error);options.onExtensionIssue?.(key,error)};
  const add=async key=>{
    if(!flags[key])return null;
    if(studio&&!['trenes','imagen'].includes(key))return null;
    if(typeof flags[key]==='object')return flags[key];
    if(key==='jardin'&&layout&&!layout.features.some(f=>f.kind==='garden')&&!flags.ciudad)return null;
    try{return await modules[key]()}catch(error){issue(key,error);return null}
  };
  const [rooms,buildings,trains,props,city,garden,people,surfaces,pipeline]=
    await Promise.all(Object.keys(modules).map(add));
  return {issue,senalarVidrio:buildings?.senalar,specialHall:rooms?.specialHall,specialRoof:rooms?.specialRoof,
    cargarEstacion3d:buildings?.cargarEstacion3d,cargarTren:trains?.cargarTren,objetos:props,
    crearCiudad:city?.crearCiudad,jardinTropical:garden?.tropicalGarden,
    plantarArbolado:garden?.plantarArbolado,Crowd:people?.Crowd,vestir:surfaces?.vestir,
    crearImagen:pipeline?.crearImagen};
}
