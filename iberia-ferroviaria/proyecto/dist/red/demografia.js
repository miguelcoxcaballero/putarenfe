// Cada tesela resume núcleos del nomenclátor. Su centro permanece fijo al
// arrastrar, inclinar y rotar el mapa. El acceso se pondera por población.
import {clamp,project,unproject} from './geo.js';
import {gaugeInk,voltageInk} from './carta.js';

const palette={
  people:['#99422e','#d37449','#dca961','#eee0a1','#6db290','#25887a','#064b4f'],
  access:['#fff9e6','#eddad7','#e3b2c2','#c580aa','#955288','#6d347a','#410f61']
};
const legends={
  people:['Población · Tendencia anual','Retroceso','Crecimiento'],
  access:['Acceso al tren · 0 a 100','Sin enlace','Óptimo'],
  gauge:['Ancho de vía',[['Internacional',gaugeInk.std],['Ibérico',gaugeInk.ib],['Mixto',gaugeInk.mixto],['Métrico',gaugeInk.met]]],
  power:['Electrificación',[['25 kV',voltageInk['25kv']],['3 kV',voltageInk['3kv']],['Sin electrificar',voltageInk.no],['Otros',voltageInk.other]]],
  vmax:['Velocidad máxima',[['< 160','#126a78'],['160–249','#c16b12'],['≥ 250 km/h','#952852']]]
};
export function legend(layer){
  const l=legends[layer];
  if(!l)return '';
  const [title,a,b]=l;
  if(b)return `<b>${title}</b><span class="key-strip">${palette[layer].map(c=>`<i style="background:${c}"></i>`).join('')}</span><span class="ends"><span>${a}</span><span>${b}</span></span>`;
  return `<b>${title}</b><span class="key-lines">${a.map(([name,color])=>`<span><i style="background:${color}"></i>${name}</span>`).join('')}</span>`;
}
const tileCache=new WeakMap();
const cutoff=[-1.8,-1,-.24,.24,.9,1.8];
const rad=Math.sqrt(3);
function dataFor(country){
  if(tileCache.has(country))return tileCache.get(country);
  const pts=[];
  for(const p of country.pueblos.values()){
    const [x,y]=project([p.lon,p.lat]);
    pts.push({x,y,code:p.codigo,name:p.nombre,total:p.poblacion,growth:p.anual,access:p.acceso,n:1});
  }
  const store=new Map([[0,pts]]);
  tileCache.set(country,store);
  return store;
}
export function density(country,size){
  const saved=dataFor(country);
  if(saved.has(size))return saved.get(size);
  const out=[],grid=new Map();
  for(const p of saved.get(0)){
    // Hexágonos alineados con el norte, con centros alternos.
    const u=p.x/size,v=p.y/size*2/rad;
    let j=Math.round(v),i=Math.round(u-(j&1)*.5);
    const nearY=v>j?j+1:j-1,nearX=Math.round(u-(nearY&1)*.5);
    if((u-i-(j&1)*.5)**2+.75*(v-j)**2>(u-nearX-(nearY&1)*.5)**2+.75*(v-nearY)**2){j=nearY;i=nearX}
    const k=j*1e5+i;
    let q=grid.get(k);
    if(!q){
      q={x:(i+(j&1)*.5)*size,y:j*size*rad*.5,code:p.code,name:p.name,main:0,total:0,growth:0,access:0,n:0};
      grid.set(k,q);out.push(q);
    }
    const w=p.total;
    q.n++;q.total+=w;q.growth+=w*p.growth;q.access+=w*p.access;
    if(w>q.main){q.main=w;q.code=p.code;q.name=p.name}
  }
  for(const q of out){
    q.growth/=q.total||1;q.access/=q.total||1;
  }
  saved.set(size,out);
  return out;
}
export function communityLayer(ctx,c,v,style,data,hits,quick){
  const tone=palette[style.layer],country=data.region;
  if(!tone||!country?.pueblos)return;
  const local=c.scale>=5.4,pop=style.layer==='people';
  const size=local?0:2**Math.round(Math.log2(10/c.scale));
  const groups=tone.map(()=>new Path2D()),order=local?[]:null;
  const cap=clamp(.44*c.scale*size,2.4,8.5);
  const pick=!quick&&!data.focus?.planning;
  for(const q of density(country,size)){
    if(q.x<v.w||q.x>v.e||q.y<v.n||q.y>v.s)continue;
    const [x,y]=c.xy(q.x,q.y);
    if(x<-15||x>c.w+15||y<-15||y>c.h+15)continue;
    const j=pop?cutoff.findIndex(z=>q.growth<z):q.access<1?0:clamp(Math.ceil(q.access*.06),1,6);
    const weight=Math.log10(q.total+1);
    const r=local?clamp(.7+weight*1.65+Math.log2(c.scale/7),1.2,15):clamp(cap*(.14+.165*weight),.95,cap);
    const path=groups[j<0?6:j];
    path.moveTo(x+r,y);path.arc(x,y,r,0,Math.PI*2);
    if(!pick)continue;
    const item={type:'population',id:q.code,cluster:q,x,y,r:Math.max(r,local?5:3),point:unproject([q.x,q.y])};
    if(local)order.push(item);
    else hits.push(item);
  }
  ctx.save();
  ctx.globalAlpha=local?.87:.91;
  for(let i=0;i<groups.length;i++){
    ctx.fillStyle=tone[i];ctx.fill(groups[i]);
    if(quick)continue;
    ctx.lineWidth=local?.9:.5;
    ctx.strokeStyle=i>3?'#fffdecbd':'#3e2e393f';ctx.stroke(groups[i]);
  }
  ctx.restore();
  if(order)hits.push(...order.sort((a,b)=>a.r-b.r));
}
