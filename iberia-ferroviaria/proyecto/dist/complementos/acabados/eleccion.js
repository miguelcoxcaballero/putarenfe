// Qué acabado le toca a cada pieza. El visor llama a los materiales por su nombre genérico
// («paint», «concrete»…) y les da un color; aquí se decide de qué está hecha de verdad por
// el lote en que va, el estilo de la sala y ese color. Lo que no figure se queda como está.
import {generico,suelo,techo} from './recetas.js';

// Colores de pintura que en la obra real son otra cosa: [receta, tinte].
const h=t=>['hormigon',t],l=t=>['ladrillo',t],p=t=>['caliza',t],m=t=>['madera',t];
const PIEZA={
  // structure.js · losas, pilares y techos
  0xc4bfb4:h(0xf4f1ea),
  0xb7ae9d:['pintura',0xefebe2],0xe0dace:['pintura',0xf6f3ec],0xcac1b2:['pintura',0xf2eee6],0xbfb8ab:['pintura',0xf0ece3],   // Sants: pilares lacados
  0xb7b5ac:h(0xf3f1ea),0xc2c0bc:h(0xf5f3ee),
  0xb7b3a5:h(0xf0ede4),0xd2cabb:h(0xf6f3ec),0xbcb8b0:h(0xf2efe8),0xb5b0a6:h(0xeae6dd),0xebe5db:h(0xffffff),0xc9c6c0:h(0xf6f4ef),0xc6c2b9:h(0xf2efe8),
  // canopies.js · marquesinas
  0xaaa79f:h(0xf0eee8),0xc0bcb2:h(0xf4f2ec),0xb4b5ad:h(0xf4f3ee),0xb9b7ac:h(0xf4f3ee),0xa19e90:['placa',0xe6e4dc],
  0xbcbab1:h(0xf4f2ec),0xa19f95:h(0xf0eee7),0xbdbaae:h(0xf3f1ea),0x97948d:h(0xe8e6e0),0xc7c8bd:h(0xf6f5f0),
  // infrastructure.js · andenes y vía
  0x807769:h(0xb9b3a8),0xbcb7aa:h(0xf0ede6),0xe0dacf:['granitoBorde',0xf6f3ec],0x453f3b:h(0x77716a),
  0x827a6b:['traviesa',0xe6e0d6],0x968876:['traviesa',0xf0e9de],0x73706a:h(0xcfcbc4),0x918c84:h(0xdedad3),0x837d73:h(0xc4bfb6),0xcac6b9:['granitoBorde',0xf2efe8],
  // historic.js · ladrillo y piedra
  0xa55235:l(0xffe9df),0xa96242:l(0xffeade),0xb9684a:l(0xfff0e6),0x9a5638:l(0xf3dccf),0xa75534:l(0xffe9df),0xad6143:l(0xfff0e6),
  0xb1aaa0:p(0xece9e4),0xc3b7a3:p(0xf6f1e8),0xc6bdad:p(0xf6f1e8),0xc6b5a2:p(0xf6eee2),
  // interiors.js · obra y mobiliario
  0xb0a798:['granitoBorde',0xf0ebe2],0xc2b7a3:h(0xf0ece4),0xba8455:m(0xffffff),0xb68451:m(0xffffff),0xd6af75:m(0xffffff),0xbfa484:m(0xfff6ea)
};
const OBRA=/^(Suelo|Fachadas|Vías|Servicios)/,VIA=/^Vías/,BASE=/^Suelo/;
const num=c=>typeof c==='number'?c:c?.isColor?c.getHex():-1;

export function elige(mat,color,lote,forma){
  if(!OBRA.test(lote.group.name))return [mat,color];                    // trenes, maqueta urbana, estudio
  const nombre=typeof mat==='string'?mat:mat?.name;
  if(nombre==='Pavimento podotáctil')return ['podotactil',0xf7f2e6];
  if(typeof mat!=='string')return [mat,color];
  const c=num(color),nombreLote=lote.group.name,via=VIA.test(nombreLote);
  switch(mat){
    case 'paint':
      if(c===0x9b9ba0&&!lote.debajo)return h(0xf4f3f0);                // forjado sobre las vías: hormigón visto
      if(c===0x9b9ba0||c===0x998876||c===0xc6beb0||c===0xc0beba)return techo(c===0x9b9ba0?lote.techo:lote.estilo);
      return PIEZA[c]||['pintura',color];
    case 'concrete':
      if(c===0xdbcfb9)return suelo('atocha-historic');                  // paseo del jardín
      if(forma)return ['hormigon',color];
      if(via)return ['anden',0xf6f4f0];                                  // solado de los andenes
      if(BASE.test(nombreLote)&&(c===0xf9edda||c===0xf5f2eb||c===0xe6ded0))return suelo(lote.estilo);
      return ['hormigon',c===0xada79c?0xf0ede6:color];
    case 'granite':return via?['anden',0xf6f4f0]:suelo(lote.estilo);
    case 'floor':
      if(c===0xa39178)return ['terrazo',0xece4d6];                        // tiendas
      if(c===0xa9a498)return lote.estilo==='sants'?['marmolCrema',0xfbf4e8]:['terrazo',0xf3f0ea];
      if(c===0x9b8e79)return ['granitoPulido',0x8f877b];                  // cenefa
      if(c===0x464d4e)return ['goma',0x9aa0a2];                           // felpudo de los accesos
      if(c===0xb68451||c===0xd6af75||c===0xba8455)return ['madera',0xffffff];
      return ['pulido',color];
    case 'corrugated':return ['chapa',c===0xe5e4d7||c===0xc7ccc1?0xf1f0ea:color];
    default:return [generico[mat]||mat,color];
  }
}
