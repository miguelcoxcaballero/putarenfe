// Por dónde se entra a cada tren: el acceso del vestíbulo que lleva a su vía. Sale del plano
// («Vías 3 y 4», «Acceso a Rodalies», el control de equipajes), no de una lista aparte.
const LOCAL=/cercan|rodali|retardi/i,MEDIA=/media distancia|regional/i;
const numeros=s=>{
  if(!/v[ií]as?\b/i.test(s))return null;
  const v=String(s).replace(/^.*?v[ií]as?\b/i,''),a=/(\d+)\s*(?:a|-|–)\s*(\d+)/.exec(v);
  if(a){const r=[];for(let i=+a[1];i<=+a[2];i++)r.push(i);return r}
  return (v.match(/\d+/g)||[]).map(Number);
};
const local=r=>r.type==='cer'||!!r.local||LOCAL.test(r.product||'')||/^(C|R|RT|RL|S|T)-?\d/i.test(r.line||r.product||'');
const media=r=>/media|regional|^md|^rg|intercity regional/i.test(r.product||'');
const memoria=new WeakMap();
function plano(layout){
  if(!layout)return null;
  let p=memoria.get(layout);if(p)return p;
  const f=(layout.levels||[]).flatMap(l=>(l.features||[]).map(q=>({...q,nivel:l}))),porVia=new Map(),puertas=[];
  for(const q of f){
    if(q.kind!=='gate'&&q.kind!=='check')continue;
    const n=q.name||'',v=numeros(n);
    if(v?.length){for(const k of v)if(!porVia.has(k))porVia.set(k,v.length>1?v.join(' y '):String(v[0]))}
    else puertas.push({tipo:q.kind==='check'?'av':LOCAL.test(n)?'cer':MEDIA.test(n)?'md':'otro',n});
  }
  p={porVia,tipos:new Set(puertas.map(q=>q.tipo)),tarjeta:puertas};
  // Solo merece la pena decirlo si hay más de una puerta donde elegir.
  p.varios=new Set(porVia.values()).size>1||p.tipos.size>1&&(p.tipos.has('av'));
  memoria.set(layout,p);return p;
}
export const variosAccesos=layout=>!!plano(layout)?.varios;
// {n:'3 y 4', tipo:'vias'} o {tipo:'av'|'cer'|'md'}; con `texto`, ya escrito para un panel de letras.
export function accesoDe(layout,r,texto=false){
  const p=plano(layout);if(!p?.varios||!r)return texto?'':null;
  const v=Number.parseInt(r.platform??r.track?.n),red=/^7/.test(String(layout.id||''))?'Retardies':'Cercanías';
  let q=null;
  if(!local(r)&&p.porVia.has(v))q={tipo:'vias',n:p.porVia.get(v)};
  else if(local(r))q=p.tipos.has('cer')?{tipo:'cer'}:null;
  else if(media(r)&&p.tipos.has('md'))q={tipo:'md'};
  else if(p.tipos.has('av')&&(r.track?.gauge===1435||r.gauge===1435||/^av|ouioui|yair|euromed|intercity|alvia/i.test(r.product||'')))q={tipo:'av'};
  else if(p.tipos.has('md'))q={tipo:'md'};
  if(!q)return texto?'':null;
  q.texto=q.tipo==='vias'?'Acceso '+q.n:q.tipo==='cer'?red:q.tipo==='av'?'Alta velocidad':'Regionales';
  return texto?(q.tipo==='vias'?q.texto:'Acceso '+q.texto):q;
}
