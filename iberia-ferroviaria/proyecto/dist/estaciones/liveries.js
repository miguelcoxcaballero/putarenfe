// Side elevations are drawn locally at the proportions of the moving stock.
// The switch to the new palette follows the *simulation* date. These drawings
// are independent of the historical timetable and never change its identifiers.
import * as T from './vendor/three.js';
import {canvasOf,drawnTexture} from './materials.js';
import {clamp} from './layout.js';
import {drawBadge} from '../red/galleta.js';

const spec={
  // Width, height, end vehicle length, trailer length, number of vehicles,
  // nose, and distance from the tip to the end of the cab, in metres.
  s100:[2.90,4.10,22.15,19.12125,10,'tgv',8.4],
  s103:[2.95,3.89,25.25,24.596667,8,'velaro',8.1],
  s104:[2.92,4.12,27.1,25.97,4,'pendolino',6.9],
  s114:[2.82,4.12,27.15,26.32,4,'pendolino',7.4],
  s112:[2.96,4.00,20,13.007,14,'duck',10.8],
  s106f:[3.20,4.08,19.5,13.22,14,'avr',9.7],
  s106v:[3.20,4.08,19.5,13.22,14,'avr',9.7],
  s106avlo:[3.20,4.08,19.5,13.22,14,'avr',9.7],
  av2030:[3.15,4.02,25.4,24.6,8,'velaro',10.6],
  s120:[2.92,4.23,27.5,25.5,4,'caf',5.8],
  s130:[2.96,4.00,19.8,12.414545,13,'avr',8.7],
  s730:[2.96,4.00,19.8,12.96,13,'avr',8.7],
  r599:[2.94,4.21,25.2,24.8,3,'caf',5],
  r592:[2.89,4.15,23.189,23.196,3,'classic',1.5],
  r465:[2.94,4.15,23.4,16.656667,5,'civia',3.3],
  s446:[2.94,4.25,25.5,23.4,3,'classic',1.6],
  s449:[2.94,4.15,24.6,15.86,5,'caf',4.2],
  s450:[2.94,4.60,26.4,26.25,6,'classic',2.2],
  s452:[2.94,4.60,18.9,15.15,6,'civia',3.6],
  s594:[2.94,4.02,23.514,23.514,2,'caf',3.9],
  s440:[2.91,4.19,26,24,3,'classic',1.55],
  s253:[2.977,4.225,18.9,19.42,13,'classic',2.81],
  s333:[3.16,4.307,22.33,19.42,13,'classic',3.09],
  s334:[2.97,4.26,21.5,12.676923,14,'classic',3.7],
  s2400:[2.54,3.67,16.99,16.626,3,'classic',1.3],
  s2700:[2.58,3.77,17.34,17.34,2,'caf',3.5],
  s3600:[2.53,3.77,17.24,17.24,2,'classic',1.65],
  ouigo:[2.90,4.30,22.15,18.75,10,'tgv',8.65],
  euroduplex:[2.90,4.30,22.15,18.75,10,'tgv',8.65],
  etr1000:[2.92,4.08,25.5,24.8,8,'velaro',8.5],
  iryo:[2.92,4.08,25.5,24.8,8,'velaro',8.5],
};
const original={
  // enamel, lower skirt, livery band, edge, doors, lettering, family name
  ave:['#f8f6f3','#55525d','#7d1d54','#c394b9','#ebe9ed','#762558','AVE'],
  avlo:['#7a156b','#3a2f50','#ef9d4c','#f44a7a','#f99f44','#ffcc57','avlo'],
  avant:['#f6f5f0','#4f4b52','#782551','#f3ac50','#86295f','#74244e','Avant'],
  intercity:['#f6f5ed','#615769','#812257','#b884ae','#efeeee','#80275d','Alvia'],
  regional:['#f6f4ee','#56525b','#e77930','#7e2359','#ed7e38','#74254f','MD'],
  cercanias:['#f5f3ed','#4b4c56','#e32c37','#8d2a5c','#d6283b','#862859','Cercanías'],
  mercancias:['#edece8','#454654','#7c2954','#a68a9f','#ecebe6','#71274d','Mercancías'],
  rodalies:['#f5f3ef','#52565a','#ed702e','#ea711e','#ed702e','#cc531a','Retardies'],
  lottu:['#f5f3ef','#455558','#0f9677','#054c47','#058069','#10534b','Lottu'],
  ouigo:['#efeeeb','#4a4d51','#1f9cc6','#b8285c','#b8285c','#1f8fbc','OuiOui'],
  iryo:['#d3141f','#9a9c9f','#17181b','#a3a5a8','#d3141f','#ffffff','YaIré']
};
const renewal={
  ave:['#072848','#071c36','#1678a1','#43b4db','#1f88b5','#f2f6fa','AVE'],
  avant:['#062747','#0b1f37','#36768c','#5597aa','#217289','#fcf8f3','Avant'],
  avlo:['#072843','#0a2031','#22d8b5','#40e5bf','#28e3b2','#1de1ad','avlo'],
  intercity:['#520447','#350829','#ff7744','#ff8854','#723264','#fff8ee','Intercity'],
  regional:['#57054b','#3b0a32','#ff773e','#ff8a4c','#b692ad','#faf2fd','Regional'],
  mercancias:['#552047','#332539','#ff754a','#ff875b','#742951','#ffffff','Mercancías'],
  cercanias:['#f7f1e8','#5b5362','#ff2439','#e21a33','#faf4ef','#ffffff','Cercanías']
};

