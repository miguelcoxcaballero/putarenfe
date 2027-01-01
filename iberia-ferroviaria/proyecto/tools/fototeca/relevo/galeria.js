// Se conservan las dos tomas anteriores hasta que las nuevas estén listas.
// Las imágenes están en la propia fototeca y nunca se guardan en la partida.
async function workshopPair(g,id,priority){
  const key='train-photos/'+STOCK[id].photo;
  await Promise.all(['2026-01-01','2027-01-01'].map(day=>{
    const img=new Image();
    img.decoding='async';img.fetchPriority=priority;
    img.src=g.photos.url(key,day);
    return img.decode().catch(()=>{});
  }));
}
async function compare(g,id,mode='pair'){
  const m=STOCK[id]||STOCK.s103;
  const n=MODELS.indexOf(m),next=d=>MODELS[(n+d+MODELS.length)%MODELS.length].id;
  const slide=mode==='slide',prior=$('[data-gallery]');
  const wanted=document.activeElement;
  const focus=wanted?.matches('[data-compare]')?'[data-compare]':
    wanted?.closest('.plate-modes')?'.plate-modes [aria-pressed=true]':
    wanted?.closest('.plate-controls')?'.plate-controls button:'+(wanted===wanted.parentElement.firstElementChild?'first':'last')+'-child':null;
  if(prior&&prior.dataset.train!==m.id){
    const token=prior.pending=Symbol();
    prior.setAttribute('aria-busy','true');
    const select=prior.querySelector('select');
    select.value=m.id;
    await workshopPair(g,m.id,'high');
    if(!prior.isConnected||prior.pending!==token)return;
  }
  const split=prior?.querySelector('[data-curtain]')?.valueAsNumber??Number(prior?.dataset.split||50);
  const picture=(year,cls='')=>{
    const day=year+'-01-01';
    return g.photos.image('train-photos/'+m.photo,day,trainName(m,day)+' · '+year,cls,true);
  };
  const button=(year)=>{
    const day=year+'-01-01';
    return `<div class="plate-caption"><b>${year} · ${esc(productName(m,day))}</b>
      ${btn('era-train','Visita 3D','box',m.id+'|'+day,'tiny','aria-label="Visita 3D de '+year+'"')}</div>`;
  };
  const photo=year=>`<figure>${picture(year)}<figcaption>${button(year)}</figcaption></figure>`;
  const wipe=()=>`<div class="plate-split">
    <div class="plate-lens" style="--cut:${split}%">${picture(2027)}${picture(2026,'before')}
      <span class="plate-year first">2026</span><span class="plate-year last">2027</span>
      <span class="cut" aria-hidden="true"><i>${icon('chevron-left',15)}${icon('chevron-right',15)}</i></span>
      <input type="range" min="0" max="100" step="1" value="${split}" aria-label="Comparar las pinturas de 2026 y 2027" aria-valuetext="${split} % de 2026 y ${100-split} % de 2027" data-curtain>
    </div>
    <div class="plate-visits">${button(2026)}${button(2027)}</div>
  </div>`;
  const modeButton=(key,title,symbol)=>btn('plate-mode',title,symbol,m.id+'|'+key,'tiny','aria-pressed="'+(mode===key)+'"');
  g.modal('compare','Taller de material rodante',`<div class="stack catalogue" data-gallery="${mode}" data-train="${m.id}" data-split="${split}" aria-busy="false">
    <div class="plate-head"><div class="plate-controls">
      ${ib('plate-mode','Modelo anterior','chevron-left',next(-1)+'|'+mode,'small')}
      <select aria-label="Modelo" data-compare>${options(MODELS.map(m=>[m.id,m.name]),m.id)}</select>
      ${ib('plate-mode','Modelo siguiente','chevron-right',next(1)+'|'+mode,'small')}
    </div><div class="plate-modes" role="group" aria-label="Vista de las libreas">
      ${modeButton('pair','En paralelo','columns-2') }${modeButton('slide','Superponer','layers')}
    </div></div>
    ${slide?wipe():`<div class="compare-fleet">${photo(2026)}${photo(2027)}</div>`}
    <div class="plate-spec"><span>${esc(gaugeSize(m.gauge))}</span><span>${num(m.speed)} km/h</span><span>${num(m.length,1)} m</span><span>${m.freight?m.teu+' TEU':num(m.seats)+' plazas sentadas'}</span></div>
    ${m.freight?blurb('La decoración de 2027 para mercancías es una adaptación de ten fe. La identidad presentada para viajeros no incluye estas locomotoras.','palette'):''}
  </div>`,'wide gallery',{focus,keep:true});
  if(navigator.connection?.saveData||/^(2g|slow-2g)$/.test(navigator.connection?.effectiveType))return;
  const panel=$('[data-gallery]');
  setTimeout(()=>{
    if(!panel?.isConnected||panel.pending)return;
    const other=next(1);
    if(g.photos.items.get('train-photos/'+STOCK[other].photo)?.modelo3d)workshopPair(g,other,'low');
  },410);
}
