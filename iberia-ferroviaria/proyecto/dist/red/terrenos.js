import {btn} from './ui.js';

export function landInfo(){
  const law=(id,article,title)=>`<a href="https://www.boe.es/buscar/act.php?id=BOE-A-${id}#${article}" target="_blank" rel="noopener noreferrer">${title} ↗</a>`;
  // Corte del terreno en los tres casos: por encima, por debajo o dando un rodeo.
  const casas=[[84,20],[106,30],[128,16]].map(([x,h])=>`<path d="M${x} ${70-h}h16v${h}h-16z" fill="#a9949f"/>`).join(''),suelo='<path d="M0 70H220V120H0z" fill="#d3c3a8"/>';
  const corte=d=>`<svg viewBox="0 0 220 120" aria-hidden="true">${d}</svg>`,casos=[
    ['Superficie',corte(`${suelo}<path d="M84 50h16v20H84zM128 54h16v16h-16z" fill="#a9949f"/><path d="M0 67H220" stroke="#e14924" stroke-width="5"/><path d="M106 70V40h16v30" fill="none" stroke="#a9949f" stroke-width="1.5" stroke-dasharray="4 3"/>`),3,1,1],
    ['Túnel',corte(`${suelo}${casas}<path d="M0 67C40 67 44 98 76 98h68c32 0 36-31 76-31" fill="none" stroke="#2a0c25" stroke-width="13"/><path d="M0 67C40 67 44 98 76 98h68c32 0 36-31 76-31" fill="none" stroke="#e14924" stroke-width="4"/>`),1,3,2],
    ['Rodear',corte(`<path d="M0 0H220V120H0z" fill="#d3c3a8"/><path d="M84 42h18v16H84zM106 36h18v22h-18zM92 62h16v16H92zM112 62h20v14h-20z" fill="#a9949f"/><path d="M0 60C40 60 46 104 108 104S176 60 220 60" fill="none" stroke="#e14924" stroke-width="5"/>`),1,2,3]];
  const nivel=(t,n)=>`<span aria-label="${t}, nivel ${n} de 3"><small>${t}</small><i>${[1,2,3].map(k=>`<u class="${k<=n?'si':''}"></u>`).join('')}</i></span>`;
  return `<div class="ob-casos">${casos.map(([t,d,a,b,c])=>`<section>${d}<h3>${t}</h3>${nivel('Suelo',a)}${nivel('Obra',b)}${nivel('Tiempo',c)}</section>`).join('')}</div>
    <div class="ob-letra"><details name="suelo"><summary>De dónde salen los datos</summary><p>Huella edificada de ESA WorldCover de 2021, núcleos del IGN y su población. Cada celda mide unos 50 m. Los euros por m² son valores de juego y una mancha edificada no es una parcela catastral.</p></details>
    <details name="suelo"><summary>Cómo se expropia en España</summary><p>El estudio informativo se expone al público 30 días hábiles. Al aprobar el proyecto se declara la utilidad pública. El administrador ferroviario paga el justiprecio, con un 5 % de premio de afección. Si no hay acuerdo, decide el Jurado de Expropiación.</p>
    <p>${law('2015-10440','a5','Sector ferroviario, arts. 5 y 6')}, ${law('1954-15431','aveinticuatro','Expropiación forzosa, arts. 24 a 31, 47 y 52')}, ${law('2015-11723','a36','Suelo, arts. 36 y 37')}</p></details></div>
    <div class="ob-contrato-pie">${btn('close-modal','Volver al estudio','','','primary')}</div>`;
}
