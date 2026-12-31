import {ERA} from './material.js';
import {initial,date,num,money,pct} from './ui.js';

export const sectionNames=['Portada','Red','Economía','Sociedad','Material','Obras'];
export const historyInfo={
  '2022-07-19':{title:'Extremadura estrena trenes rápidos entre Plasencia y Badajoz',lead:'El nuevo itinerario reduce el tiempo de viaje por Cáceres y Mérida. El trazado entra en servicio con tracción diésel.',image:'rescate/territorio-extremadura'},
  '2022-07-21':{title:'Burgos se incorpora a la red de alta velocidad',lead:'La nueva conexión con Venta de Baños abre una segunda puerta ferroviaria hacia el norte.',image:'train-photos/112'},
  '2022-12-20':{title:'El primer AVE comercial llega a Murcia',lead:'El nuevo enlace con Elche permite viajar a Madrid por vías de ancho estándar.',image:'train-photos/103'},
  '2023-11-29':{title:'Pajares abre una nueva puerta a Asturias bajo la cordillera',lead:'La variante entre La Robla y Pola de Lena evita la histórica rampa. Los servicios comerciales arrancan tras la inauguración.',image:'rescate/evento-tuneles',paragraphs:[
    'La cordillera Cantábrica ya tiene un paso de alta velocidad. La pieza central son los dos túneles de base, de cerca de 25 kilómetros cada uno. La nueva infraestructura permite dejar atrás las curvas de la rampa para buena parte de las circulaciones de viajeros.',
    'La apertura no elimina la línea histórica. En el mapa conviven los dos itinerarios y los trenes que ya estaban en marcha terminan su servicio. Los siguientes salen con los tiempos recalculados.',
    'Para seguir más allá de Pola de Lena hay que tener en cuenta el ancho de vía. La compañía puede utilizar material de ancho variable y aprovechar el cambiador.']},
  '2023-12-14':{title:'La catenaria llega al nuevo corredor extremeño',lead:'El recorrido Plasencia–Badajoz admite trenes compatibles con 25 kV. La continuidad eléctrica hacia Madrid sigue pendiente.',image:'rescate/territorio-extremadura'},
  almeria:{title:'La alta velocidad llega a Almería desde Murcia',lead:'La apertura del tramo por Lorca extiende el corredor mediterráneo hacia el sur.',image:'rescate/mega-mediterraneo'},
  basque:{title:'La Y vasca une las tres capitales',lead:'La conexión por Bergara permite organizar servicios rápidos entre Vitoria-Gasteiz, Bilbao y Donostia.',image:'rescate/mega-estacion',paragraphs:[
    'Dos ramas recorren las montañas vascas desde el nudo de Bergara hasta Bilbao y Donostia. Una tercera enlaza con la llanada alavesa. El nuevo trazado ya aparece como vía en servicio.',
    'El reto siguiente será decidir qué ciudades ganan trenes directos y qué combinaciones pasarán por un transbordo. La frecuencia y el tiempo de espera en las estaciones pesarán tanto como la velocidad punta.']}
};
export function publish(s,story){
  if(story.key&&s.press.some(n=>n.key===story.key))return null;
  const item={id:'p'+s.nextNews++,date:s.date,section:'Red',place:'Madrid',kind:'simulation',read:false,weight:1,paragraphs:[],...story};
  s.press.unshift(item);
  if(s.press.length>180){
    const remove=s.press.findLastIndex(n=>!n.permanent);
    if(remove>=0)s.press.splice(remove,1);
  }
  return item;
}
export function brandEdition(s){
  return publish(s,{
    key:'2027-marca',date:ERA,permanent:true,weight:5,section:'Material',kind:'scenario',
    topic:'Especial de Año Nuevo',title:'Ten fe cambia de piel y se despide de Alvia',
    lead:'La compañía estrena el azul noche en alta velocidad, reúne la larga distancia bajo Intercity y recupera Regional. El emblema de la vía rota llega a la flota.',
    image:'poster/anden',caption:'Un tren de alta velocidad con la nueva librea de ten fe. Recreación de la edición de 2027.',
    paragraphs:[
      'Las primeras circulaciones del año salen con una imagen distinta. Una vía con el carril partido forma la nueva galleta de ten fe. El dibujo aparece junto al nombre de la compañía en trenes, carteles y comunicaciones.',
      'AVE conserva su nombre y pasa a vestir de azul profundo con bandas diagonales. Avlo mantiene las tarifas de bajo coste y suma trazos turquesa. Los círculos enlazados distinguen a los Avant de media distancia y alta velocidad.',
      'Alvia deja paso a Intercity. Las series de rodadura desplazable seguirán entrando en vías de dos anchos. Regional reúne Media Distancia, Regional Exprés y Proximidad. Los dos servicios comparten una base ciruela, con motivos naranjas propios de cada familia.',
      'En el Mediterráneo, Euromed se integra en AVE tras una transición como AVE Euromed. El rojo identifica a Cercanías. Las redes territoriales conservan sus identificadores.',
      'La renovación se aplica hoy a toda la flota de esta partida. Los billetes, el mantenimiento, las reservas y los horarios no cambian por la pintura.'
    ],
    link:{type:'fleet',caption:'Compara las dos libreas'},brand:true
  });
}
export function historicEdition(s,job){
  const item=historyInfo[job.id]||historyInfo[job.date]||{title:job.name+' abre al tráfico',lead:'El corredor suma una conexión a la red ferroviaria.'};
  const source=job.forecast?'Previsión del escenario':'Cronología ferroviaria';
  const lines=job.segments?.length||1;
  return publish(s,{key:'public-'+job.id,date:job.date,section:'Obras',topic:source,weight:4,permanent:true,
    kind:job.forecast?'forecast':'history',...item,place:job.id==='basque'?'Vitoria-Gasteiz':job.id==='pajares'?'Oviedo':'Madrid',
    paragraphs:item.paragraphs||[item.lead,'La nueva configuración ya está disponible para las líneas de la compañía. Revisa las cabeceras, el ancho de vía y la alimentación de los trenes al preparar el horario.'],
    link:{type:'job',id:job.id,caption:'Ver el corredor'}});
}
export function initialEdition(s){
  publish(s,{title:s.services.length?'La red afronta su próximo cambio de horarios':'Una nueva operadora prepara sus primeras salidas',
    lead:s.services.length?'La dirección de ten fe revisa las frecuencias de '+s.services.length+' servicios y busca conexiones para las ciudades que siguen sin enlace.':'Las vías están disponibles. La dirección tendrá que reunir trenes, horarios y tarifas para entrar en servicio.',
    image:'poster/sierra',section:'Red',read:true,topic:'Inicio de la campaña',paragraphs:[
      'Los trenes de la compañía se distinguen en el mapa por el color de cada línea. Los servicios publicados aparecen en el buscador de horarios con su fecha de referencia.',
      'Las obras públicas cuentan con financiación propia y avanzan aunque la compañía dedique su presupuesto a otras inversiones. Los fondos que aporta la empresa a una construcción nueva sí salen de la caja.',
      'En los próximos meses, el diario seguirá las inauguraciones, los retrasos de obra y los resultados de explotación de cada corredor.'],link:{type:'new-line',caption:'Preparar una línea'}});
  if(s.date>=ERA)brandEdition(s);
}
export function monthlyEdition(s,r){
  const result=r.income-r.expenses;
  const quarter=Number(r.month.slice(5,7))%3===0;
  if(!quarter&&s.reports.length>2)return null;
  const period=date(r.month+'-01','month');
  return publish(s,{title:'Ten fe cierra '+period+' con '+money(Math.abs(result))+(result>=0?' de beneficio operativo':' de pérdidas'),
    section:'Economía',topic:'Resultados',lead:'La compañía transportó '+num(r.riders)+' viajeros'+(r.tonnes?' y '+num(r.tonnes)+' toneladas netas de mercancías':'')+' en '+num(r.trips)+' circulaciones. La puntualidad se situó en el '+pct(r.punctuality/100,1)+'.',
    image:'rescate/evento-auditoria',weight:2,paragraphs:[
      'Los ingresos de explotación alcanzaron '+money(r.income,2)+' y los gastos, '+money(r.expenses,2)+'. En esta cifra entran la energía, el canon de acceso, los salarios, el mantenimiento y el coste del material alquilado.',
      'La inversión del mes ascendió a '+money(r.invested,2)+'. La caja disponible al cierre quedó en '+money(r.cash,2)+'.',
      r.top?'La línea con más viajeros fue '+r.top.name+', con '+num(r.top.riders)+' personas.':r.teu?'Las terminales movieron el equivalente a '+num(r.teu)+' contenedores de veinte pies.':'En el periodo no se programaron servicios comerciales.'
    ],link:{type:'finances',caption:'Consultar las cuentas'}});
}

