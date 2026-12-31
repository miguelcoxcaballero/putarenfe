#!/usr/bin/env node
// Abre un tren en Chromium con el motor real y guarda capturas.
//
//   node banco.mjs s103                                   vistas habituales, librea nueva
//   node banco.mjs s103 --fecha=2026-05-01                librea antigua (nueva desde 2027-01-01)
//   node banco.mjs s103 --vistas=34,morro,bogie,puerta,techo,lateral,frontal,cola,entero,ventanas,pantografo,34d
//   node banco.mjs s103 --vistas=-6,2,-8/0,1.8,4/35       cámara libre: ojo/objetivo/campo (varias, con ; entre ellas)
//   --producto=AVE --coches=8 --calidad=0|1|2 --nivel=medio --noche --puertas=1 --limpia=.5 --panto=.5
//   --carpeta=/tmp/taller            modelos de prueba en vez de los publicados
//   --procedural                                          material simplificado de apoyo
//   --salida=CARPETA  --prefijo=x  --ancho=1280 --alto=720  --servir
//
//   --via=1000|1435|1668 --webgpu --pruebas --lluvia --minuto=826 --velocidad=-33
//   --vistas=acceso,acceso-izquierdo,acceso-cola,salon-embarque,pasillo,pasillo-final,placa
//   --proxima=Segovia --llegada=923 --destino=Gijón --linea=IC
// Con --pruebas se pueden pasar varios modelos o la palabra todos.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import os from 'node:os';
import {fileURLToPath} from 'node:url';

const aqui = path.dirname(fileURLToPath(import.meta.url)), proyecto = path.resolve(aqui, '../..');
const op = {}, libres = [];
for (const a of process.argv.slice(2)) {
  const m = /^--([\w-]+)(?:=(.*))?$/.exec(a);
  if (m) op[m[1]] = m[2] ?? true; else libres.push(a);
}
if (!libres.length && !op.servir) { console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\nimport ')[0]); process.exit(0); }
const tipos = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.hdr': 'application/octet-stream'};
const MODELOS = '/dist/complementos/trenes/modelos/', permitidas = [proyecto + path.sep, ...(op.carpeta ? [path.resolve(op.carpeta) + path.sep] : [])];
const servidor = http.createServer((req, res) => {
  const ruta = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const f = path.resolve(op.carpeta && ruta.startsWith(MODELOS) ? path.join(path.resolve(op.carpeta), ruta.slice(MODELOS.length)) : path.join(proyecto, ruta === '/' ? 'tools/trenes3d/banco.html' : ruta));
  if (!permitidas.some(p => f.startsWith(p))) { res.writeHead(403); return res.end(); }
  fs.readFile(f, (e, d) => {
    if (e) { res.writeHead(404); return res.end(); }
    res.writeHead(200, {'content-type': tipos[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store'});
    res.end(d);
  });
});
await new Promise(r => servidor.listen(op.servir && op.servir !== true ? +op.servir : 0, '127.0.0.1', r));
const base = `http://127.0.0.1:${servidor.address().port}`;
if (op.servir) { console.log(`${base}/tools/trenes3d/banco.html?tren=${libres[0] || 's103'}`); await new Promise(() => {}); }

const id = libres[0], salida = path.resolve(op.salida || path.join(process.env.TENFE_QA || os.tmpdir(), 'trenes', id, 'banco'));
fs.mkdirSync(salida, {recursive: true});
const require = createRequire(import.meta.url);
let pw;
for (const r of ['playwright', '/opt/node22/lib/node_modules/playwright', '/usr/local/lib/node_modules_global/playwright']) try { pw = require(r); break; } catch {}
const nav = await pw.chromium.launch({args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', ...(op.webgpu ? ['--enable-unsafe-webgpu','--enable-features=Vulkan','--use-vulkan=swiftshader'] : [])]});
let codigo = 0;
try {
  const ancho = +(op.ancho || 1280), alto = +(op.alto || 720), p = await nav.newPage({viewport: {width: ancho, height: alto}});
  p.on('console', m => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|swiftshader|Automatic fallback|favicon|404/i.test(m.text())) console.log(`[${m.type()}] ${m.text().slice(0, 900)}`); });
  p.on('pageerror', e => { codigo = 1; console.log('[excepción] ' + (e.stack || e.message)); });
  await p.goto(base + '/tools/trenes3d/banco.html');
  await p.waitForFunction('window.listo', null, {timeout: 90000});
  if (op.pruebas) {
    const resultados = await p.evaluate(async x => {
      const modulo = await import('/tools/trenes3d/pruebas.js');
      return modulo.comprobar(banco, x);
    }, libres);
    console.table(resultados);
    if (resultados.some(r => r.error)) codigo = 1;
  } else {
  const i = await p.evaluate(o => banco.abrir(o), {modelo: op.modelo || id, producto: op.producto || 'AVE', fecha: op.fecha || '2027-03-01', coches: +op.coches || 0, calidad: op.calidad === undefined ? 2 : +op.calidad,
    nivel: op.nivel, noche: !!op.noche, procedural: !!op.procedural, ancho, alto, via:+op.via || undefined, webgpu:!!op.webgpu, destino:op.destino, linea:op.linea, tension:op.tension,ocupacion:+op.ocupacion||0,
    carga:op.carga===undefined ? 1 : +op.carga});
  console.log(JSON.stringify(i));
  const o = {abre: op.puertas === undefined ? undefined : +op.puertas, limpia: op.limpia === undefined ? undefined : +op.limpia, panto: op.panto === undefined ? undefined : +op.panto, avanza: +op.avanza || 0};
  if(op.lluvia || op.minuto!=null || op.velocidad!=null || op.proxima)
    o.tiempo={lluvia:!!op.lluvia,minuto:+op.minuto,velocidad:+op.velocidad||0,
      proxima:op.proxima,llegada:op.llegada!=null?+op.llegada:null};
  let n = 0;
const vistas = String(op.vistas || '34,morro,bogie,puerta,techo,entero');
  for (const v of vistas.split(/[;/]/.test(vistas) ? ';' : ',')) {
    const c = await p.evaluate(([v, o]) => banco.captura(v, o), [v, o]);
    const f = path.join(salida, `${op.prefijo ? op.prefijo + '-' : ''}${v.includes('/') ? 'libre' + ++n : v}${op.noche ? '-noche' : ''}.png`);
    fs.writeFileSync(f, Buffer.from(c.imagen.split(',')[1], 'base64'));
    console.log(f, c.triangulos, 'triángulos', c.llamadas, 'llamadas', c.ms, 'ms');
  }
  }
} catch (e) { codigo = 1; console.log('FALLO:', e.stack || e); }
await nav.close();
servidor.close();
process.exit(codigo);
