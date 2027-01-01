// Qué tipo de pantalla hay en cada sitio: los paneles LED de siempre o las teles finas.
// Las estaciones de estas listas conservan los LED (comprobado en fotos); el jugador puede
// cambiarlas de una en una o todas de golpe, y su elección se guarda con las reformas.
//   Andén: Sants, Passeig de Gràcia, Arc de Triomf, Camp de Tarragona, Albacete, Puertollano y Málaga.
//   Vestíbulo: Málaga, Sevilla Santa Justa y Alicante.
const ANDEN=new Set(['71801','71802','78804','04104','60600','37300','54413']),VESTIBULO=new Set(['54413','51003','60911']);
const elegidas=new Map();
// Lo que el jugador tiene cambiado en cada estación, para quien monte las pantallas después.
export const recuerda=(layout,c)=>{elegidas.set(String(layout?.id),c||null)};
export const guardados=layout=>elegidas.get(String(layout?.id))||null;
export const claveDe=s=>[s.x,s.y,s.z].map(v=>Math.round(v*2)/2).join('/');
// Familia de una pantalla de serie: la que se puede pasar de LED a tele y al revés.
export const familia=(id,uso)=>id==='monitor-colgado'&&(!uso||uso==='anden')||id==='panel-led'?'anden':id==='teleindicador'&&(!uso||uso==='salidas'||uso==='llegadas')?'vestibulo':null;
export const deSerie=(layout,fam)=>(fam==='anden'?ANDEN:VESTIBULO).has(String(layout?.id))?'led':'tele';
// `cambios`: {todas:'led'|'tele', una:{clave:'led'|'tele'}} de la partida.
export const tipoDe=(layout,fam,s,cambios)=>cambios?.una?.[claveDe(s)]||cambios?.todas||deSerie(layout,fam);
export const PRECIO={anden:{tele:3100,led:2400},vestibulo:{tele:15800,led:12400}};
