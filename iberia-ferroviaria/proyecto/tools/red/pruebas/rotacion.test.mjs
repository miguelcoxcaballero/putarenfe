import test from 'node:test';
import assert from 'node:assert/strict';
import {catalogo,leer} from './archivo.mjs';

const dia='2027-01-12';
async function prepara(codigo){
  const {visitDayBoard,visitBoard}=await import('../../../dist/red/circulacion.js');
  const {normalise,simulateTraffic}=await import('../../../dist/estaciones/layout.js');
  const {Rotaciones}=await import('../../../dist/estaciones/rotacion.js');
  const cat=await catalogo(),layout=normalise(await leer('estaciones/planos/'+codigo+'.json')),id=cat.byCode[codigo].id;
  const rot=new Rotaciones(layout,(iso,m,ll)=>visitDayBoard(cat,null,id,iso,m,'real',ll));
  const filas=(iso,m,antes)=>simulateTraffic(layout,{...visitBoard(cat,null,id,iso,m,'real'),minute:m,date:iso,plan:rot.de(iso,m)},antes);
  return {cat,layout,id,rot,filas};
}
for(const [codigo,noche] of [['03216',3],['60000',6],['71801',3],['17000',4],['65000',0]])test('Rotación de trenes en '+codigo,async()=>{
  const {stageTrains}=await import('../../../dist/estaciones/fleet.js');
  const {rot,filas,layout}=await prepara(codigo);
  const t0=performance.now(),plan=rot.de(dia,600),ms=performance.now()-t0;
  const giros=[...plan.values()].filter(p=>p.llega!=null),parejas=new Set(giros.map(p=>p.a));
  for(const p of giros)assert.ok(p.sale>p.llega&&plan.has(p.de)&&plan.has(p.a)&&plan.get(p.de).via===p.via);
  const duermen=[...parejas].filter(k=>{const p=plan.get(k);return p.llega<0&&p.sale>240});
  // Nadie coincide en la misma vía.
  let choques=0,total=0;const por=new Map();
  for(const k of parejas){const p=plan.get(k),v=p.nivel+'|'+p.via;if(!por.has(v))por.set(v,[]);por.get(v).push(p)}
  for(const L of por.values()){L.sort((a,b)=>a.llega-b.llega);for(let i=1;i<L.length;i++){total++;if(L[i].llega<L[i-1].sale)choques++}}
  // Un día de visita minuto a minuto: los trenes que aparecen vienen de fuera de la estación.
  let antes=new Map(),salto=0,vistos=0,rows,max=0;
  for(let m=600;m<1080;m+=.1){
    if(!rows||Math.abs(m%7.5)<.1)rows=filas(dia,m,rows);
    const ahora=new Map(stageTrains(layout,rows,m,dia,20).filter(t=>t.inScene).map(t=>[t.key,t]));
    for(const [k,t] of ahora)if(!antes.has(k)&&m>600){vistos++;if(Math.abs(t.offset)<5)salto++}
    for(const [k,t] of antes)if(!ahora.has(k)&&Math.abs(t.offset)<5)salto++;
    max=Math.max(max,ahora.size);antes=ahora;
  }
  console.log(codigo,`plan ${ms.toFixed(0)} ms`,'servicios',plan.size,'parejas',parejas.size,'noche',duermen.length,'choques',choques,'entradas vistas',vistos,'apariciones',salto,'a la vez',max);
  assert.ok(duermen.length>=noche);assert.equal(choques,0);assert.ok(salto<=vistos*.02);
});

for(const [codigo,lengua,min1,min30] of [['03216','va',.98,.85],['60000',null,.97,.8],['71801','ca',.9,.35],['17000',null,.85,.3],['61200',null,.95,.9]])test('Megafonía en fila en '+codigo,async()=>{
  const {Guion,CIERRE}=await import('../../../dist/complementos/megafonia/guion.js');
  const {runIn}=await import('../../../dist/estaciones/replay.js');
  const {filas}=await prepara(codigo),voz=l=>leer('complementos/megafonia/voz-'+l+'.json');
  const indices={es:await voz('es'),en:await voz('en'),propia:lengua&&await voz(lengua)};
  for(const [ritmo,minimo] of [[1,min1],[5,min30],[15,min30],[30,min30]]){
    const g=new Guion(indices),dichos=new Map();let rows,mudos=new Set(),quiere=new Set(),ms=0,veces=0,desfase=0;
    for(let m=540;m<660;m+=Math.max(.02,.0042*ritmo)){
      if(!rows||Math.floor(m/7.5)!==Math.floor((m-.0042*ritmo)/7.5))rows=filas(dia,m,rows);
      const t=performance.now(),A=g.traza(rows,m,ritmo,dia);ms+=performance.now()-t;veces++;
      for(const a of A)if(a.inicio<=m&&!dichos.has(a.clave)){
        dichos.set(a.clave,a);if(a.relleno)continue;quiere.add(a.clave);
        const r=rows.find(r=>r.key===a.clave.slice(0,-1)),{llega,sale}=r.estancia;
        // El tren asoma al empezar su aviso y las puertas cierran al acabar el de salida.
        desfase=Math.max(desfase,Math.abs(a.entra?llega-runIn(r)/60-a.inicio:sale-CIERRE-a.fin));
      }
      for(const [k,h] of g.hechos)if(h.mudo&&h.p>=540.4){quiere.add(k);if(!mudos.has(k)&&process.env.VER)console.log('mudo',k,h.p.toFixed(2),'en',m.toFixed(2));mudos.add(k)}
    }
    const L=[...dichos.values()].sort((a,b)=>a.inicio-b.inicio);let pisa=0;
    for(let i=1;i<L.length;i++)if(L[i].inicio<L[i-1].fin-1e-6)pisa++;
    const suenan=1-mudos.size/Math.max(1,quiere.size),niv=[0,1,2,3,4].map(n=>L.filter(a=>a.nivel===n).length).join('/');
    console.log(codigo,'x'+ritmo,'avisos',L.length,'niveles',niv,'pisan',pisa,'suenan',(suenan*100).toFixed(0)+'%','desfase',(desfase*60).toFixed(2)+' s',(ms/veces).toFixed(2)+' ms');
    assert.equal(pisa,0);assert.ok(desfase*60<.3);assert.ok(suenan>=minimo,'suenan '+suenan);
  }
});
