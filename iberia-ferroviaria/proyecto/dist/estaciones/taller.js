// Taller de material rodante. Un solo plano en metros para el visor y para el
// revelado fotográfico: X transversal, Y sobre el carril, Z desde la testera.
// La fototeca puede pasar un Batch sin DOM. El visor separa las secciones para
// retirar sólo las que se interponen entre el ojo y la composición.
const pi=Math.PI, sides=[-1,1], edge=9.18, eave=8.78, ridge=10.36;
const blue=0x164974, flange=0x235c86, web=0x0f304b, rubber=0x211e20,
      pipe=0x636363, zinc=0xb3ada1, yellow=0xf5a816, dark=0x343338;
const top=x=>ridge-(ridge-eave)*Math.abs(x)/edge;
const uv=[[0,0],[1,0],[1,1],[0,1]],reverse=[[1,0],[0,0],[0,1],[1,1]];
const enamel='enamel',steel='steel',neon='neon';
const line=(b,x,y,z,w,h,d,c,m=enamel)=>b.box(x,y,z,w,h,d,c,m);

export function construirTaller(b,length,gauge=1435,foto=false,seccion=()=>b){
  const z0=-19, z1=length+17, mid=(z0+z1)/2,d=z1-z0;
  const n=Math.max(2,Math.round(d/6)), bay=d/n;
  track(b,length,gauge,z0,z1,foto);
  const techo=seccion('roof');
  roof(techo,z0,z1,bay,n);
  for(const s of sides){
    const lateral=seccion(s>0?'right':'left');
    wall(lateral,s,z0,z1,bay,n,foto);
    const testero=seccion(s>0?'back':'front');
    endWall(testero,s,s>0?z1:z0,foto);
  }
  crane(techo,Math.min(27,mid),.82,true);
  if(length>28)crane(techo,length>98?length-27:z1-7,-.86,false);
  for(let z=83;z<length-52;z+=62)crane(techo,z,3.8,false);
  return {z0,z1,edge,eave,bay};
}

// Foso de inspección continuo. Los carriles se apoyan en ménsulas a los dos
// lados y dejan libre el pasillo inferior. Enrasar el pavimento con el hongo
// permite distinguir la pestaña de la rueda incluso en la vía métrica.
function track(b,length,gauge,lo,hi,foto){
  const mid=(lo+hi)/2,d=hi-lo,g=gauge/2000+.0365,rim=1.625;
  b.floor(0,-1.685,mid,rim*2,d,0x51483e,'pit');
  for(const s of sides){
    b.wall(s*rim,-.865,mid,d,1.66,0x81776a,'pit',-s*pi/2);
    b.floor(s*(edge+rim)*.5,-.035,mid,edge-rim,d,0xb7afa9,'paving');
    b.floor(s*2.605,-.032,mid,.123,d,0xf6b522,'safety');
    b.floor(s*7.26,-.032,mid,.078,d,0xe5a02d,'safety');
    for(const [x,y,w,h,c] of [[rim,-.068,.069,.086,0x90867b],[rim+.019,-.026,.108,.011,0xb9ac9d],
      [g,-.184,.161,.048,0x463d38],[g,-.113,.041,.108,0x654b3f],[g,-.034,.073,.068,0x94897f],
      [g,-.004,.063,.008,0xd4cdc0],[g,-.265,.135,.117,0x51463c],[g,-.335,.173,.027,0x342c28],
      [rim-.075,-.595,.047,.048,0x5d554d],[rim-.075,-.72,.069,.054,0x3e3732]])
      line(b,s*x,y,mid,w,h,d,c,steel);
    for(let i=0,z=-18.0;z<hi;i++,z+=1.36){
      line(b,s*(rim+g)/2,-.32,z,rim-g+.03,.26,.168,0x574e44,steel);
      const close=foto||Math.min(Math.abs(z),Math.abs(z-length))<22;
      if(close){
        b.beam([s*rim,-1.05,z],[s*g,-.368,z],.085,.106,0x514940,steel);
        line(b,s*g,-.199,z,.37,.036,.217,0x483e35,steel);
        for(const q of sides){
          line(b,s*(g+q*.106),-.154,z,.064,.037,.126,0x544539,steel);
          b.column(s*(g+q*.122),-.128,z,.021,.027,0xab9b82,steel,'tube');
        }
      }
      if(i%2!==0)continue;
      line(b,s*(rim-.034),-.778,z+.68,.067,.145,.992,0x423930,enamel);
      line(b,s*(rim-.077),-.778,z+.68,.044,.094,.938,0xb49f7d,steel);
      line(b,s*(rim-.103),-.778,z+.68,.027,.079,.898,0xffe6af,neon);
      if(!foto)b.wall(s*(rim-.134),-.778,z+.68,1.67,.66,0xffbe5b,'bloom',-s*pi/2,uv);
    }
    if(!foto){
      // A soft contact fringe follows the sill, even without shadow maps.
      b.floor(s*2.222,-.023,length/2,1.18,length+.24,0x1e1713,'shadow',s>0?uv:reverse);
    }
  }
}

