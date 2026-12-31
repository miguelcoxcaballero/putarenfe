// red-real.mjs — Foto de prueba con la España de verdad: el horario oficial que ya trae el juego
// (dist/assets/renfe.json) y el nomenclátor del IGN (dist/red/atlas/nucleos.bin). Solo para las pruebas.
import fs from 'node:fs';
import zlib from 'node:zlib';

const DIST = new URL('../../dist/', import.meta.url);
export const nomenclator = () => JSON.parse(zlib.gunzipSync(fs.readFileSync(new URL('red/atlas/nucleos.bin', DIST))));

const producto = l => /^AVE$/.test(l) ? 'AVE' : l === 'AVLO' ? 'AVLO' : /^AVANT/.test(l) ? 'Avant' : /Euromed|Intercity/i.test(l) ? 'Intercity' : /^C\d/.test(l) ? 'Cercanías'
  : /^(R\d|RG|RT|RL|T1)/.test(l) ? 'Cercanías' : 'Regional';

/** Agrupa las circulaciones de un laborable por línea y recorrido. `minimo` descarta los recorridos sueltos. */
export function fotoReal({ fecha = '2026-03-01', minimo = 1 } = {}) {
  const h = JSON.parse(fs.readFileSync(new URL('assets/renfe.json', DIST)));
  const grupos = new Map();
  for (const [linea, , , t] of h.journeys[0]) {
    if (linea === 'BUS') continue;
    const p = [], m = [];
    for (let i = 0; i < t.length; i += 4) { p.push(t[i]); m.push(t[i + 1]); }
    if (p.length < 2) continue;
    const vuelta = p[0] > p[p.length - 1], q = vuelta ? [...p].reverse() : p, dur = m[m.length - 1] - m[0];
    const mm = vuelta ? [...m].reverse().map(x => m[m.length - 1] - x) : m.map(x => x - m[0]);
    const k = linea + '|' + (/^(C|R)\d/.test(linea) ? q[0] + '>' + q[q.length - 1] + '|' + Math.round(q.length / 4) : q.join(','));
    const g = grupos.get(k); if (g) { g.n++; if (dur < g.dur) { g.dur = dur; g.q = q; g.mm = mm; } } else grupos.set(k, { linea, n: 1, q, mm, dur });
  }
  const st = i => 'st' + h.stations[i][0];
  const servicios = [...grupos.values()].filter(g => g.n >= minimo).map((g, i) => {
    let km = 0; for (let j = 1; j < g.q.length; j++) { const A = h.stations[g.q[j - 1]], B = h.stations[g.q[j]]; km += Math.hypot((A[2] - B[2]) * 85, (A[3] - B[3]) * 111) * 1.15; }
    return { id: 's' + i, nombre: g.linea, producto: producto(g.linea), paradas: g.q.map(st), minutos: g.mm, trenesDia: g.n / 2, ocupacion: .6, puntualidad: 88, km: Math.round(km) };
  });
  return { fecha, semilla: 48213, estaciones: h.stations.map(([c, nombre, lon, lat]) => ({ id: 'st' + c, nombre, lon, lat })), servicios, pueblos: nomenclator() };
}
