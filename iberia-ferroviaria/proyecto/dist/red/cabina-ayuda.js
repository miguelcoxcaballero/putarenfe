// Ayuda en dibujo técnico: un solo trazo, un color de acento y el movimiento justo para entender el gesto.
const mano='<path class="cab-mano" d="M0 0c3 0 5 2 5 5v14l3-1c2 0 4 1 4 2 3-1 5 0 5 2 3 0 4 1 4 4v7c0 8-4 13-11 13H3c-5 0-8-3-10-7l-6-11c-1-3 2-5 5-3l3 3V5c0-3 2-5 5-5z"/>';
const tren='<path d="M-34 8V-4q0-4 4-4h38c12 0 20 7 25 16zM-28-3h7v5h-7zM-16-3h7v5h-7zM-4-3h7v5h-7z"/>';
const costa='M37 22 44 30 64 29 92 33 108 31 126 40 145 41 158 47 150 58 131 66 122 82 124 92 113 104 108 118 88 120 76 128 64 122 48 120 38 117 40 104 34 98 42 80 40 62 44 46 30 44 28 30z';
const GESTOS=[
  ['Crear línea','une',`<circle cx="52" cy="98" r="7"/><circle cx="188" cy="52" r="7"/><path class="cab-rojo cab-traza" pathLength="1" d="M59 96 C98 84 120 60 181 54"/><g class="cab-m-une">${mano}</g>`],
  ['Mover','mueve',`<g class="cab-m-mapa" transform="translate(28 -4)"><path d="${costa}"/></g><g class="cab-m-mueve">${mano}</g>`],
  ['Acercar y entrar','acerca',`<path d="M84 104V58h22V46h28v12h22v46zM78 104h84M114 104V84h12v20M94 70h8v10h-8zM138 70h8v10h-8z"/><circle cx="120" cy="55" r="4"/><path class="cab-rojo" d="M66 44 44 28m0 12V28h12M174 44l22-16m0 12V28h-12M66 108l-22 16m0-12v12h12M174 108l22 16m0-12v12h-12"/>`],
  ['Construir','obra',`<path d="M16 76q40-18 84 0t124-8"/><path class="cab-rojo cab-traza" pathLength="1" d="M20 104H220"/><path d="M32 98v12M48 98v12M64 98v12M80 98v12M96 98v12M112 98v12M128 98v12M144 98v12M160 98v12M176 98v12M192 98v12M208 98v12"/>`],
  ['Velocidad','tiempo',`<circle cx="72" cy="76" r="34"/><path d="M72 48v4M72 100v4M44 76h4M96 76h4"/><path class="cab-rojo cab-m-aguja" d="M72 76V54"/><path d="M126 64h22v24h-22zM152 64h22v24h-22zM178 64h22v24h-22z"/><path class="cab-rojo" d="m134 70 6 6-6 6M158 70l6 6-6 6M164 70l6 6-6 6M183 70l5 6-5 6M188 70l5 6-5 6M193 70l5 6-5 6"/>`],
  ['Ingresos','caja',`<path d="M16 110h208"/><g class="cab-m-tren">${tren}</g><path d="M150 104V92h12v12M170 104V80h12v24M190 104V62h12v42"/><path class="cab-rojo" d="M146 74 196 40m-12 0h12v12"/>`]
];
export const gestos=()=>`<ol class="cab-gestos">${GESTOS.map(([t,c,s])=>`<li class="cab-g-${c}"><svg viewBox="8 14 224 122" aria-hidden="true">${s}</svg><b>${t}</b></li>`).join('')}</ol>`;