function wall(b,s,lo,hi,bay,n,foto){
  const x=s*edge,d=hi-lo,mid=(lo+hi)*.5;
  b.wall(x,3.248,mid,d,6.574,0xcac1b6,'wall',-s*pi/2);
  b.wall(x,7.595,mid,d,2.106,0xd6e8fe,'window',-s*pi/2);
  // Zócalo, juntas de los paneles, pasarela de la grúa y carril elevado.
  line(b,x-s*.04,.17,mid,.125,.402,d,0x5e6668);
  for(const y of [2.41,4.78,6.49,7.657,8.618]){
    const f=y>6.48;
    line(b,x-s*.022,y,mid,f?.105:.032,f?.067:.018,d,f?0x394857:0x92877d);
  }
  for(const [u,y,w,h,c] of [[.62,6.295,.114,.254,blue],[.61,6.443,.354,.047,flange],
    [.61,6.127,.329,.038,web],[.63,6.499,.082,.084,pipe],[.14,8.628,.247,.28,web]])
    line(b,x-s*u,y,mid,w,h,d,c);
  // Conducciones del freno, aire de taller y bandejas eléctricas.
  for(const [u,y,r,c] of [[.56,4.17,.034,0x72685d],[.55,4.32,.028,zinc],
    [.56,4.53,.042,pipe],[.54,4.61,.026,0x927c5d],[.54,4.78,.033,pipe],
    [.55,5.84,.041,dark],[.55,5.97,.059,0x786f65],[.42,.563,.034,0x74706d]])
    b.tube([x-s*u,y,lo],[x-s*u,y,hi],r,c,steel);
  for(let i=0;i<=n;i++){
    const z=lo+bay*i;
    line(b,x-s*.194,4.308,z,.326,8.699,.127,blue);
    line(b,x-s*.373,4.309,z,.053,8.701,.356,flange);
    line(b,x-s*.071,4.309,z,.066,8.701,.363,web);
    line(b,x-s*.259,.113,z,.57,.289,.54,web);
    line(b,x-s*.48,6.036,z,.758,.173,.363,blue);
    b.beam([x-s*.34,5.42,z],[x-s*.82,6.046,z],.12,.166,blue,enamel);
    if(i===n)continue;
    const c=z+bay*.5;
    for(let q=1;q<8;q++)line(b,x-s*.043,7.563,z+q*bay/8,.066,2.1,q===4?.071:.032,0x485562);
    line(b,x-s*.016,3.451,c,.029,6.16,.027,0x8c827b);
    for(const t of [z+bay*.23,z+bay*.758]){
      line(b,x-s*.287,4.108,t,.54,.057,.063,dark,steel);
      line(b,x-s*.47,4.431,t,.064,.646,.057,dark,steel);
      line(b,x-s*.154,3.245,t,.032,5.72,.036,pipe,steel);
      line(b,x-s*.14,2.271,t,.156,.154,.107,dark);
    }
    line(b,x-s*.21,3.717,c,.249,.127,1.544,0x474440);
    line(b,x-s*.326,3.677,c,.079,.075,1.406,0xffefcd,neon);
    if(!foto)b.wall(x-s*.395,3.65,c,2.62,1.24,0xffc47a,'bloom',-s*pi/2,uv);
    // El utillaje se concentra en los puestos de cabecera y se alterna a
    // lo largo de la vía para no repetir una colección en cada columna.
    const cerca=foto||i<8||n-i<=7;
    equipment(b,s,z,i,cerca,foto);
    if(!foto){
      b.wall(x-s*.023,3.23,z+.45,.82,6.542,0x271c17,'shadow',-s*pi/2,s>0?uv:reverse);
      b.floor(x-s*.55,-.021,z,1.41,2.77,0x261d1e,'shade',uv);
    }
  }
}

