// Optional local detail packs. A station remains functional without them;
// no third-party network endpoint is contacted by the renderer.
const available={estaciones:false,trenes:false,ciudad:false};
const modules={
  estaciones:()=>import('../complementos/estaciones/index.js'),
  trenes:()=>import('../complementos/trenes/index.js'),
  ciudad:()=>import('../complementos/ciudad/index.js')
};
export async function extensions(options={}){
  const flags={...available,...options.extensions};
  const add=async key=>{
    if(!flags[key])return null;
    if(typeof flags[key]==='object')return flags[key];
    try{return await modules[key]()}catch{return null}
  };
  const [rooms,trains,city]=await Promise.all([add('estaciones'),add('trenes'),add('ciudad')]);
  return {specialHall:rooms?.specialHall,specialRoof:rooms?.specialRoof,
    cargarTren:trains?.cargarTren,crearCiudad:city?.crearCiudad};
}