const TECLAS=[
  [['Esc',1.300,'Menú'],['1',1,'1×'],['2',1,'6×'],['3',1,'30×'],['4',1,'2 h'],['5',1,'4 h'],['6'],['7'],['8'],['9'],['0'],['+',1,'Acercar'],['−',1,'Alejar']],
  [['Tab',1.600],['Q'],['W'],['E'],['R'],['T',1,'Inclinar'],['Y'],['U'],['I'],['O'],['P',1,'Prensa'],['?',1.700,'Ayuda']],
  [['Inicio',1.900,'Todo el mapa'],['A'],['S'],['D'],['F',1,'Buscar'],['G'],['H'],['J'],['K'],['L',1,'Línea'],['Intro',2.400]],
  [['Mayús',2.300],['Z'],['X'],['C'],['V'],['B',1,'Obra'],['N',1,'Norte'],['M',1,'Capas'],[','],['.'],['↑',1,'Mover'],['']],
  [['Ctrl S',2.300,'Guardar'],['',1.400],['Espacio',5.600,'Pausa'],['',1],['←',1,''],['↓',1,''],['→',1,'']]
];
export const teclado=()=>`<div class="cab-teclas" role="img" aria-label="Teclado. ${TECLAS.flat().filter(t=>t[2]).map(t=>t[0]+': '+t[2]).join('. ')}">${TECLAS.map(f=>`<div>${f.map(([t,w=1,n])=>`<kbd style="grid-column:span ${Math.round(w*10)}"${n!==undefined?' class="cab-util"':''}><b>${t}</b>${n?`<span>${n}</span>`:''}</kbd>`).join('')}</div>`).join('')}</div>`;

const carril=(x,w,t)=>`<path d="M${x-w/2-8} 60h${w+16}M${x-w/2-4} 60v-3l2-2V44h-4v-4h12v4h-4v11l2 2v3M${x+w/2-4} 60v-3l2-2V44h-4v-4h12v4h-4v11l2 2v3"/><path class="cab-rojo" d="M${x-w/2+3} 28h${w-6}M${x-w/2+3} 24v8M${x+w/2-3} 24v8"/><text x="${x}" y="18">${t}</text>`;
const TERMINOS=[
  ['Ancho de vía','Métrico, internacional e ibérico, en metros.',carril(40,32,'1,000')+carril(120,46,'1,435')+carril(204,54,'1,668')],
  ['Ancho variable','El eje cambia de ancho al pasar despacio por el cambiador.','<path d="M8 60h92q20 0 28 6h104M8 28h92q20 0 28-6h104"/><path class="cab-rojo" d="M50 28v32M190 22v44"/><path d="M42 24h16M42 64h16M182 18h16M182 70h16"/>'],
  ['Catenaria','25 kV en alta velocidad y 3 kV en la red convencional.','<path d="M10 12h220M10 26h220M70 12v14M130 12v14M190 12v14"/><path class="cab-rojo" d="m96 54 16-26h20l-16 26"/><path d="M50 70V60q0-6 6-6h116q16 2 24 16z"/>'],
  ['TEU','Un contenedor de 20 pies. Uno de 40 ocupa dos.','<path d="M30 20h66v34H30zM42 26v22M54 26v22M66 26v22M84 26v22M112 20h100v34H112zM162 20v34M22 60h196M44 66h.100M196 66h.100"/><circle cx="48" cy="66" r="5"/><circle cx="192" cy="66" r="5"/>'],
  ['Bo′Bo′, Co′Co′','Dos o tres ejes motores en cada bogie.','<path d="M14 44V24q0-8 8-8h78v28zM134 44V24q0-8 8-8h88v28z"/><g class="cab-rojo"><circle cx="30" cy="56" r="8"/><circle cx="50" cy="56" r="8"/><circle cx="72" cy="56" r="8"/><circle cx="92" cy="56" r="8"/><circle cx="146" cy="56" r="7"/><circle cx="162" cy="56" r="7"/><circle cx="178" cy="56" r="7"/><circle cx="196" cy="56" r="7"/><circle cx="210" cy="56" r="7"/><circle cx="224" cy="56" r="7"/></g>'],
  ['PK','Distancia desde el origen de la línea.','<path d="M8 64h224M48 64V42M120 64V42M192 64V42M30 16h36v26H30zM102 16h36v26h-36zM174 16h36v26h-36z"/><text x="48" y="35">41</text><text x="120" y="35">42</text><text x="192" y="35">43</text>']
];
export const terminos=()=>`<dl class="cab-terminos">${TERMINOS.map(([t,x,s])=>`<div><svg viewBox="0 0 240 78" aria-hidden="true">${s}</svg><dt>${t}</dt><dd>${x}</dd></div>`).join('')}</dl>`;
