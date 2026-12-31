import * as T from './vendor/three.js';
import {Batch} from './geometry.js';
import {buildTable} from './urban.js';
import {floorLighting} from './lightmap.js';
import {platformsAndTracks} from './infrastructure.js';
import {fittings} from './interiors.js';
import {hallFloor,modernHall} from './structure.js';
import {historicNave,historicPavilion,nordFacade} from './historic.js';
import {buildRoof,archedCanopy,santsUndercroft} from './canopies.js';
import {Crowd} from './people.js';
import {Fleet} from './fleet.js';

function variant(fn,...args){
  if(typeof fn!=='function')return false;
  try{return fn(...args)===true}catch{return false}
}
function room(base,cover,layout,rect,index,options,extra) {
  hallFloor(base,layout,rect,index);
  if(variant(extra.specialHall,base,cover,layout,rect,options.minute))return;
  switch(rect.style){
    case 'atocha-historic':historicNave(base,cover,rect,options.minute);break;
    case 'classic':case 'campo-grande':case 'murcia':case 'toledo':
      historicPavilion(base,cover,layout,rect);break;
    case 'valencia-nord':nordFacade(base,cover,rect,options.minute);break;
    case 'chamartin':
      modernHall(base,cover,layout,rect);
      archedCanopy(base,cover,layout,rect);
      break;
    default:modernHall(base,cover,layout,rect);
  }
}
function levelObject(layout,level,look,options,traffic,extra){
  const container=new T.Group();
  container.name=level.name;
  const base=new Batch(look,'Suelo y estructura · '+level.id);
  const cover=new Batch(look,'Fachadas y cubiertas · '+level.id);
  const rails=new Batch(look,'Vías y andenes · '+level.id);
  const services=new Batch(look,'Servicios · '+level.id);
  const {halls,roofs}=level;
  platformsAndTracks(rails,layout,level);
  santsUndercroft(base,cover,layout,level);
  for(const [index,r] of halls.entries())room(base,cover,layout,r,index,options,extra);
  for(const r of roofs){
    if(variant(extra.specialRoof,base,cover,layout,r,options.minute))continue;
    buildRoof(base,cover,layout,r);
  }
  fittings(services,layout,level,traffic,options.minute);
  const groups={base:base.finish(),cover:cover.finish(),rails:rails.finish(),services:services.finish()};
  const lighting=floorLighting(layout,level,look,groups);
  container.add(...Object.values(groups),lighting.target);
  return {level,container,...groups,lighting};
}
export function stationModel(layout,look,options,traffic,extra={}){
  const group=new T.Group();
  group.name=layout.name;
  const table=buildTable(layout,look);
  const levels=layout.levels.map(l=>levelObject(layout,l,look,options,traffic,extra));
  const fleet=new Fleet(layout,look,extra);
  fleet.update(traffic,options);
  const crowd=new Crowd(layout,look);
  group.add(table,...levels.map(l=>l.container),fleet.group,crowd.group);
  let context=null,contextOn=false,closed=false;
  if(extra.crearCiudad){
    Promise.resolve().then(()=>extra.crearCiudad({layout,look,y:layout.bottom-1.025}))
      .then(city=>{
        if(city?.isObject3D&&!closed){context=city;group.add(city);city.visible=contextOn;look.invalidate()}
      }).catch(()=>{});
  }
  return {
    group,levels,fleet,crowd,table,
    get city(){return context},
    context(show){contextOn=show;if(context)context.visible=show},
    daylight(amount){for(const row of levels)row.lighting.day(amount)},
    section(level,roof,walk=false){
      const cut=level&&!roof;
      for(const row of levels){
        row.container.visible=!cut||row.level.y<=level.y+.051;
        row.cover.visible=roof||walk;
        row.lighting.cover?.(roof||walk);
      }
      fleet.visible(cut?level:null);
      crowd.level=cut?level:null;
    },
    update(rows,settings){
      fleet.update(rows,settings);
      look.signs.refresh(settings.minute,rows);
    },
    dispose(){closed=true;fleet.dispose()}
  };
}
