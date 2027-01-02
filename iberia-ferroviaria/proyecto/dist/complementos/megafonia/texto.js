// Texto de la megafonía, palabra a palabra, para los subtítulos de la estación.
//
// textos.json (tools/voz-texto/megafonia.py) guarda el texto legible de cada fragmento grabado y la
// hora de sus palabras. Las familias (hora, vía, destino…) comparten plantilla: las palabras de
// delante se cuentan desde el principio y las de detrás desde el final; el nombre va en medio.
let datos;
export const textosVoz=()=>datos||=fetch(new URL('textos.json',import.meta.url)).then(r=>r.ok?r.json():{}).catch(()=>{datos=null;return {}});
const limpia=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
// Lo que ocupa una palabra al decirla: sus sílabas y, algo menos, sus letras.
const peso=w=>{const s=limpia(w);return (s.match(/[aeiouy]+|\d/g)||['']).length+.16*s.replace(/[^a-z\d]/g,'').length+.1};
/** Reparte unas palabras entre dos instantes, por sílabas. Devuelve el comienzo de cada una. */
export function reparte(lista,a,b){
  const p=lista.map((w,i)=>peso(w)+(i===lista.length-1?.5:0)),s=p.reduce((x,y)=>x+y,0)||1;let t=a;
  return p.map(x=>{const q=t;t+=x/s*(b-a);return q});
}
/** Palabras de un fragmento: [[texto, segundo en que empieza, va pegada a la anterior]…] a velocidad normal. */
export function palabras(T,lengua,k,dura){
  const L=T[lengua];if(!L)return [];
  const fam=k[0],q=L[k]||L[fam==='l'?'l'+k[2]:fam]||(fam==='l'?L.lR||L.l:null);if(!q)return [];
  const [texto,pre,post]=q,lista=texto.split(' ');
  if(!post)return lista.map((w,i)=>[w,(pre[i]??0)/100]);
  const v=k.slice(2),en=lengua==='en',valor=fam==='d'||fam==='o'?T.nombres[v]||v:en&&(fam==='h'||fam==='m')?(fam==='m'?':':'')+v.padStart(2,'0'):v;
  const h=lista.findIndex(w=>w.includes('{}')),r=lista.slice(0,h).map((w,i)=>[w,pre[i]/100]);
  const medio=lista[h].replace('{}',valor).split(' '),fin=dura-(post.length?post[0]/100:.04);
  reparte(medio,pre[h]/100,fin).forEach((t,i)=>r.push([medio[i],t,medio[i][0]===':']));
  lista.slice(h+1).forEach((w,i)=>r.push([w,dura-post[i]/100]));
  return r;
}
