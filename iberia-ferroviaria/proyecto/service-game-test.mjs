import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as E from './dist/engine.js';
import * as U from './dist/tenfe.js';
import * as J from './dist/conexiones.js';
import * as I from './dist/infra.js';
import * as O from './dist/operations.js';
import * as S from './dist/schedule.js';
import * as Lines from './dist/lines.js';
import * as Delegate from './dist/delegate.js';
import * as Board from './dist/station-board.js';
import {PROJECTS,MODEL} from './dist/data.js';

function game(era='2022',seed=12345){
  const s=E.initialState(seed);
  U.begin(s,{rules:'conexiones',era,difficulty:'relajada'});
  O.ensureOps(s);s.ops.day=era==='2022'?3:14;s.started=true;
  return E.validateSave(s);
}
const initial=game(),s=structuredClone(initial);
assert.equal(E.gameDate(s),'2022-01-03');
assert.equal(s.routes.filter(r=>r.active).length,5);
assert(E.balance(s).net>0);
assert.equal(I.publicWorks(s).length,7);
assert.equal(I.occupiedCrews(s),0);
assert(I.publicWorks(s).every(j=>j.segments.length&&!j.done));
assert.equal(PROJECTS.filter(d=>!I.constructionJobs(s).some(p=>p.id===d.id)).length,7);
const runs=O.servicePlan(s).filter(t=>t.real);
assert(runs.length>25);
for(const t of runs){
  assert(S.routeTrips('L',t.route).some(x=>x.key===t.id&&x.start===t.dep&&x.end===t.scheduled));
}
const before=structuredClone(s);
const draft=Lines.draftFor(s,'',['mad','seg','vll']);
const q=Lines.preview(s,draft);
assert.equal(q.reason,'');
assert(q.lot.path.ok&&q.lot.units<=q.lot.free&&q.forecast.net>0);
assert.deepEqual(s,before,'el presupuesto no modifica el estado');
for(const invalid of [{via:['mad','mad']},{via:['mad','missing']},{frequency:0},{frequency:14},{first:1},{first:510,last:515},{fare:NaN},{fare:160},{name:'<invalid>'},{color:'#000'}]){
  assert.throws(()=>Lines.commit(s,{...draft,...invalid}));
  assert.deepEqual(s,before);
}
const r=Lines.commit(s,draft);
assert.equal(s.cash,before.cash-4);
assert(r.active&&r.designed);
assert.equal(r.units,q.lot.units);
assert.throws(()=>Lines.commit(s,{...draft,via:[...draft.via].reverse()}),/misma/);
assert.equal(E.metrics(s,r).net,q.forecast.net);
const custom=O.servicePlan(s).filter(t=>t.route===r.id);
assert.equal(custom.length,6);
for(const t of custom){
  assert.deepEqual(t.calls.map(x=>x.id),t.direction?['vll','seg','mad']:draft.via);
  assert.equal(t.calls[1].dep-t.calls[1].arr,2);
  assert.equal(t.calls[2].arr,t.arrival);
  assert.equal(t.calls[0].dep,t.dep);
  const p=O.tripPosition(t,t.calls[1].arr+1);
  assert(p.stopped);
  assert(Math.hypot(p.lon-I.NODES.seg.lon,p.lat-I.NODES.seg.lat)<.02);
}
const edit=Lines.draftFor(s,r.id);
const modified=Lines.commit(s,{...edit,name:'Castilla',color:Lines.COLORS[2],first:485,last:1130,frequency:4});
assert.equal(modified.id,r.id);
assert.equal(s.cash,before.cash-4);
assert.equal(O.servicePlan(s).filter(t=>t.route===r.id).length,8);
assert.equal(O.servicePlan(s).find(t=>t.route===r.id).dep,485);
assert.equal(E.validateSave(s).routes.at(-1).name,'Castilla');
const tampered=structuredClone(s);tampered.routes.at(-1).via=['mad','seg','seg','vll'];
assert.throws(()=>E.validateSave(tampered));
assert.equal(E.available(s,s.fleet.find(f=>f.id===modified.fleet)),q.lot.free-modified.units);
O.startDay(s);
assert.equal(s.ops.phase,'running');
assert.throws(()=>Lines.commit(s,edit),/jornada/);
assert.throws(()=>Delegate.advance(s,1),/jornada/);
s.ops.minute=O.dayBounds(O.servicePlan(s)).last;O.endDay(s);O.nextDay(s);
assert.equal(s.ops.day,4);
console.log('✓ Servicio planificado, paradas reales, rotación, edición, costes y guardado.');
const historic=structuredClone(initial);
historic.month=22;historic.ops.day=28;E.advanceInfra(historic);
const pajares=x=>I.publicWorks(x).find(j=>j.id==='pajares');
assert(!pajares(historic).done);
const gap=()=>E.routeCheck(historic,{via:['leo','ovi']},MODEL.s130).minutes;
const oldTime=gap();
historic.ops.phase='review';O.nextDay(historic);
assert.equal(E.gameDate(historic),'2023-11-29');
assert(pajares(historic).done);
assert(gap()<oldTime);
assert.deepEqual(E.advanceInfra(historic),[]);
assert.throws(()=>E.prioritise(initial,'pajares'),/histórico/);
const now=game('2026');
assert.equal(E.gameDate(now),'2026-10-14');
assert.equal(I.publicWorks(now).filter(p=>p.done).length,5);
assert(now.fleet.some(f=>f.model==='s106f'&&f.qty>0));
assert.equal(I.occupiedCrews(now),0);
const investment=E.priorityQuote(now,'basque');
E.prioritise(now,'basque');
assert.equal(I.publicWorks(E.validateSave(now)).find(j=>j.id==='basque').due,investment.due);
assert.throws(()=>E.prioritise(now,'basque'));
assert.throws(()=>E.startProject(now,'basque'));
const quote=E.projectQuote(now,'cartagena');
E.startProject(now,'cartagena');
assert.equal(now.projects[0].due,quote.due);
const reserve=E.priorityQuote(now,'cartagena');
E.prioritise(now,'cartagena');
assert.equal(now.projects[0].due,reserve.due);
const original=structuredClone(now),year=Delegate.advance(now,12);
assert.deepEqual(now,original);
assert.equal(year.report.months,12);
assert.equal(year.state.month,69);
assert(year.report.decisions.length>=11);
let x=year.state;
for(let i=0;i<3;i++)x=Delegate.advance(x,12).state;
assert(x.projects.find(p=>p.id==='cartagena').done);
assert(I.publicWorks(x).filter(j=>j.forecast).every(p=>p.done));
assert(x.infra.t[I.TRAMOS.find(t=>t.plan==='cartagena').id].b);
assert.equal(I.occupiedCrews(x),0);
const mega=structuredClone(initial);
J.startMega(mega,'control');J.continueMega(mega,'control');
const after=Delegate.advance(mega,3).state;
assert(after.tenfe.megas[0].stage>=2);
assert.equal(after.tenfe.megas[0].paid,34);
assert.equal(after.tenfe.megas[0].due,0,'la siguiente fase espera al hito de viajeros');
after.tenfe.milestones=['andenes'];
const built=Delegate.advance(after,6).state;
assert.equal(built.tenfe.megas[0].stage,4);
assert.equal(built.tenfe.megas[0].paid,62);
assert.equal(I.occupiedCrews(built),0);
console.log('✓ Calendario, Pajares, Avril, obras públicas, aportaciones, proyectos y continuidad automática.');
const data=JSON.parse(fs.readFileSync(new URL('./dist/assets/renfe.json',import.meta.url)));
assert.equal(data.stations.length,1502);
assert.deepEqual(data.journeys.map(d=>d.length),[6186,4928,4931]);
for(const [day,journeys] of data.journeys.entries()){
  for(const source of [0,1])assert.equal(journeys.filter(r=>r[2]===source).length,data.sources[source].counts[day]);
  for(const [,,,calls] of journeys){
    assert(calls.length>=8&&calls.length%4===0);
    for(let i=0;i<calls.length;i+=4){
      assert(data.stations[calls[i]]);
      assert(calls[i+1]<=calls[i+2]);
      if(i)assert(calls[i+1]>=calls[i-2]);
    }
  }
}
const example=Board.find(data,Board.defaults())[0];
assert.deepEqual([example.number,example.dep,example.arr],['03063',387,590]);
const template=Board.template(data,0,example);
assert.deepEqual(template.via,['mad','cal','zar','bcn']);
const realLine=Lines.commit(initial,{...Lines.draftFor(initial),...template});
assert.equal(O.servicePlan(initial).find(t=>t.route===realLine.id).dep,387);
const commuter=Board.find(data,{...Board.defaults(),from:'Atocha Cercanias',to:'',type:'local'});
assert(commuter.length>300&&commuter.every(r=>r.local));
for(const row of commuter){
  const calls=data.journeys[0][row.id][3];
  assert(!(calls[row.start+3]&1)&&!(calls[row.end+3]&2));
}
assert.equal(Board.find(data,{...Board.defaults(),from:'Sants',to:'Atocha',type:'local'}).length,0);
console.log('✓ Las 16.045 circulaciones tienen sus paradas ordenadas. Búsqueda, restricciones y plantilla GTFS verificadas.');
