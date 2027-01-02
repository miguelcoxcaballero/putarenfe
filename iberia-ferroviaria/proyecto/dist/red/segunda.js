// Mercado de segunda mano: anuncios con lotes finitos que cambian cada mes.
import {MODELS,STOCK,productName} from './material.js';
import {addDays} from './catalogo.js';
const VIDA=2;       // meses que dura un anuncio
export const VENDEDORES=[
  {id:'valladolid',nombre:'Talleres de Valladolid',lugar:'Valladolid',nota:4.8,ventas:212,pro:true,trato:.7},
  {id:'comboios',nombre:'Comboios do Sul',lugar:'Badajoz',nota:4.6,ventas:87,pro:true,trato:.9},
  {id:'jubilado',nombre:'Paco, maquinista jubilado',lugar:'Alcázar de San Juan',nota:5,ventas:9,trato:.35},
  {id:'chatarra',nombre:'Chatarras Venta de Baños',lugar:'Venta de Baños',nota:3.4,ventas:431,trato:1.2},
  {id:'museo',nombre:'Amigos del Ferrocarril',lugar:'Vilanova i la Geltrú',nota:4.9,ventas:23,trato:.3},
  {id:'cocheras',nombre:'Cocheras de Zaragoza',lugar:'Zaragoza',nota:4.4,ventas:140,pro:true,trato:.8},
  {id:'primo',nombre:'El primo de Renovales',lugar:'Miranda de Ebro',nota:2.9,ventas:17,trato:1.4},
  {id:'herencia',nombre:'Herencia Tía Paquita',lugar:'Linares',nota:4.7,ventas:3,trato:1}
];
export const FABRICA={s103:'Schlimmens',s112:'Tardo',s100:'Malstom',s106f:'Tardo',s106avlo:'Tardo',s106v:'Tardo',s104:'KAFKA',s114:'KAFKA',s120:'KAFKA',s130:'Tardo',s730:'Tardo',s334:'Tardo',s449:'KAFKA',r599:'KAFKA',s594:'KAFKA',r592:'Malstom',
  r465:'KAFKA',s446:'KAFKA',s450:'Malstom',s452:'Malstom',s440:'KAFKA',s2400:'Malstom',s2700:'KAFKA',s3600:'KAFKA',s253:'Dörfler',s333:'Malstom',av2030:'Tardo',etr1000:'Itachi',euroduplex:'Malstom'};