// Redacción de los hitos de la partida. Una edición vieja conserva el texto
// de aquel cierre aunque más tarde cambie la dirección de la compañía.
export function careerEdition(s,r){
  const stories=[],c=r.subida,a=r.informeAnual;
  if(c){
    stories.push(publish(s,{key:'carrera-'+c.n,section:'Sociedad',topic:'La compañía · Nivel '+c.n,
      title:c.titulo,lead:c.texto,place:'España',weight:3,image:'rescate/hito',
      paragraphs:[c.lema,'«'+c.cita.texto+'» ('+c.cita.quien+').',c.premio.texto,c.placa],
      link:{type:'direction',caption:'Progreso de la compañía'}}));
  }
  if(a){
    stories.push(publish(s,{key:'anual-'+a.anio,section:'Economía',topic:'Anuario '+a.anio,place:'España',
      title:a.titular,lead:a.titulares[0]?.texto||a.valoracion.calificacion,weight:4,image:'poster/sierra',
      paragraphs:[...a.titulares.slice(1).map(t=>t.texto),a.pueblo?.texto,a.linea?.texto,a.patinazo?.texto,
        ...a.valoracion.texto].filter(Boolean),link:{type:'annual',caption:'Informe de gestión'}}));
  }
  if(!a&&!c&&r.cumplidos.length){
    const e=r.cumplidos[0];
    stories.push(publish(s,{topic:'Encargo cumplido',weight:2,place:e.donde||'España',section:'Sociedad',
      title:e.titulo,lead:e.pide.quien+' da por cumplido el compromiso de ten fe.',image:'poster/anden',
      paragraphs:[e.texto,e.objetivo?.texto,e.premio].filter(Boolean),link:{type:'commissions',caption:'Ver encargos'}}));
  }
  return stories.filter(Boolean);
}