function roof(b,lo,hi,bay,n){
  const pane=(s,u,v,color,mat,end=hi,start=lo)=>{
    const a=top(u),c=top(v);
    b.panel([[s*u,a,start],[s*v,c,start],[s*v,c,end],[s*u,a,end]],color,mat);
  };
  for(const s of sides){
    pane(s,0,1.61,0xafa598,'roof');
    pane(s,1.61,2.94,0xcde3ff,'window');
    const extra=lo+3*bay;
    pane(s,2.94,5.15,0xa6988a,'roof');
    pane(s,5.15,6.56,0xcde3ff,'window',extra);
    pane(s,6.56,edge,0xa6988a,'roof');
    pane(s,5.15,6.56,0xa6988a,'roof',hi,extra);
    for(const a of [5.15,5.85,6.56])line(b,s*a,top(a)-.052,(lo+extra)*.5,.061,.092,extra-lo,0x41546a);
    for(const a of [.04,1.61,2.275,2.94,4.62,6.29,7.94]){
      const w=a===2.275?.041:.083;
      line(b,s*a,top(a)-w*.68,(lo+hi)*.5,w,w*1.48,hi-lo,a===2.275?0x536879:0x595856);
    }
  }
  for(let i=0;i<=n;i++){
    const z=lo+i*bay;
    for(const s of sides){
      // Perfil armado en los pórticos. Los tirantes en cruz se leen
      // contra los lucernarios incluso a ras de carril.
      for(const [off,h,d,c] of [[.132,.191,.071,web],[.252,.057,.205,blue]])
        b.beam([0,ridge-off,z],[s*edge,eave-off,z],h,d,c,enamel);
      b.beam([s*(edge-.29),7.844,z],[s*7.15,8.929,z],.14,.167,blue,enamel);
      if(i===n)continue;
      for(let q=1;q<=4;q++){
        const a=z+bay*q/5;
        if(i<3)b.beam([s*5.15,top(5.15)-.042,a],[s*6.56,top(6.56)-.042,a],.052,.049,0x455261,enamel);
        b.beam([s*1.61,top(1.61)-.042,a],[s*2.94,top(2.94)-.042,a],.052,.049,0x455261,enamel);
      }
      if(i%2===0){
        for(const q of sides)b.tube([s*(2.844-q*1.574),top(2.844-q*1.574)-.248,z],
          [s*(2.844+q*1.574),top(2.844+q*1.574)-.248,z+bay],.02,0x455567,steel);
      }
      for(const a of [.742,5.627]){
        const x=s*a,h=top(a)-.86;
        const t=z+bay*(s>0?.46:.49);
        line(b,x,h+.486,t,.043,.697,.043,dark,steel);
        b.column(x,h+.244,t,.108,.21,0x53504c,steel,'tube');
        b.solid('taper',x,h+.07,t,.573,.214,.573,0x655f59,steel);
        b.column(x,h-.046,t,.239,.045,0xffeac4,neon,'tube');
      }
    }
  }
}

