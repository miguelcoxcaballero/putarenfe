// Lector de referencia de la maqueta de ciudad (véase FORMATO.md).
// Uso en Node: node lector.mjs ../../../dist/complementos/ciudad/datos/60000.bin
export function descifrar(b) {
  if (b[0] !== 84 || b[1] !== 70 || b[2] !== 67 || b[3] !== 49) throw Error('No es una maqueta de ciudad.');
  const L = new DataView(b.buffer, b.byteOffset).getUint32(4, true);
  const cab = JSON.parse(new TextDecoder().decode(b.subarray(8, 8 + L)));
  const col = k => { const [d, n] = cab.columnas[k] || [0, 0]; return b.subarray(8 + L + d, 8 + L + d + n); };
  const varints = k => {
    const c = col(k), v = new Uint32Array(c.length); let n = 0, i = 0;
    while (i < c.length) { let x = 0, d = 0, y; do { y = c[i++]; x |= (y & 127) << d; d += 7; } while (y & 128); v[n++] = x >>> 0; }
    return v.subarray(0, n);
  };
  const coords = k => {
    const u = varints(k), v = new Float32Array(u.length); let e = 0, n = 0;
    for (let i = 0; i < u.length; i += 2) {
      e += (u[i] >>> 1) ^ -(u[i] & 1); n += (u[i + 1] >>> 1) ^ -(u[i + 1] & 1);
      v[i] = e * cab.paso; v[i + 1] = n * cab.paso;
    }
    return v;
  };
  const poligonos = p => ({anillos: varints(p + '.anillos'), vertices: varints(p + '.vertices'), xy: coords(p + '.xy')});
  return {
    cab,
    edificios: {uso: col('ed.uso'), marca: col('ed.marca'), base: varints('ed.base'), alero: varints('ed.alero'),
      tejado: varints('ed.tejado'), ...poligonos('ed')},
    superficies: {tipo: col('sup.tipo'), ...poligonos('sup')},
    lineas: {tipo: col('lin.tipo'), ancho: varints('lin.ancho'), vertices: varints('lin.vertices'), xy: coords('lin.xy')},
    arboles: {forma: col('arb.forma'), xy: coords('arb.xy')}
  };
}

export async function leerCiudad(url) {
  const r = await fetch(url);
  if (!r.ok) return null;
  const flujo = r.body.pipeThrough(new DecompressionStream('gzip'));
  return descifrar(new Uint8Array(await new Response(flujo).arrayBuffer()));
}

// Comprobación de coherencia: tamaños de columnas, sentido de los anillos y límites.
export function comprobar({cab, edificios: ed, superficies: su, lineas: li, arboles: ar}) {
  const fallos = [], N = cab.n.edificios, exige = (ok, t) => { if (!ok) fallos.push(t); };
  const suma = v => v.reduce((a, b) => a + b, 0);
  for (const k of ['uso', 'marca', 'base', 'alero', 'tejado', 'anillos']) exige(ed[k].length === N, 'ed.' + k + ' ' + ed[k].length + ' ≠ ' + N);
  exige(ed.vertices.length === suma(ed.anillos), 'ed.vertices'); exige(ed.xy.length === 2 * suma(ed.vertices), 'ed.xy');
  exige(su.tipo.length === cab.n.superficies && su.anillos.length === cab.n.superficies, 'sup'); exige(su.xy.length === 2 * suma(su.vertices), 'sup.xy');
  exige(li.tipo.length === cab.n.lineas && li.ancho.length === cab.n.lineas, 'lin'); exige(li.xy.length === 2 * suma(li.vertices), 'lin.xy');
  exige(ar.forma.length === cab.n.arboles && ar.xy.length === 2 * cab.n.arboles, 'arb');
  let a = 0, p = 0, alReves = 0, bajos = 0, cortos = 0;
  for (let i = 0; i < N; i++) {
    if (ed.alero[i] <= ed.base[i]) bajos++;
    for (let k = 0; k < ed.anillos[i]; k++) {
      const n = ed.vertices[a++], v = ed.xy.subarray(2 * p, 2 * (p + n)); p += n; let s = 0;
      if (n < 3) cortos++;
      for (let j = 0; j < n; j++) { const q = (j + 1) % n; s += v[2 * j] * v[2 * q + 1] - v[2 * q] * v[2 * j + 1]; }
      if ((k === 0) !== (s > 0)) alReves++;
    }
  }
  exige(!alReves, alReves + ' anillos con el sentido cambiado'); exige(!bajos, bajos + ' edificios sin altura'); exige(!cortos, cortos + ' anillos de menos de 3 vértices');
  for (const m of cab.marcas) exige(m.edificio < N && (m.edificio < 0 || ed.marca[m.edificio] & 2), 'marca ' + m.nombre);
  return {fallos, vertices: ed.xy.length / 2};
}

if (globalThis.process?.argv[1]?.endsWith('lector.mjs') && process.argv[2]) {
  const {readFileSync} = await import('node:fs'), {gunzipSync} = await import('node:zlib');
  let mal = 0;
  for (const f of process.argv.slice(2)) {
    const bruto = readFileSync(f), d = descifrar(new Uint8Array(gunzipSync(bruto))), r = comprobar(d);
    if (r.fallos.length) mal++;
    console.log(f.split('/').pop(), d.cab.nombre, bruto.length, 'bytes', JSON.stringify(d.cab.n), r.vertices, 'vértices', r.fallos.length ? 'FALLOS: ' + r.fallos.join('; ') : 'correcto');
  }
  process.exitCode = mal ? 1 : 0;
}