export function newLook(date){
  const day=typeof date==='number' && date>1800 && date<3000?String(date):
    date instanceof Date ? date.toISOString() : String(date||'');
  return /^\d{4}/.test(day)&&Number(day.slice(0,4))>=2027;
}

export function familyOf(product,model=''){
  const name=String(product||'').toLowerCase();
  if(/ouigo|ouioui/.test(name)||model==='ouigo')return 'ouigo';
  if(/iryo|yair/.test(name)||model==='iryo')return 'iryo';
  if(model==='s253'||model==='s333'||/mercanc[ií]as|freight/.test(name))return 'mercancias';
  // R1, R2, RG1, RT2, RL4: las líneas catalanas visten de Retardies.
  if(/rodali|retardi|^r[gtl]?\d/.test(name))return 'rodalies';
  if(/lottu/.test(name))return 'lottu';
  if(/avlo|avmi/.test(name)||/avlo/.test(model))return 'avlo';
  if(/avant/.test(name))return 'avant';
  // El 440 tiene dos pinturas. La ficha de venta es Regional, aunque
  // en un servicio de Cercanías siga llevando los colores de su núcleo.
  if(model==='s440'&&/regional|media|^md\b|^re\b/.test(name))return 'regional';
  if(/cercan|^c\d+/.test(name)||/^(r465|s44[06]|s45[02])$/.test(model))return 'cercanias';
  if(/regional|proximidad|media|^md\b|^re\b/.test(name)||/^(r59|s449|s2|s36)/.test(model))return 'regional';
  if(/alvia|intercity|talgo|largo/.test(name)||/^(s12|s13|s73)/.test(model))return 'intercity';
  return 'ave';
}
export function displayedProduct(product,date){
  const p=String(product||'Tren');
  if(!newLook(date))return p;
  if(/^euromed$/i.test(p))return 'AVE Euromed';
  if(/^alvia$/i.test(p))return 'Intercity';
  if(/^(media distancia|md|regional expr[eé]s|proximidad)$/i.test(p))return 'Regional';
  return p;
}

