import test from 'node:test';
import assert from 'node:assert/strict';
import {catalogo} from './archivo.mjs';
import {panels,actions} from '../../../dist/red/consejo.js';
import {Simulation,coaching} from '../../../dist/red/partida.js';
import {actors,subjects,situation,voices} from '../../../dist/red/voces.js';
import {SCENARIOS} from '../../../dist/red/campanas.js';
const cat=await catalogo();
test('El consejo ofrece una intervención completa por situación, intérprete y ánimo',()=>{
  let found=0;
  assert.equal(voices.size,412);
  for(const person of actors)for(const topic in subjects)for(const mood of ['happy','proud','angry','worried','determined','disappointed','surprised']){
    const q=situation(person.id,topic,mood);
    assert.ok(q.url.endsWith('.mp3')&&q.duration>0&&q.text.length>0);
    found++;
  }
  assert.equal(found,315);
});
test('Las cinco prácticas y la primera línea sugerida funcionan en los siete escenarios',()=>{
  for(const scene of SCENARIOS){
    const sim=Simulation.start(cat,{id:scene.id},1828);
    const g={sim,s:sim.s,cat,open(){},photos:{image:()=>''}};
    for(const q of coaching){
      const p=panels.guide(g,{id:q.id});
      assert.ok(p.title&&p.content&&p.footer);
      assert.doesNotMatch(p.content,/NaN|undefined|infinito/);
      if(q.id==='line'){
        const ids=[...p.content.matchAll(/data-do="learn-line" data-id="(.*?)"/g)].map(r=>r[1]);
        assert.ok(ids.length>=2);
        for(const id of ids){
          actions['learn-line'](g,id);
          const op=g.line.snapshot;
          assert.ok(!op.blocked&&op.plan.ok,scene.id+' '+id+' '+op.blocked);
        }
        actions['learn-line'](g,ids[0]);
        const l=sim.saveService(g.line.draft);
        assert.equal(l.id,g.s.services.at(-1).id);
      }
    }
    for(let i=0;i<5;i++){
      const n=panels.boardroom(g,{topic:i});
      assert.doesNotMatch(n.content,/NaN|undefined|infinito/);
      assert.ok(n.footer);
    }
  }
});
