// Nombres de las marcas que se ven dentro del juego: en los rótulos modelados, en los planos
// y en los textos. Es la única lista; el taller de Blender lee este mismo fichero.
// Los créditos y las licencias de los datos conservan siempre el nombre real.
export const PARODIAS={
"Adif":"Admin","Rodalies":"Retardies","Avlo":"Avmi","Renfe":"ten fe","Ouigo":"OuiOui","iryo":"YaIré",
"Burger King":"Burguer Ring","Starbucks":"Estarbién","McDonald’s":"MacRonald","KFC":"QFC","Taco Bell":"Taco Vale",
"Popeyes":"Popeyas","Foster’s Hollywood":"Faster’s Jolibud","100 Montaditos":"99 Montaditos","Dunkin":"Dónquin",
"Ginos":"Guiños","Vips":"Bips","Udon":"Udónde","Rodilla":"Codillo","Manolo Bakes":"Manolo Vuelves",
"Orient Express":"Desorient Express","Rail Coffee":"Raíl Café","Original Kebab":"Casi Kebab","Sushi Artist":"Sushi Turista",
"All Rice":"Olé Rice","La Famiglia se Sienta a la Mesa":"La Famiglia se Levanta","La Cheesequería":"La Quesoquería",
"Casa Kiki":"Casa Kuki","Superfuüd":"Súper Fú","Cafetería Farine":"Cafetería Harina",
"Cortefiel":"Cortinfiel","Springfield":"Esprinfil","Stradivarius":"Estradivario","Bershka":"Berzka","Sfera":"Esferra",
"Mango":"Manga","Parfois":"Parfué","Primor":"Primoroso","Mayoral":"Minoral","Pepco":"Pepito","Juguettos":"Juguetones",
"Toy Planet":"Estoy Planet","Game":"Gueim","K-Tuin":"K-Tuit","Mercadona":"Mercadoña","Movistar":"Moviestar",
"Vodafone":"Vozafone","Orange":"Naranjo","Phone House":"Fon Jaus","Hertz":"Jertz","Europcar":"Eurocoche","Avis":"Abiso",
"Atesa":"Atasca","Relay":"Relax","Soloptical":"Soloóptimo","Sports Direct":"Sports Indirect","Super Skunk":"Súper Mofeta",
"Mira Mira":"Mira Tú","Cine Yelmo":"Cine Casco","Galaxy Park":"Galaxia Park","Takashi Land":"Takasí Land",
"Barbería Simón":"Barbería Salmón","Eurostars":"Euroestrellas","Barceló":"Marceló","Barcelo":"Marcelo","Vialia":"Vialío","Metrovalencia":"Metropaella","Metro Bilbao":"Metro Bilbado","Talgo":"Tardo"
};
const clave=t=>t.toLowerCase(),tabla=new Map(Object.entries(PARODIAS).map(([a,b])=>[clave(a),b]));
const busca=new RegExp('(?<![\\p{L}\\d])('+Object.keys(PARODIAS).sort((a,b)=>b.length-a.length).map(k=>k.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|')+')(?![\\p{L}\\d])','giu');
export const parodia=t=>typeof t==='string'?t.replace(busca,m=>{
  const b=tabla.get(clave(m));
  if(/^(iryo|ouigo|renfe)$/i.test(m))return b;
  return m.length>1&&m===m.toUpperCase()&&/[A-Z]{2}/.test(m)?b.toUpperCase():m===m.toLowerCase()?b.toLowerCase():b;
}):t;
// Un plano tal como lo ve el jugador: cambia nombres y notas, nunca los créditos.
const INTACTO=new Set(['sources','source','attribution','credits','license','url','file','id','urban']);
export function planoParodia(o){
  if(Array.isArray(o))return o.map(planoParodia);
  if(!o||typeof o!=='object')return parodia(o);
  const r={};for(const [k,v] of Object.entries(o))r[k]=INTACTO.has(k)?v:planoParodia(v);
  return r;
}
