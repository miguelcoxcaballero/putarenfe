// Jardín tropical de Atocha y arbolado urbano. Ver LEEME.md.
import {jardin} from './atocha.js';

// Misma llamada que estaciones/garden.js. Devuelve true si ha plantado; si algo falla, avisa y
// devuelve false para que actúe el jardín de respaldo.
export function tropicalGarden(b,r){
  try{jardin(b,r);return true}catch(e){console.warn('Jardín de respaldo:',e);return false}
}
