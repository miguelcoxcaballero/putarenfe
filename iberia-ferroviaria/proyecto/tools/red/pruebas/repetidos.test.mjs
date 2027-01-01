import test from 'node:test';
import assert from 'node:assert/strict';
import {catalogo} from './archivo.mjs';

const cat=await catalogo();
test('Un número de tren no circula dos veces a la vez por las mismas estaciones',()=>{
  for(let day=0;day<cat.feed.dates.length;day++){
    const numbers=new Map(),bad=[];
    for(const r of cat.day(day).rows){
      if(r.section||r.bus||r.rival)continue;
      for(const o of numbers.get(r.number)||[]){
        if(Math.min(o.arr,r.arr)<=Math.max(o.dep,r.dep))continue;
        let n=0,q=0;
        const [long,part]=o.calls.length>r.calls.length?[o,r]:[r,o];
        for(let i=0;i<part.calls.length;i+=4){
          let k=q;while(k<long.calls.length&&long.calls[k]!==part.calls[i])k+=4;
          if(k<long.calls.length){n++;q=k+4}
        }
        if(n>1)bad.push(r.number);
      }
      numbers.has(r.number)?numbers.get(r.number).push(r):numbers.set(r.number,[r]);
    }
    assert.deepEqual(bad,[],cat.feed.dates[day]);
  }
});
