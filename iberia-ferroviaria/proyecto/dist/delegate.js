// Fast-forward runs the actual month engine, including every due payment,
// election and incident. Only a successfully validated simulation is adopted.
import * as E from './engine.js';
import * as O from './operations.js';
import * as J from './conexiones.js';
import * as I from './infra.js';

function settleAgenda(s,decisions) {
  const event=J.EVENTS.find(e=>e.id===s.tenfe.game.event?.id);
  if(event){
    const choices=event.choices.map((c,i)=>{
      const x=c.effect;
      // Preserve passenger confidence and avoid taking on new risk.
      const support=['riders','treasury','staff','territory'].reduce((n,k)=>n+(x[k]||0),0);
      const score=support+(x.quality||0)*2+(x.condition||0)-(x.risk||0)*3-(x.delay||0)*6-
        ((x.debt||0)+c.cost-(x.cash||0))*(s.cash<60?1:.35);
      return {c,i,score};
    }).filter(({c})=>c.cost<=Math.max(0,s.cash)).sort((a,b)=>b.score-a.score);
    if(!choices.length)throw Error('Resuelve el suceso en Despacho para poder avanzar.');
    J.decide(s,event.id,choices[0].i);
    decisions.push([s.month,event.title,choices[0].c.label]);
  }
  E.revalidateScene(s);
  for(let i=0;i<32;i++){
    const d=E.pendingDecision(s);
    if(!d)return;
    const possible=d.choices.map((c,index)=>({c,index})).filter(({c})=>!c.disabled&&!c.reason&&(!c.cost||c.cost<=s.cash));
    if(!possible.length)throw Error('Tu decisión es necesaria en «'+d.title+'».');
    const option=possible.find(({c})=>!c.gamble&&!c.cost)||possible[0];
    E.decide(s,d.id,option.index);
    decisions.push([s.month,d.title,option.c.label]);
    E.revalidateScene(s);
  }
  throw Error('Revisa las decisiones del Despacho.');
}

export function advance(original,months) {
  if(![1,3,6,12].includes(months)||!original.tenfe?.game||original.ops?.phase==='running')throw Error('Termina la jornada antes de delegar.');
  E.ensurePlaying(original);
  const s=E.validateSave(original);
  const decisions=[],openings=[],start=s.month;
  let passengers=0,net=0;
  for(let i=0;i<months&&!s.ended;i++){
    const ongoing=I.constructionJobs(s).filter(x=>!x.done);
    settleAgenda(s,decisions);
    if(!O.skipMonth(s))throw Error('Revisa las decisiones pendientes en Despacho.');
    net+=s.last.net;passengers+=s.last.passengers;
    const completed=new Set(I.constructionJobs(s).filter(x=>x.done).map(x=>x.id));
    openings.push(...ongoing.filter(x=>completed.has(x.id)));
  }
  const report={months:s.month-start,decisions,openings,passengers,net,difference:s.cash-original.cash};
  E.log(s,'Gestión delegada',report.months+' meses · '+decisions.length+' decisiones · '+openings.length+' obras terminadas.');
  return {state:E.validateSave(s),report};
}
