const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1700,height:1240}});
await p.route('**/cabina-dibujos.js',r=>r.fulfill({contentType:'text/javascript',body:"export const funda=()=>''"}));
await p.goto('http://127.0.0.1:8197/iberia-ferroviaria/');await p.waitForFunction(()=>globalThis.iberia);await p.evaluate(()=>iberia.start({scenario:{id:'today',teach:false}}));await p.waitForFunction(()=>iberia.ready);await p.waitForTimeout(2000);
console.log(await p.evaluate(()=>{iberia.setSpeed(0);const a=iberia.atlas;a.setMargin?.({top:0,left:0,right:0,bottom:0});iberia.s.minute=750;a.tilt(0);return JSON.stringify([a.cam,Object.keys(a)])+' '+document.querySelector('#atlas').innerHTML.slice(0,900)}));
await p.waitForTimeout(1500);await p.evaluate(()=>iberia.atlas.center([-2.35,39.85],1.05,0));await p.waitForTimeout(9000);
console.log(await p.evaluate(()=>JSON.stringify(iberia.atlas.cam)));
await p.addStyleTag({content:'body *{visibility:hidden!important}'+(process.env.VE||'#atlas .terrain,#atlas .terrain-fringe')+'{visibility:visible!important}'});await p.waitForTimeout(500);
await p.screenshot({path:'estaciones/mapa.png'});await b.close()})()