function crane(b,z,x,cables){
  const half=edge-.628,span=half*2;
  for(const [y,w,h,d,c] of [[6.926,span,.645,.371,0xec9912],
    [6.595,span+.174,.098,.539,0xd18a14],[7.271,span+.174,.082,.536,yellow],
    [7.346,span,.074,.117,0x545353],[7.681,span,.036,.045,0x7d6948]])
    line(b,0,y,z,w,h,d,c);
  for(let i=-6;i<=6;i++)line(b,i*1.28,7.5,z,.034,.399,.034,0xb48b47);
  for(const q of sides){
    line(b,q*half,6.748,z,.412,.402,1.927,0xc88311);
    for(const p of sides)b.solid('column',q*half,6.638,z+p*.719,.256,.503,.256,pipe,steel,0,0,pi/2);
  }
  line(b,x,6.664,z,.918,.272,1.146,dark,steel);
  line(b,x,6.695,z-.592,.699,.433,.289,0x484742,steel);
  for(const q of sides){
    line(b,x+q*.377,6.926,z-.381,.073,.705,.275,0x303133,steel);
    b.solid('column',x+q*.344,6.728,z-.758,.257,.107,.257,0x656361,steel,0,pi/2);
    line(b,x+q*.267,6.696,z-.819,.079,.056,.011,yellow);
  }
  // Tambor de cable estriado, reductora y corona del carro.
  const drum=(i,y,a,w,d,c)=>b.solid('column',i,y,z+a,w,d,w,c,steel,0,0,pi/2);
  drum(x,6.65,-.799,.258,.573,0x292c2e);
  for(let i=-6;i<=6;i++)drum(x+i*.039,6.65,-.799,.266,.017,0x686257);
  for(const q of sides){
    drum(x+q*.272,6.65,-.799,.323,.044,0x4e5353);
    b.solid('column',x+q*.356,6.729,z-.851,.133,.119,.133,0x292d2e,steel,0,pi/2);
    b.solid('tube',x+q*.356,6.729,z-.917,.068,.025,.068,0xc8ae7e,steel,0,pi/2);
    for(let i=0;i<10;i++){
      const a=i*pi/5;
      b.box(x+q*.356+.127*Math.sin(a),6.729+.127*Math.cos(a),z-.795,.039,.056,.055,pipe,steel,0,0,-a);
    }
    line(b,x+q*.217,7.164,z-.315,.028,.683,.032,dark);
    line(b,x+q*.256,6.232,z-.732,.018,.821,.018,0x332e27,steel);
  }
  line(b,x,6.497,z-.739,.782,.045,.381,rubber);
  line(b,x,7.482,z-.134,.546,.082,.515,0x544d3e);
  if(cables){
    // Gancho recogido fuera del gálibo de los pantógrafos.
    const h=5.508;
    for(const q of sides)b.tube([x+q*.192,6.61,z-.847],[x+q*.081,h,z-.319],.012,rubber,steel);
    line(b,x,h,z-.319,.198,.234,.114,0xe99813);
    b.column(x,h-.183,z-.319,.046,.16,0x504438,steel,'tube');
    for(let i=0;i<8;i++){
      const pt=t=>[x-.102*Math.sin(t*.62),h-.344+.094*Math.cos(t*.62),z-.319];
      b.tube(pt(i),pt(i+1),.027,0x3e3830,steel);
    }
  }
}

// Cada puesto es accesible desde el andén de mantenimiento. Las herramientas
// y los mandos están hechos de sólidos y admiten primeros planos laterales.
function equipment(b,s,z,i,close,foto){
  const at=u=>s*(edge-u);
  const piece=(u,y,v,w,h,d,c,m=enamel)=>line(b,at(u),y,z+v,w,h,d,c,m);
  const full=close||i%4===0;
  piece(.409,2.053,0,.048,.314,.244,0xb3321e);
  piece(.434,2.058,0,.016,.187,.117,0xf5ebd6);
  piece(.428,1.682,0,.06,.153,.193,0xecc141);
  if(!full){
    piece(.345,.456,1.26,.55,.932,.87,i%2?0x305c7a:0x68423a);
    piece(.374,.965,1.26,.618,.091,.947,dark);
    return;
  }
  // Cuadro y seccionador, tubo galvanizado y emergencia.
  piece(.18,1.602,1.376,.301,.82,.836,0x53514b);
  piece(.342,1.618,1.376,.047,.769,.791,0xb0a897);
  piece(.378,1.705,1.26,.044,.48,.019,pipe,steel);
  piece(.387,1.713,1.553,.037,.087,.134,dark);
  piece(.371,1.453,1.128,.027,.093,.132,yellow);
  piece(.239,2.955,1.5,.034,1.93,.038,pipe,steel);
  if(i%2===0){
    b.column(at(.49),1.103,z+.029,.112,.643,0xb53322,enamel);
    b.ball(at(.49),1.42,z+.029,.223,.126,.223,0xb53322,enamel);
    piece(.49,1.531,.052,.061,.125,.186,dark);
    piece(.599,1.124,.029,.012,.164,.144,0xeee1c5);
    piece(.526,1.149,.172,.037,.53,.037,rubber);
  }
  if(!close&&i%8!==0)return;
  // Placa de riesgo eléctrico de esmalte, con borde y símbolo en relieve.
  piece(.196,2.225,-1.79,.138,.427,.394,0x333333);
  piece(.269,2.225,-1.79,.016,.399,.37,0xf6efe1);
  const mark=(x,coords,c)=>b.panel((s>0?coords:coords.reverse()).map(([v,y])=>[at(x),2.225+y,z-1.79+v]),c,enamel);
  mark(.28,[[-.156,-.087],[.156,-.087],[0,.165]],0x262327);
  mark(.285,[[-.127,-.072],[.127,-.072],[0,.133]],0xf8c62b);
  mark(.29,[[.025,.095],[-.045,.011],[.002,.003]],0x262327);
  mark(.29,[[-.028,.02],[.052,.02],[-.015,-.058]],0x262327);
  piece(.287,2.088,-1.79,.019,.042,.306,0xc6271a);
  // Carro de herramientas con frentes de cajón, tiradores y cuatro ruedas.
  function cabinet(v,width,h,col,drawers){
    piece(.448,h*.5+.116,v,.579,h,width,0x22282d);
    piece(.747,h*.5+.116,v,.045,h-.044,width-.05,col);
    piece(.453,h+.143,v,.636,.066,width+.069,0x494945,steel);
    for(const a of sides){
      piece(.78,h*.5+.112,v+a*(width*.5-.028),.077,h+.016,.041,col);
      for(const q of sides)b.solid('tube',at(.44+.208*q),.06,z+v+(width*.5-.093)*a,.158,.066,.158,rubber,enamel,0,0,pi/2);
    }
    for(let k=0;k<drawers;k++){
      const y=h+.085-.109*k;
      piece(.779,y-.028,v,.025,.056,width-.094,0x242932);
      piece(.803,y,v,.048,.023,width-.12,0xd4c9b0,steel);
    }
    if(!foto)b.floor(at(.54),-.017,z+v,1.53,width*1.72,0x120e11,'shade',uv);
  }
  cabinet(-1.703,1.016,.944,0x155785,6);
  if(i%3!==0)cabinet(-.742,.688,.793,0x9e3026,2);
  // Toma de corriente y manguera arrollada sobre una horquilla.
  piece(.217,1.854,-.841,.246,.32,.187,0xd99418);
  piece(.394,1.919,-.841,.176,.068,.094,dark,steel);
  for(let k=0;k<3;k++){
    const u=.381+k*.047,r=.292+.023*k;
    const pt=t=>[at(u),1.58+(r+.07)*Math.cos(t),z-.841+r*.778*Math.sin(t)];
    for(let j=0;j<14;j++)b.tube(pt(j*pi/7),pt((j+1)*pi/7),.025,
      k===1?0x343032:rubber,steel);
  }
  piece(.448,1.22,-.616,.048,.61,.039,rubber);
  piece(.448,.91,-.616,.052,.095,.052,0xab844b,steel);
  for(const [a,c] of [[2.084,0x225688],[2.334,0x957641]]){
    piece(.198,1.381,a,.196,.295,.171,c);
    piece(.292,1.423,a,.056,.059,.067,0xf0af32);
    piece(.13,2.197,a,.033,1.369,.037,zinc,steel);
  }
}

