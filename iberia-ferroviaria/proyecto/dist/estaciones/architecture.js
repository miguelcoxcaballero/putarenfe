import * as T from './vendor/three.js';
import {Batch,destroyTree} from './geometry.js';
import {fittingsLayer} from './reforma3d.js';
import {respira} from '../complementos/turno.js';
import {metroEnclosure} from './tuneles.js';
import {trench,portalClearance} from './subsuelo.js';
import {buildTable} from './urban.js';
import {floorLighting} from './lightmap.js';
import {platformsAndTracks,terminalHead} from './infrastructure.js';
import {construirPlaya,recortarVias} from './playa3d.js';
import {murciaHistorica} from './murcia.js';
import {murciaNueva} from './murcia-nueva.js';
import {fachadaPropia} from './fachadas.js';
import {cimiento,gradasDe,adelanta,dibujaGradas} from './gradas.js';
import {puertasDe,prepara,parteCaja,partePano,dibujaPuertas} from './puertas.js';
import {colocarPiezas} from './piezas.js';
import {fittings} from './interiors.js';
import {hallFloor,modernHall} from './structure.js';
import {historicNave,historicPavilion,nordFacade} from './historic.js';
import {buildRoof,archedCanopy,santsUndercroft} from './canopies.js';
import {Crowd} from './people.js';
import {securityLayer} from './control3d.js';
import {Fleet} from './fleet.js';
import {surveyedRooms} from './survey.js';
import {clearances} from './clearance.js';
import {surveyedDeck} from './deck.js';

