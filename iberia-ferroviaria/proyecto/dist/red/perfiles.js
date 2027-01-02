// Trenes recortados sobre transparente para los menús. Los genera tools/trenes3d/perfiles.py,
// que también pone al día las dos listas.
//   perfil(id,fecha)   alzado a 28 px/m, 1400 × 140, morro a la derecha y ruedas en el borde inferior
//   recorte(id,fecha)  tres cuartos con su sombra, 960 × 540
// `id` es el de material.js o el de un operador de rivales.js. Sin imagen devuelven ''.
import {newBrand} from './material.js';

// El sufijo marca la pintura de 2027.
export const PERFILES=new Set('av2030 av2030-2027 etr1000 etr1000-2027 euroduplex euroduplex-2027 iryo ouigo r465 r465-2027 r592 r592-2027 r599 r599-2027 s100 s100-2027 s103 s103-2027 s104 s104-2027 s106avlo s106avlo-2027 s106f s106f-2027 s106v s106v-2027 s112 s112-2027 s114 s114-2027 s120 s120-2027 s130 s130-2027 s2400 s2400-2027 s253 s253-2027 s2700 s2700-2027 s333 s333-2027 s334 s334-2027 s3600 s3600-2027 s440 s440-2027 s446 s446-2027 s449 s449-2027 s450 s450-2027 s452 s452-2027 s594 s594-2027 s730 s730-2027'.split(' ').filter(Boolean));
export const RECORTES=new Set('av2030 av2030-2027 etr1000 etr1000-2027 euroduplex euroduplex-2027 iryo ouigo r465 r465-2027 r592 r592-2027 r599 r599-2027 s100 s100-2027 s103 s103-2027 s104 s104-2027 s106avlo s106avlo-2027 s106f s106f-2027 s106v s106v-2027 s112 s112-2027 s114 s114-2027 s120 s120-2027 s130 s130-2027 s2400 s2400-2027 s253 s253-2027 s2700 s2700-2027 s333 s333-2027 s334 s334-2027 s3600 s3600-2027 s440 s440-2027 s446 s446-2027 s449 s449-2027 s450 s450-2027 s452 s452-2027 s594 s594-2027 s730 s730-2027'.split(' ').filter(Boolean));
const url=(hay,carpeta,id,fecha)=>{
  const a=String(id??''),b=a+'-2027',n=(newBrand(fecha)?[b,a]:[a,b]).find(x=>hay.has(x));
  return n?new URL('media/'+carpeta+'/'+n+'.webp',import.meta.url).href:'';
};
export const perfil=(id,fecha)=>url(PERFILES,'perfiles',id,fecha);
export const recorte=(id,fecha)=>url(RECORTES,'recortes',id,fecha);
