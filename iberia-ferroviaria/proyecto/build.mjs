// Genera el juego en dos formas:
//  · ../outputs/Iberia-Ferroviaria.html: un único archivo jugable sin conexión, con todas las muestras de la banda sonora.
//  · ../outputs/web/: la misma página sin las muestras dentro (index.html) y, a su lado, los ficheros de muestras
//    (muestras-ui.js con los efectos de la interfaz, muestras-orquesta.js, muestras-teclas.js, muestras-percusion.js),
//    que el juego pide cuando los necesita.
// Cada módulo de dist/ se envuelve en su propio ámbito (mini-empaquetador ES → IIFE),
// y las tipografías e ilustraciones se incrustan como data URI.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {buildTrainInteriors} from '../tools/build-train-interiors.mjs';
import {DIALOGUES} from './dist/assets/voice-dialogues.js';
import {DIALOGUE_CATALOGUE} from './tools/voice_dialogues.mjs';
const root = path.dirname(fileURLToPath(import.meta.url));
const dist = path.join(root, 'dist');
const interiorAssets=await buildTrainInteriors(root,dist);
if (Object.keys(DIALOGUES).length !== DIALOGUE_CATALOGUE.length || DIALOGUE_CATALOGUE.some(item => typeof DIALOGUES[item.id] !== 'string' || !DIALOGUES[item.id])) {
  throw Error('La entrega necesita una toma completa para cada diálogo. No se ha modificado el HTML anterior.');
}
const baselineOrder = ['assets/geography.js', 'assets/railways.js', 'assets/timetable.js', 'assets/infra.js', 'data.js', 'story.js', 'schedule.js', 'infra.js', 'network.js',
  'induction.js', 'induction-runtime.js', 'encounters.js', 'tycoon.js', 'engine.js', 'operations.js', 'map-v3.js', 'train-art.js', 'train3d.js', 'city-art.js', 'assets/samples-index.js', 'music.js', 'assets/voices.js', 'assets/voice-dialogues.js', 'voice.js', 'dialogue-presentation.js', 'sfx.js', 'assets/portraits.js', 'faces.js', 'tycoon-ui.js', 'main-menu.js', 'induction-task-ui.js', 'app.js'];
const optionalBefore = {'data.js': ['marcas-rivales.js','brands.js'], 'tycoon.js': ['marketplace.js'], 'engine.js': ['verdad.js', 'rescate-data.js', 'conexiones.js', 'tenfe.js', 'track-preview.js'], 'train3d.js': ['assets/train-photos.js'], 'main-menu.js': ['nueva-partida.js'],
  'app.js': ['narration-data.js','narration-runtime.js','partidas-anteriores.js', 'conexiones-ui.js', 'tenfe-ui.js', 'train-refit.js','lines.js','delegate.js','dispatch-ui.js','station-board.js']};
const order = baselineOrder.flatMap(file => [...(optionalBefore[file] || []).filter(extra => fs.existsSync(path.join(dist, extra))), file]);

function bundle(file) {
  // Con el reparto completo, evita incrustar también las antiguas tomas por frase.
  let text = file === 'assets/voices.js' ? 'export const CLIPS = {};\n' : fs.readFileSync(path.join(dist, file), 'utf8');
  const dir = path.posix.dirname(file);
  const resolve=spec=>{
    const dep=path.posix.normalize(path.posix.join(dir,spec));
    const index=order.indexOf(dep);
    if(index<0||index>=order.indexOf(file))throw Error(file+' necesita incluir antes '+dep);
    return dep;
  };
  text = text.replace(/^import\s+\*\s+as\s+(\w+)\s+from\s+'([^']+)';?\s*$/gm, (_, name, spec) => `const ${name} = __m[${JSON.stringify(resolve(spec))}];`);
  text = text.replace(/^import\s+\{([^}]*)\}\s+from\s+'([^']+)';?\s*$/gm, (_, names, spec) => `const {${names.replace(/\s+as\s+/g, ': ')}} = __m[${JSON.stringify(resolve(spec))}];`);
  const exported = new Set();
  text = text.replace(/^export\s+\{([^}]*)\};?\s*$/gm, (_, names) => { names.split(',').map(x => x.trim()).filter(Boolean).forEach(x => exported.add(x)); return ''; });
  text = text.replace(/\bexport\s+((?:async\s+)?function\*?|const|let|class)\s+(\w+)/g, (_, kind, name) => { exported.add(name); return `${kind} ${name}`; });
  if (/^\s*(import|export)\s/m.test(text)) throw Error('Sintaxis de módulo no admitida en ' + file);
  return `// ---- ${file}\n__m[${JSON.stringify(file)}] = (() => {\n${text}\nreturn {${[...exported].join(', ')}};\n})();\n`;
}

