export function createShell(root,route,studio,signal){
  root.innerHTML=`<style>canvas{display:block;width:100%;height:100%;touch-action:none}canvas[hidden]{display:none}button{position:absolute;z-index:5;top:15px;left:15px;border:0;border-radius:7px;background:#101f2a;color:#f2f1e9;padding:12px 16px}</style>
    <canvas tabindex="0"></canvas><canvas hidden></canvas><button type="button">Volver</button>`;
  const [canvas,planCanvas]=root.querySelectorAll('canvas');
  root.querySelector('button').onclick=()=>route('close');
  root.addEventListener('keydown',e=>e.key==='Escape'?route('close'):route('keydown',e.code),{signal});
  root.addEventListener('keyup',e=>route('keyup',e.code),{signal});
  return {canvas,planCanvas,populate(){},engine(){},mode(v){canvas.hidden=v;planCanvas.hidden=!v},
    status(){},pick(){},rotate(){},frame(){},progress(){},loaded(){},issue(e){console.warn(e)},update(){},dispose(){}};
}
