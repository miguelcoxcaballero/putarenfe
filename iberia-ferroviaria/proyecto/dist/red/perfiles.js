// Trenes recortados sobre transparente para los menús. Los genera tools/trenes3d/perfiles.py.
//   perfil(id,fecha)   alzado a 28 px/m, 1400 × 140, morro a la derecha y ruedas en el borde inferior
//   recorte(id,fecha)  tres cuartos con su sombra, 960 × 540
// `id` es el de material.js o el de un operador de rivales.js. Sin imagen devuelven ''.
import {newBrand} from './material.js';

// Pinturas que tienen las dos vistas. El sufijo marca la de 2027.
export const PERFILES=new Set('etr1000 etr1000-2027 euroduplex euroduplex-2027 iryo ouigo r465 r465-2027 s103 s103-2027 s106avlo s106avlo-2027 s106f s106f-2027 s253 s253-2027'.split(' ').filter(Boolean));
const url=(carpeta,id,fecha)=>{
  const a=String(id??''),b=a+'-2027',n=(newBrand(fecha)?[b,a]:[a,b]).find(x=>PERFILES.has(x));
  return n?new URL('media/'+carpeta+'/'+n+'.webp',import.meta.url).href:'';
};
export const perfil=(id,fecha)=>url('perfiles',id,fecha);
export const recorte=(id,fecha)=>url('recortes',id,fecha);