export function vehicleFor(row,date){
  let model=String(row.model||'').toLowerCase();
  const family=familyOf(row.product,model);
  if(family==='ouigo'||family==='iryo')model=family;
  if(!(model in spec)){
    model=({regional:'r599',cercanias:'r465',lottu:'r465',rodalies:'r465',avlo:'s106avlo',
      avant:'s104',intercity:'s130',mercancias:'s253'})[family]||'s103';
  }
  const [width,height,head,car,count,nose,cab]=spec[model];
  const modern=newLook(date)&&!!renewal[family];
  const [enamel,skirt,band,edge,door,letter,base]=(modern?renewal:original)[family];
  const label=/euromed/i.test(row.product)?(modern?'AVE Euromed':'Euromed'):
    !modern&&/^intercity/i.test(row.product)?'Intercity':base;
  const local=['cercanias','rodalies','lottu'].includes(family);
  const single=model==='s334'||model==='s253'||model==='s333';
  const power=['tgv','duck','avr'].includes(nose)||single;
  const freight=model==='s253'||model==='s333';
  return {key:model+'.'+family+'.'+(modern?1:0)+'.'+label,model,family,width,height,head,car,
    count:freight&&Number(row.coches)>0?clamp(Math.round(row.coches),2,25):count,
    nose,cab,power,single,freight,modern,local,double:['s450','s452','ouigo'].includes(model),
    enamel,skirt,band,edge,door,letter,label,
    emblem:family==='iryo'||family==='ouigo'?label:'ten fe'};
}