function variant(fn,...args){
  if(typeof fn!=='function')return false;
  try{return fn(...args)===true}catch{return false}
}
function room(base,cover,layout,rect,index,options,extra) {
  base.estilo=cover.estilo=rect.style||layout.style;
  hallFloor(base,layout,rect,index);
  const propia=fachadaPropia(layout,rect);
  if(propia){
    const nivel=layout.byId.get(rect.level),c=cimiento(layout,nivel);if(c)c.pies=nivel.pies??=[];
    base.cimiento=cover.cimiento=c;
    try{if(propia(base,cover,layout,rect,options.minute)!==false)return}finally{base.cimiento=cover.cimiento=null}
  }
  if(variant(extra.specialHall,base,cover,layout,rect,options.minute))return;
  switch(rect.style){
    case 'atocha-historic':historicNave(base,cover,rect,options.minute,layout.byId.get(rect.level));break;
    case 'classic':case 'campo-grande':case 'murcia':case 'toledo':
      historicPavilion(base,cover,layout,rect);break;
    case 'murcia-mza':murciaHistorica(base,cover,layout,rect,options.minute);break;
    case 'murcia-nueva':murciaNueva(base,cover,layout,rect);break;
    case 'valencia-nord':nordFacade(base,cover,rect,options.minute);break;
    case 'chamartin':
      modernHall(base,cover,layout,rect);
      archedCanopy(base,cover,layout,rect);
      break;
    default:modernHall(base,cover,layout,rect);
  }
}
// La visita y el atlas generan las fachadas con la misma planta y las mismas cubiertas.
export function buildEnvelope(base,cover,layout,level,options,extra,pack){
  const {halls,roofs}=level;
  if(!pack?.base||!pack?.cover){
    santsUndercroft(base,cover,layout,level);
    for(const [index,r] of halls.entries())room(base,cover,layout,r,index,options,extra);
    for(const r of roofs){
      base.estilo=cover.estilo=r.style||layout.style;
      if(variant(extra.specialRoof,base,cover,layout,r,options.minute))continue;
      buildRoof(base,cover,layout,r);
    }
  }
}
function levelObject(layout,level,look,options,traffic,extra){
  const container=new T.Group();
  container.name=level.name;container.userData.curva=true;
  const base=new Batch(look,'Suelo y estructura · '+level.id);
  const cover=new Batch(look,'Fachadas y cubiertas · '+level.id);
  const rails=new Batch(look,'Vías y andenes · '+level.id);
  const services=new Batch(look,'Servicios · '+level.id);
  for(const b of [base,cover,rails,services])b.estilo=layout.style;
  const pack=extra.building?.levels.get(level.id);
  extra.props?.prepare(rails,level,'rails');
  extra.props?.prepare(services,level,'services');
  // Un modelo propio ya trae sus puertas, puestas sobre las fotografías.
  level.puertas=pack?[]:puertasDe(layout,level,fachadaPropia);
  if(level.puertas.length){
    const h=prepara(level.puertas);
    base.huecos=cover.huecos={caja:m=>parteCaja(h,m),pano:(p,uv)=>partePano(h,p,uv)};
  }
  if(pack?.rails)terminalHead(null,level);
  else platformsAndTracks(rails,layout,level);
  if(!pack)for(const a of level.aceras||[])hallFloor(base,layout,a,0);
  buildEnvelope(base,cover,layout,level,options,extra,pack);
  base.huecos=cover.huecos=null;
  if(level.puertas.length)dibujaPuertas(cover,level.puertas);
  if(!pack)dibujaGradas(base,adelanta(gradasDe(layout,level),level.pies));
  if(!pack?.base)surveyedRooms(base,layout,level);
  if(!pack?.services||extra.props||layout.id==='60000'||extra.travellingLevel===level.id)
    fittings(services,layout,level,traffic,options.minute,extra,!!pack?.services);
  let obra=null;
  if(layout.piezas?.length){
    const fijo=new Batch(look,'Piezas del plano · '+level.id),alto=new Batch(look,'Volúmenes del plano · '+level.id);
    fijo.estilo=alto.estilo=layout.style;
    colocarPiezas(fijo,alto,layout,level);obra={base:fijo.finish(),cover:alto.finish()};
  }
  const serviceLayer=services.finish();
  if(pack?.services&&serviceLayer.children.length)pack.services.add(serviceLayer);
  if(pack?.rails)recortarVias(pack.rails,layout,level.id,T);
  const groups={base:pack?.base||base.finish(),cover:pack?.cover||cover.finish(),
    rails:pack?.rails||rails.finish(),services:pack?.services||serviceLayer};
  for(const [name,branch] of Object.entries(pack?.additions||{}))groups[name].add(branch);
  if(obra)for(const k of ['base','cover'])if(obra[k].children.length)groups[k].add(obra[k]);
  if(level.y<0&&(level.tracks.length||level.halls.length)){
    const shell=new Batch(look,'Caja subterránea · '+level.id);
    metroEnclosure(shell,layout,level,!pack?.cover);
    const tunnel=shell.finish();
    if(tunnel.children.length)groups.cover.add(tunnel);
  }
  // Baked light maps already contain the indirect illumination of the level.
  const lighting=extra.travelling||pack?.base||pack?.rails?{target:new T.Group(),obstacles:pack?.obstacles||[],day(){}}:
    floorLighting(layout,level,look,groups);
  container.add(...Object.values(groups),lighting.target);
  const row={level,container,...groups,lighting,pack};
  if(extra.travelling)return row;
  if(!pack?.base){const q=extra.senalarVidrio?.([groups.base,groups.cover],level.y);if(q)groups.base.add(q)}
  row.clearance=clearances(row);
  row.deck=surveyedDeck(row);
  extra.props?.attach(row);
  return row;
}
// Streaming variant for a passing train. The journey owns the surrounding
// map and waiting passengers. Reserve the walking mesh for a full visit.
export function journeyStation(layout,look,options,extra={}){
  const group=new T.Group();
  group.name=layout.name;
  const layers={...extra,travelling:true};
  const levels=layout.levels.map(l=>levelObject(layout,l,look,options,[],layers));
  group.add(...levels.map(l=>l.container));
  return {group,levels,building:extra.building,fleet:{items:[]}};
}
// Se levanta por plantas, cediendo el paso entre una y otra.
export async function stationModel(layout,look,options,traffic,extra={}){
  const group=new T.Group();
  group.name=layout.name;
  const table=buildTable(layout,look,extra.building);
  await respira(extra.signal);
  const playa=construirPlaya(layout,look);if(playa){playa.userData.curva=true;table.add(playa)}
  const levels=[];
  for(const l of layout.levels){await respira(extra.signal);levels.push(levelObject(layout,l,look,options,traffic,extra))}
  const sheltered=new Set(levels.filter(row=>row.level.y<table.userData.street-.3&&!trench(row.level)).map(row=>row.level.id));
  let exterior=false,visibleLevel=null;
  const fleet=new Fleet(layout,look,extra);
  await respira(extra.signal);
  fleet.update(traffic,options);
  await respira(extra.signal);
  extra.building?.update(traffic,options);
  const decks=new Map(levels.filter(row=>row.deck).map(row=>[row.level.id,row.deck]));
  const benches=extra.props?.benches??extra.building?.benches;
  const inclines=extra.props?.inclines;
  const walkways=extra.building?.walkways;
  const crowd=new (extra.Crowd||Crowd)(layout,look,{fleet,options,decks,benches,inclines,walkways,levels,rows:traffic});
  await respira(extra.signal);
  const reform=fittingsLayer(layout,levels,look,options,traffic,extra.props);
  const security=securityLayer(layout,levels,look,options,extra,crowd);
  fleet.curva=extra.curva||null;fleet.group.userData.curva=crowd.group.userData.curva=true;
  group.add(table,...levels.map(l=>l.container),fleet.group,crowd.group);
  let context=null,trees=null,contextOn=false,closed=false,started=false;
  const urbanController=new AbortController();
  function loadContext(){
    if(!extra.crearCiudad||started||closed)return;
    started=true;
    const input={layout,look,relieve:options.entrada?.relieve,compartir:!!options.entrada?.relieve,
      excluir:portalClearance(layout),y:table.userData.street,date:options.date,signal:urbanController.signal};
    Promise.resolve().then(()=>extra.crearCiudad(input))
      .then(city=>{
        if(!city?.isObject3D)return;
        if(closed){destroyTree(city);return}
        context=city;group.add(city);city.visible=contextOn;look.invalidate();
      }).catch(error=>{if(!closed)extra.issue?.('ciudad',error)});
    if(extra.plantarArbolado){
      Promise.resolve().then(()=>extra.plantarArbolado(input))
        .then(layer=>{
          if(!layer?.isObject3D)return;
          if(closed){destroyTree(layer);return}
          trees=layer;trees.visible=contextOn;group.add(trees);look.invalidate();
        }).catch(error=>{if(!closed)extra.issue?.('jardin',error)});
    }
  }
  return {
    group,levels,fleet,crowd,reform,security,table,building:extra.building,inclines,
    lift:f=>extra.props?.lift?.(f)||extra.building?.lift?.(f),
    get city(){return context},
    context(show){contextOn=show;if(show)loadContext();if(context)context.visible=show;if(trees)trees.visible=show},
    daylight(amount,sun){
      if(table.userData.wet)table.userData.wet.value=sun?.rain?Math.min(1,.35+(sun?.intensity||0)*.65):0;
      for(const row of levels)row.lighting.day(amount);
      extra.building?.daylight(amount,sun);
    },
    tick(dt,seconds,camera){
      const props=extra.props?.tick(dt,camera,fleet,crowd);
      const access=security.tick(dt,camera,fleet);
      return extra.building?.tick(dt,seconds,camera,fleet,crowd)||access||props;
    },
    exterior(outside){
      if(outside!==exterior&&sheltered.size){
        exterior=outside;
        fleet.visible(visibleLevel,outside?sheltered:null);
        if(sheltered.size===levels.length)crowd.group.visible=!outside;
      }
      for(const row of levels)if(sheltered.has(row.level.id)){
        row.container.visible=!outside&&row.shown!==false;
      }
    },
    section(level,roof,walk=false){
      const cut=level&&!roof;
      table.userData.section(level,cut&&!walk);
      extra.building?.illumination?.seccion?.(cut&&!walk?level.y:null);
      for(const row of levels){
        row.container.visible=row.shown=!cut||row.level.y<=level.y+.051;
        row.cover.visible=roof||walk;
        row.lighting.cover?.(roof||walk);
      }
      visibleLevel=cut?level:null;
      fleet.visible(visibleLevel,exterior?sheltered:null);
      crowd.level=cut?level:null;
    },
    update(rows,settings){
      fleet.update(rows,settings);
      crowd.actualizar?.(settings,rows);
      look.signs.refresh(settings.minute,rows);
      extra.building?.update(rows,settings);
      extra.props?.update(rows,settings);
    },
    dispose(){closed=true;urbanController.abort();security.dispose();reform.dispose();fleet.dispose();crowd.dispose?.();extra.props?.dispose();extra.building?.dispose()}
  };
}