function endWall(b,s,z,foto){
  const frame=(u,y,d,w,h,t,c,m=enamel)=>line(b,u,y,z-s*d,w,h,t,c,m);
  const w=2.814,h=6.21;
  for(const q of sides){
    const x=q*(edge+w)/2;
    b.wall(x,h*.5-.017,z,edge-w,h+.034,0xb2a89a,'wall',s>0?pi:0);
    frame(q*(w+.121),h*.5,.141,.245,h+.137,.314,web);
    frame(q*(w+.153),h*.5,.32,.109,h+.204,.063,flange);
    frame(q*5.35,4.31,.153,.22,8.685,.303,blue);
    frame(q*5.35,7.633,.3,.135,2.148,.109,flange);
    frame(q*(w+.64),1.57,.196,.314,.339,.143,0xeca319);
    for(const t of [3.36,5.08]){
      frame(q*t,.521,.896,.213,1.113,.216,0x232429);
      for(let j=0;j<4;j++)frame(q*t,j*.25+.153,.896,.217,.132,.219,0xf0aa1b);
    }
    for(const y of [2.4,4.81,5.862])frame(x,y,.066,edge-w,.061,.118,pipe,steel);
  }
  b.wall(0,(h+eave)/2,z,edge*2,eave-h,0xa69e95,'wall',s>0?pi:0);
  b.panel([[-edge,eave,z],[edge,eave,z],[0,ridge,z]],0x968d83,'wall');
  frame(0,6.658,.171,edge*2,.213,.209,blue);
  frame(0,8.397,.171,edge*2,.274,.264,blue);
  frame(0,h+.153,.235,w*2+.659,.36,.484,0x55585a,steel);
  for(let i=0;i<5;i++)frame(0,h+.409+i*.097,.176,w*2,.076,.067,0x948f88,steel);
  if(!foto)b.wall(0,h*.5-.026,z+s*.038,w*2,h+.038,0xffffff,'day',s>0?pi:0,uv);
}
