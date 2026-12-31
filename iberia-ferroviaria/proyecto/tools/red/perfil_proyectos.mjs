// Cruza geometría OSM con MDT05, agrupa las intervenciones y marca los
// intervalos reconstruidos para no confundirlos con obras cartografiadas.
// NODE_USE_ENV_PROXY=1 node tools/red/perfil_proyectos.mjs /ruta/cache [--local]
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {standard,horizontal,design} from '../../dist/red/alineacion.js';
import {distance,indexAt,Ground,thinPath} from '../../dist/red/geo.js';
import {fullProfile} from '../../dist/red/lidar.js';
const source=new URL('../../dist/red/atlas/',import.meta.url);
const dir=process.argv[2]+'/proyectos';
const {nodes,rows}=JSON.parse(await readFile(dir+'/ejes.json'));
const ground=await Ground.unpack('peninsula',true,await readFile(new URL('peninsula-terreno.bin',source)));
const old=fetch,local=process.argv.includes('--local');
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
let count=0;await mkdir(dir+'/mdt',{recursive:true});
// Caché por WKT para poder repetir los cálculos sin golpear el servicio.
globalThis.fetch=async (url,args)=>{
  const key=createHash('sha256').update(url+args.body).digest('hex');
  const path=dir+'/mdt/'+key+'.json';
  try{return new Response(await readFile(path))}catch{}
  if(local)throw Error('Falta el perfil en la caché');
  for(let i=0;i<3;i++){
    try{
      const answer=await old(url,args);
      if(!answer.ok)throw Error('HTTP '+answer.status);
      const data=await answer.json();
      if(!data.values?.length||!data.distancias_sub?.length)throw Error('Perfil incompleto');
      const buf=JSON.stringify(data);
      await writeFile(path,buf);
      count++;
      return new Response(buf);
    }catch(error){
      if(i===2)throw error;
      await sleep(900*(i+1));
    }
  }
};
const round=x=>Math.round(x*1000)/1000;
const lengthsByType=()=>({via:0,obra:0,propuesta:0,calculo:0,base:0});
function model(row){
  const norm=standard(row);
  const pts=[],spans=[],shape=[],types=lengthsByType(),wayIds=new Set();
  let km=0;
  for(const [a,b,kind,type,wid] of row.edges){
    if(wid)wayIds.add(wid);
    const d=distance(a,b);
    let line=[a,b];
    if(kind==='calculo'&&d>.32){
      const via=row.plan==='cerdedo'?[a,...row.pts.slice(1,-1),b]:[a,b];
      line=horizontal(ground,via,norm,{purpose:'balanced'});
    }
    const before=km;
    if(!pts.length)pts.push(line[0]);
    for(const pt of line.slice(1)){
      const delta=distance(pts.at(-1),pt);
      if(delta>.000001){pts.push(pt);km+=delta}
    }
    types[kind]+=km-before;
    const reg=(list,value)=>{
      const last=list.at(-1);
      if(last&&value===last[2])last[1]=km;
      else list.push([before,km,value]);
    };
    reg(spans,kind);
    // Las relaciones propuestas no siempre clasifican túneles y puentes.
    // Una etiqueta positiva obliga a respetar los emboquilles cartográficos.
    reg(shape,type||(['via','obra'].includes(kind)?0:-1));
  }
  for(const key in types)types[key]=round(types[key]);
  const band=shape.map(a=>a[0]).concat(km);
  const observed=d=>shape[indexAt(band,d)]?.[2]??-1;
  return {pts,spans,shape,types,observed,norm,wayIds:[...wayIds]};
}
const results={};
for(const row of rows.slice().sort((a,b)=>['basque','','almeria'].indexOf(b.plan)-['basque','','almeria'].indexOf(a.plan))){
  const {pts,spans,types,observed,norm,wayIds}=model(row);
  let profile=null;
  try{profile=await fullProfile(pts,null,new AbortController().signal)}
  catch(e){if(!local)console.error(row.id,e.message)}
  const out=design(ground,pts,norm,profile,observed);
  out.survey=profile?{level:'mdt05',step:5,count:profile.count,coverage:profile.coverage}:out.survey;
  const {id,a,b,plan,connector}=row;
  const meta={id,a,b,plan,connector,types,spans:spans.map(([u,v,f])=>[round(u),round(v),f]),ways:wayIds};
  // El radio mínimo de una polilínea OSM no permite certificar el radio
  // ferroviario. Las velocidades son máximos de juego con accesos más lentos.
  delete out.minRadius;delete out.valid;delete out.errors;
  out.pts=thinPath(pts,.004).map(t=>t.map(x=>+x.toFixed(7)));
  results[id]={...meta,...out};
  console.log(id,profile?.count||'atlas','km',out.km,'túnel',out.tunnels,'viaducto',out.bridges,'máx',out.maxGrade,'calc',types.calculo,'solicitudes',count);
}
const data={schema:1,nodes,results};
const packed=gzipSync(JSON.stringify(data),{level:9,mtime:0});
const file=new URL('proyectos.bin',source);
await writeFile(dir+'/medidas.json',JSON.stringify(data));
await writeFile(file,packed);
console.log(Object.keys(results).length,'ejes',packed.length,'bytes');