const FRASES={
  bien:['Muy cuidado, siempre en cochera. Lo vendo porque no lo uso.','Revisado el mes pasado. Se puede probar entre Medina y Olmedo.','Pocas vueltas y siempre con el mismo maquinista.',
    'Ruedas nuevas. Las viejas las tengo en el salón.','Impecable. Solo ha ido a congresos y a una boda.','Único dueño. Duerme a cubierto y con mantita.',
    'Huele a nuevo. No preguntes cómo.','Todo de serie, hasta el silencio del coche silencio.','Lo lavo los domingos. Me duele venderlo.',
    'Nunca ha llegado tarde. Bueno, una vez, y fue culpa del bar.','Cambio por otro más corto, que no me cabe en la estación.','Guardado desde 2019. Arranca y hasta saluda.'],
  medio:['Funciona perfecto. Tiene los años que tiene y alguna pintada que sale con disolvente.','El aire va, pero elige él la temperatura. Mecánica impecable.','Asientos originales. Incluye un paraguas que nadie ha reclamado.',
    'Un enchufe de cada tres da corriente. El truco es saber cuál.','La megafonía solo dice Calatayud. Lo demás, bien.','Motor sano. El café de la máquina, no tanto.',
    'Tapicería de la época. De qué época, no se sabe.','Algún roce de andén. El andén quedó peor.','Una puerta abre a la segunda. Dale cariño.',
    'Cambio de vida, me paso al autobús. Lo dejo a buen precio.','Se queda sin cobertura en los túneles, como todos.','Le falta un reposabrazos. Ya se pelearán los viajeros.'],
  mal:['Para repasar. Arranca siempre, casi siempre a la primera.','Se vende tal cual está. Preguntas de «¿cuánto lo último?», abstenerse.','Hace un ruidito en las curvas, pero el ruidito ya venía cuando lo compré.',
    'Ideal para piezas o para una foto artística.','Tiene carácter. Y una gotera en el coche tres.','Frena. Con tiempo, pero frena.',
    'Lleva un nido de cigüeña. El nido va incluido.','La pintura la pone el comprador. La paciencia, también.','No corre, pero el paisaje se ve mejor.',
    'Papeles en regla. El tren, ya tal.','Lo saqué de una vía muerta y quiere volver.','Urge por espacio. Mi familia o el tren.']
};
const azar=t=>{let h=2166136261;for(const c of t)h=Math.imul(h^c.charCodeAt(0),16777619);h^=h>>>15;h=Math.imul(h,2246822507);h^=h>>>13;return (h>>>0)/4294967296};
const mes=fecha=>+fecha.slice(0,4)*12+ +fecha.slice(5,7)-1;
const redondea=v=>v<5?Math.round(v*50)/50:Math.round(v*10)/10;
export const memoria=s=>{const p=s.pop&&typeof s.pop==='object'?s.pop:s.pop={};p.fav=Array.isArray(p.fav)?p.fav:[];p.vendidos=p.vendidos||{};p.chats=p.chats||{};return p};
// Lo mínimo que acepta un vendedor. Queda siempre por encima de lo que daría la
// reventa, aunque se mezcle con un parque mejor: no hay negocio en dar vueltas.
export const suelo=(m,estado,edad)=>m.price*.56*Math.max(estado/100,1-edad/60,.24)*1.05;
export function anuncios(s){
  const ahora=mes(s.date),anyo=+s.date.slice(0,4),p=memoria(s),lista=[];
  const posibles=MODELS.filter(m=>m.year<=anyo-4);
  for(let v=0;v<VIDA;v++){
    const k=ahora-v,usados=new Set,dichas=new Set;
    // Las frases pares y las impares se turnan por meses: dos anuncios a la vista no dicen lo mismo.
    const frase=(grupo,t)=>{const F=FRASES[grupo].filter((_,i)=>i%2===k%2);let n=Math.floor(t*F.length);for(let i=0;i<F.length&&dichas.has(F[n]);i++)n=(n+1)%F.length;dichas.add(F[n]);return F[n]};
    for(let i=0;i<9;i++){
      const id=`u${k}-${i}`,r=n=>azar(s.seed+id+n);
      let j=Math.floor(r('m')*posibles.length);while(usados.has(j))j=(j+1)%posibles.length;usados.add(j);
      const m=posibles[j],vend=VENDEDORES[Math.floor(r('v')*VENDEDORES.length)];
      const edad=Math.max(3,Math.min(48,Math.round((anyo-m.year)*(.55+.45*r('e'))))),estado=Math.round(Math.max(38,Math.min(94,97-edad*.9-r('c')*24+vend.nota*1.5)));
      const grupo=estado>78?'bien':estado>58?'medio':'mal',texto=frase(grupo,r('t'));
      const lote=1+Math.floor(r('l')**1.8*4),quedan=lote-(p.vendidos[id]||0);
      if(quedan<1)continue;
      const base=suelo(m,estado,edad),precio=redondea(base*(1.09+r('p')*.2));
      lista.push({id,model:m.id,m,usado:true,estado,edad,lote,quedan,precio,minimo:Math.min(precio,redondea(base*(1.005+.05*(1.4-vend.trato))+.005)),dias:3+Math.floor(r('d')*12),vendedor:vend,
        texto,visto:20+Math.floor(r('w')*480),gusta:Math.floor(r('g')*40),publicado:v?'Publicado el mes pasado':'Publicado este mes',destacado:r('x')>.82});
    }
  }
  return lista;
}
export function nuevos(s){
  const anyo=+s.date.slice(0,4),de=(m,o={})=>{
    const f=o.marca||FABRICA[m.id];
    return {id:'n-'+m.id,model:m.id,m,usado:false,estado:99,edad:0,quedan:50,precio:m.price,dias:Math.ceil(m.lead*30.4375),disponible:m.year<=anyo||s.unlimited,
      vendedor:{id:f,nombre:f,lugar:'Venta de fábrica',nota:4.7,ventas:MODELS.length*9,pro:true,fabrica:true},texto:m.description,publicado:'Siempre en catálogo',...o};
  };
  const l=MODELS.map(m=>de(m));
  if(STOCK.s120)l.push(de(STOCK.s120,{id:'n-dorfler',marca:'Dörfler',titulo:productName(STOCK.s120,s.date)+' a medida',foto:'dorfler',precio:redondea(STOCK.s120.price*1.05),dias:Math.ceil(STOCK.s120.lead*21),texto:'Hecho a mano en los Alpes. Llega antes, cuesta más y las bandejas cierran con un clic precioso.'}));
  if(STOCK.s103)l.push(de(STOCK.s103,{id:'n-bcbb',marca:'BCBB',titulo:'Alta velocidad en oferta',foto:'bcbb',estado:79,precio:redondea(STOCK.s103.price*.74),dias:Math.ceil(STOCK.s103.lead*15),texto:'Bueno, chino, bonito, barato. Las instrucciones vienen en doce idiomas y ninguno es español. Pasará por el taller antes que los demás.'}));
  return l;
}
export const busca=(s,id)=>(id[0]==='u'?anuncios(s):nuevos(s)).find(a=>a.id===id);
export const precioDe=(s,a)=>{const c=memoria(s).chats[a.id];return c?.trato&&c.trato<a.precio?c.trato:a.precio};
// Un regateo por anuncio y mensaje: baja mucho y se ofende, baja poco y acepta.
export function regatea(s,id,oferta){
  const a=busca(s,id);if(!a?.usado)throw Error('En fábrica no se regatea.');
  const p=memoria(s),c=p.chats[id]||={turnos:[]};
  if(c.trato||c.fin)throw Error('Este trato ya está cerrado.');
  if(!Number.isFinite(oferta)||oferta<=0||oferta>a.precio)throw Error('Escribe una oferta por debajo del precio.');
  let texto;
  const intento=c.turnos.filter(t=>t.yo).length;
  c.turnos.push({yo:1,oferta});
  if(oferta>=a.minimo){c.trato=oferta;texto='Venga, hecho. Te lo guardo este mes.'}
  else if(oferta<a.minimo*.72||intento>=2){c.fin=1;texto=intento>=2?'Mira, ya no. Al precio del anuncio o nada.':'¿Pero tú has visto el tren? No vendo carritos. Precio del anuncio.'}
  else{
    const sube=redondea(Math.max(a.minimo,(a.precio+Math.max(oferta,a.minimo))/2));c.contra=sube;
    texto=['Uf, por eso no me llega ni para la grúa.','Me lo han pedido tres esta mañana.','No bajo tanto, que está muy cuidado.'][Math.floor(azar(id+intento)*3)];
  }
  c.turnos.push({texto,contra:c.trato||c.fin?undefined:c.contra});
  const claves=Object.keys(p.chats);if(claves.length>60)delete p.chats[claves[0]];
  return c;
}
export function acepta(s,id){const c=memoria(s).chats[id];if(!c?.contra||c.fin)return;c.trato=c.contra;c.turnos.push({yo:1,oferta:c.contra},{texto:'Trato hecho. Un placer.'})}
export function presupuesto(s,a,n,ya=false){
  const unidad=precioDe(s,a),total=unidad*n*(ya&&!a.usado&&!s.unlimited?1.19:1);
  return {unidad,total,fecha:ya?s.date:addDays(s.date,a.dias)};
}
export function compra(sim,id,n,ya=false){
  const s=sim.s,a=busca(s,id);
  n=Math.floor(n);
  if(!a||a.disponible===false)throw Error('Este anuncio ya no está disponible.');
  if(!(n>=1&&n<=a.quedan))throw Error(a.quedan===1?'Solo queda una unidad.':'Quedan '+a.quedan+' unidades.');
  if(a.usado&&ya)throw Error('El vendedor necesita unos días para el traslado.');
  const q=presupuesto(s,a,n,ya),pedido=sim.encarga({model:a.model,qty:n,cost:q.total,due:q.fecha,now:ya,condition:a.estado,age:a.edad,origen:a.vendedor.nombre});
  if(a.usado){const p=memoria(s);p.vendidos[id]=(p.vendidos[id]||0)+n;for(const k of Object.keys(p.vendidos))if(+k.slice(1).split('-')[0]<mes(s.date)-VIDA)delete p.vendidos[k]}
  return pedido;
}