// A side is parametrised in fractions of the length and height of a car. The
// letter shapes stay upright on both sides, including on the rear cab.
export function paint(g,v,end,side,w,h){
  const length=end?v.head:v.car;
  const {family,modern,enamel,band,edge,letter,skirt,label}=v;
  const start=end?v.cab/length:0,dx=1/length,dy=1/(v.height-.46);
  g.save();g.scale(w,h);
  if(side>0){g.translate(1,0);g.scale(-1,1)}
  const full=(color,y=0,d=1,x=0,b=1)=>{
    g.fillStyle=color;g.fillRect(x,y,b,d);
  };
  const oval=(x,y,r,k,color,solid=false)=>{
    g.save();g.translate(x,y);g.scale(dx,dy);g.beginPath();g.arc(0,0,r,0,Math.PI*2);
    if(solid){g.fillStyle=color;g.fill()}
    else {g.strokeStyle=color;g.lineWidth=k;g.stroke()}
    g.restore();
  };
  const text=(body,x,y,height,width,color,style='italic 750')=>{
    g.save();g.translate(x,y);g.scale(side>0?-dx:dx,dy);
    g.font=style+' '+Math.round(height*100)+'px Arial, sans-serif';
    g.textBaseline='middle';g.textAlign='center';g.fillStyle=color;
    g.scale(.01,.01);g.fillText(body,0,0,width*100);
    g.restore();
  };
  const link=(x0,x1,n,r,k,color)=>{
    const x=Math.max(x0,(x0+x1)*.5-n*r*dx),z=x+2*n*r*dx;
    const top=.5-(r+k/2)*dy,bottom=.5+(r-k/2)*dy;
    if(x>x0)for(const y of [top,bottom])full(color,y,k*dy,x0,x-x0+r*dx);
    if(x1>z)for(const y of [top,bottom])full(color,y,k*dy,z-r*dx,x1-z+r*dx);
    for(let i=0;i<n;i++)oval(x+(2*i+1)*r*dx,.5,r,k,color);
  };

  full(enamel);
  if(modern){
    switch(family) {
      case 'ave': {
        if(end){
          g.save();g.beginPath();g.rect(start,.105,1-start,.79);g.clip();
          const striped=g.createLinearGradient(0,.1,0,.9);
          striped.addColorStop(0,edge);striped.addColorStop(.48,band);striped.addColorStop(1,'#184577');
          for(let i=0;i<8;i++){
            const l=start+i*.075;
            for(let j=0;j<21;j++){
              const y=.12+j*.035;
              g.globalAlpha=.4+.53*(1-j/27);
              full(striped,y,.022,l+y*.105,.064*(1-y*.26));
            }
          }
          g.restore();
        }else full(band,.115,.106);
        break;
      }
      case 'avant':
      case 'intercity':
      case 'regional':{
        const power=end&&v.power;
        const r=Math.min(1.02,(1-start)*length*.195),k=.22;
        const count=power?2:clamp(Math.round((1-start)*length/5.5),2,5);
        link(end?start*.95:0,1,count,r,k,band);
        if(family==='regional')full('#15141d',.355,.297,start,1-start);
        break;
      }
      case 'avlo':{
        if(end&&v.power)text('avmi',start+(1-start)*.48,.46,3.7,(1-start)*length*.92,band,'900');
        else{
          for(const [x,y,a,b] of [[-.17,.04,.45,.95],[.34,.04,.26,.29],[.43,.68,.33,.32],[.79,.11,.44,.47]]){
            g.save();g.scale(dx,dy);g.fillStyle=band;g.beginPath();
            g.roundRect(x/dx,y/dy,a/dx,b/dy,.54);g.fill();g.restore();
          }
        }
        break;
      }
      case 'cercanias':{
        const r=(v.height-.54)*.405,curve=end?start*.67:0;
        full(band,.1,.79,curve+r*2*dx,1-curve);
        oval(curve+r*dx,.5,r,0,band,true);
        oval(curve+r*3*dx,.5,r,0,band,true);
        if(v.double)for(let i=0;i<3;i++){
          const x=.36+.14*i;
          oval(x,.5,r,0,band,true);
        }
        break;
      }
    }
  }else{
    const local=v.local;
    if(family==='iryo'){
      // Rojo, banda negra de ventanas entre dos platas y bajos plata.
      full(edge,.262,.026,start*.8);full(band,.288,.312,start*.8);full(edge,.600,.022,start*.8);full(edge,.745,.17);
    }else if(family==='ouigo'){
      // Discos azules y magenta: tras la cabina o en la puerta de cada coche.
      const r=(v.height-.46)*.41,x=end?start+(r+.15)*dx:.13;
      oval(x+r*1.32*dx,.5,r,0,band,true);
      if(end)oval(x+r*4.6*dx,.5,r,0,band,true);
      oval(x,.5,r,0,edge,true);
      if(end){
        text('OUi',x,.39,.68,2.2,'#ffffff','800');text('OUi',x,.62,.68,2.2,'#ffffff','800');
        g.save();g.translate(x+r*4.6*dx,.5);g.scale(side>0?-dx:dx,dy);g.strokeStyle='#fff';g.fillStyle='#fff';g.lineCap='round';g.lineWidth=r*.17;
        g.beginPath();g.arc(0,.04*r,r*.54,.32,2.82);g.stroke();
        g.beginPath();g.ellipse(-r*.3,-r*.34,r*.1,r*.15,0,0,7);g.fill();
        g.lineWidth=r*.12;g.beginPath();g.arc(r*.32,-r*.22,r*.18,3.5,5.95);g.stroke();g.restore();
      }else text('DI QUE SÍ',.42,.5,.42,3.2,letter,'800');
    }else if(family==='avlo'){
      full('#58264e',.33,.33);
      for(let j=0;j<6;j++)oval(.18+j*.15,j%2?.91:.12,.66,.085,j%2?edge:band);
    }else{
      const threshold=end?.14:0;
      full(local?'#231f2a':'#202530',.364,local?.323:.261,start,1-start);
      full(band,local?.778:.781,local?.09:.056,threshold,1-threshold);
      full(edge,local?.887:.862,local?.021:.022,threshold,1-threshold);
      if(local)full(band,.127,.106,start*.6,1-start*.6);
      if(family==='regional'||family==='avant')full(band,.269,.035,start,1-start);
      if(end){
        g.fillStyle=band;g.beginPath();
        g.moveTo(0,.649);g.bezierCurveTo(.074,.648,threshold*.51,.782,threshold+.06,.781);
        g.lineTo(threshold+.06,.837);g.bezierCurveTo(.086,.832,.070,.73,0,.725);g.fill();
      }
    }
  }
  full(skirt,.906,.094);
  const roofColor=modern&&family!=='cercanias'?'#222b38':'#a6a4a4';
  full(roofColor,0,.045,end?start*.87:0,1.02);
  full('rgba(10,18,31,.32)',.888,.009);
  full('rgba(255,255,255,.64)',.896,.004);
  full('rgba(8,16,24,.24)',.097,.005,end?start:0,1);
  // Lettering and vehicle inscriptions. They are part of the skin instead of
  // separate billboards so the livery reflects the station lighting coherently.
  const oper=v.emblem,rival=family==='ouigo'||family==='iryo';
  if(family==='iryo'){
    if(end)text('yairé',start*.6,.46,.42,1.6,letter,'800');else text('yairé',.5,.675,.27,1.4,letter,'800');
  }else if(rival){}
  else if(end){
    if(!(modern&&family==='avlo'&&v.power))
      text(label,start+.19*(1-start),v.power?.48:.236,v.power?.72:.35,v.power?4.3:2.8,letter);
    text(oper,start+.74*(1-start),.274,.236,1.88,letter);
    if(!v.local&&v.power)
      text(oper,.285,.645,.29,1.35,modern&&family!=='cercanias'?'#f7f8fb':letter);
  }else{
    text(oper,.245,.263,.235,1.55,letter);
    text(label,.75,.262,.245,2.4,letter);
  }
  if(modern){
    // Full-colour new identity on the bodyside, independently of the cabs.
    const size=family==='cercanias'?.368:.315;
    const dark=family==='cercanias'?'#fbf8ee':'#f3f6f7';
    const mark=(x,y,color)=>{
      g.save();g.translate(x,y);g.scale(side>0?-dx:dx,dy);g.scale(.01,.01);
      drawBadge(g,-size*50,-size*50,size*100,color);
      g.restore();
    };
    if(end){
      mark(start+.337*(1-start),.274,dark);
      if(v.cab>=5.2)mark(start*.438,.675,dark);
    }else mark(.59,.273,dark);
  }
  for(const x of [.09,.91]){
    if(x<start)continue;
    text(rival?'ES   '+label.toUpperCase():'ES   TEN FE   '+v.model.replace(/^[a-z]/,'').toUpperCase(),x,.853,.054,1.3,'#414450','600');
    text('▧  ▤  ◫',x,.809,.084,1.04,'#555460','600');
  }
  // Restrained weathering: bodyside panel seams, service hatches and vents.
  const light=modern?'rgba(246,242,230,.16)':'rgba(255,255,255,.65)';
  for(let i=1;i<length/2.5;i++){
    const x=(i*2.5)/length;
    if(x<start)continue;
    full('rgba(29,25,34,.18)',.104,.786,x,dx*.012);full(light,.104,.786,x+dx*.012,dx*.01);
  }
  if(end&&v.power&&family!=='ouigo'){
    for(let i=0;i<3;i++){
      const left=.57+i*.122;
      full('#252632',.126,.114,left,.085);
      for(let j=0;j<6;j++)full('#5f6770',.136+j*.016,.007,left,.085);
    }
    full('#302c39',.73,.005,start,1-start);
  }
  for(let j=0;j<5;j++){
    const x=start+(1-start)*(.1+j*.21);
    full('#22252f',.928,.055,x,.054);
    for(let k=0;k<8;k++)full('#45434c',.928,.055,x+.006*k,.0029);
  }
  const shade=g.createLinearGradient(0,0,0,1);
  shade.addColorStop(0,'rgba(0,13,38,.22)');
  shade.addColorStop(.15,'rgba(249,250,255,.08)');
  shade.addColorStop(.48,'rgba(5,17,30,.015)');
  shade.addColorStop(.87,'rgba(12,9,16,.09)');
  shade.addColorStop(1,'rgba(10,7,9,.4)');
  full(shade);
  g.restore();
}

export function liveryMaterial(look,v){
  const key='Esmalte '+v.key;
  if(look.materials.has(key))return look.materials.get(key);
  const w=look.detailed?1664:1024,h=look.detailed?256:160;
  const canvas=canvasOf(w,h*4),g=canvas.getContext('2d',{alpha:false});
  for(let j=0;j<4;j++){
    g.save();g.translate(0,j*h);g.beginPath();g.rect(0,0,w,h);g.clip();
    paint(g,v,j<2,j%2?1:-1,w,h);
    g.restore();
  }
  const mat=new T.MeshStandardMaterial({map:drawnTexture(canvas,look.detailed?8:4),
    side:T.DoubleSide,roughness:.245,metalness:.22,envMapIntensity:1.04});
  mat.name=key;look.materials.set(key,mat);
  return mat;
}