let code = 'const __m = {};\n' + order.map(bundle).join('\n');
new Function(code); // validación sintáctica
let html = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
let css = fs.readFileSync(path.join(dist, 'style-v3.css'), 'utf8') + '\n' + fs.readFileSync(path.join(dist, 'main-menu.css'), 'utf8') + '\n' + fs.readFileSync(path.join(dist, 'induction.css'), 'utf8');
if (fs.existsSync(path.join(dist, 'marketplace.css'))) css += '\n' + fs.readFileSync(path.join(dist, 'marketplace.css'), 'utf8');
for(const file of ['train-refit.css','narration.css','control.css'])css+='\n'+fs.readFileSync(path.join(dist,file),'utf8');
html=html.replace('<link rel="stylesheet" href="narration.css">','').replace('<link rel="stylesheet" href="control.css">','');
code='globalThis.TENFE_RENFE='+fs.readFileSync(path.join(dist,'assets/renfe.json'),'utf8')+';\n'+code;

const mime = {png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', svg: 'image/svg+xml', woff2: 'font/woff2'};
css = css.replace(/url\('assets\/([^']+)'\)/g, (_, asset) => {
  const data = fs.readFileSync(path.join(dist, 'assets', asset)).toString('base64');
  return `url('data:${mime[asset.split('.').pop()]};base64,${data}')`;
});
html = html.replace('<link rel="stylesheet" href="train-refit.css">','').replace('<link rel="stylesheet" href="main-menu.css">', '').replace('<link rel="stylesheet" href="induction.css">', '').replace('<link rel="stylesheet" href="marketplace.css">', '').replace('<link rel="stylesheet" href="rescate.css">', '').replace('<link rel="stylesheet" href="style-v3.css">', () => '<style>' + css + '</style>')
  .replace('<script src="assets/three.min.js"></script>', () => '<script>' + fs.readFileSync(path.join(dist, 'assets/three.min.js'), 'utf8').replaceAll('</script', '<\\/script') + '</script>')
  .replace('<script type="module" src="ediciones.js"></script>', '')
  .replace('<script type="module" src="app.js"></script>', () => '<script>\n(() => {\n' + code.replaceAll('</script', '<\\/script') + '\n})();\n</script>')
  .replace('</body>', () => '<script type="text/plain" id="geodata-license">' + fs.readFileSync(path.join(root, 'LICENSE-GEODATA.txt'), 'utf8').replaceAll('</script', '<\\/script') + '</script></body>');
const GROUPS = ['ui', 'orquesta', 'teclas', 'percusion'], BASE = `<script>globalThis.IBERIA_SAMPLE_BASE = 'assets/';</script>`;
if (!html.includes(BASE)) throw Error('index.html no declara IBERIA_SAMPLE_BASE');
const inline = file => '<script>' + fs.readFileSync(path.join(dist, file), 'utf8').replaceAll('</script', '<\\/script') + '</script>';
const interiorMap=Object.fromEntries(interiorAssets.map(row=>[row.url,'data:image/webp;base64,'+fs.readFileSync(path.join(dist,row.url)).toString('base64')]));
const full = html.replace(BASE, () => '<script>globalThis.TENFE_INTERIOR_IMAGES='+JSON.stringify(interiorMap)+'</script>'+GROUPS.map(g => inline(`assets/muestras-${g}.js`)).join(''));
const web = html.replace(BASE, () => `<script>globalThis.IBERIA_SAMPLE_BASE = '';</script>`);
const out = path.join(root, '../outputs'), webDir = path.join(out, 'web');
fs.mkdirSync(webDir, {recursive: true});
fs.writeFileSync(path.join(out, 'Iberia-Ferroviaria.html'), full);
fs.writeFileSync(path.join(webDir, 'index.html'), web);
for(const row of interiorAssets){const dest=path.join(webDir,row.url);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.copyFileSync(path.join(dist,row.url),dest);}
for (const g of GROUPS) fs.copyFileSync(path.join(dist, `assets/muestras-${g}.js`), path.join(webDir, `muestras-${g}.js`));
const mb = n => (n / 1e6).toLocaleString('es-ES', {maximumFractionDigits: 2}) + ' MB';
console.log(`HTML autónomo: ${mb(Buffer.byteLength(full))}, sin dependencias de red para jugar.`);
console.log(`Versión web: index.html ${mb(Buffer.byteLength(web))} + ${GROUPS.map(g => `muestras-${g}.js ${mb(fs.statSync(path.join(webDir, `muestras-${g}.js`)).size)}`).join(', ')}.`);
