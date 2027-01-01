// Lector del formato .malla (tools/trenes3d/exportar.py). Sin dependencias.
// 'TF3D' | u32 versión | u32 n | JSON | datos por componentes en diferencias.

async function inflar(datos) {
  // Algún servidor ya entrega el fichero descomprimido (Content-Encoding).
  if (datos[0] !== 0x1f || datos[1] !== 0x8b) return datos;
  const flujo = new Blob([datos]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Uint8Array(await new Response(flujo).arrayBuffer());
}

// sRGB de 8 bits a lineal de 16 bits normalizado.
const LINEAL = Uint16Array.from({length: 256}, (_, i) => {
  const c = i / 255;
  return Math.round((c <= .04045 ? c / 12.92 : Math.pow((c + .055) / 1.055, 2.4)) * 65535);
});

export function decodificar(b) {
  if (b[0] !== 84 || b[1] !== 70 || b[2] !== 51 || b[3] !== 68) throw new Error('No es un fichero .malla');
  const n = new DataView(b.buffer, b.byteOffset).getUint32(8, true);
  const cab = JSON.parse(new TextDecoder().decode(b.subarray(12, 12 + n)));
  let o = 12 + n;
  const bajo16 = m => { const p = o; o += 2 * m; return i => b[p + i] | b[p + m + i] << 8; };
  const mallas = {};
  for (const [nombre, grupos] of Object.entries(cab.mallas)) {
    mallas[nombre] = grupos.map(g => {
      const m = g.nv, pos = new Float32Array(3 * m), nor = new Float32Array(3 * m);
      for (let k = 0; k < 3; k++) {
        const v = bajo16(m), a = g.lo[k], e = (g.hi[k] - a) / 65535;
        for (let i = 0, s = 0; i < m; i++) {
          s = s + v(i) & 65535;
          pos[3 * i + k] = a + ((s << 16 >> 16) + 32768) * e;
        }
      }
      const oct = [0, 1].map(() => {
        const r = new Float32Array(m);
        if (g.normales === 16) {
          const v = bajo16(m);
          for (let i = 0, s = 0; i < m; i++) r[i] = ((s = s + v(i) & 65535) << 16 >> 16) / 32767;
        } else {
          for (let i = 0, s = 0; i < m; i++) r[i] = ((s = s + b[o + i] & 255) << 24 >> 24) / 127;
          o += m;
        }
        return r;
      });
      for (let i = 0; i < m; i++) {
        let x = oct[0][i], y = oct[1][i];
        const z = 1 - Math.abs(x) - Math.abs(y), t = Math.max(-z, 0);
        x += x >= 0 ? -t : t;
        y += y >= 0 ? -t : t;
        const l = 1 / Math.hypot(x, y, z);
        nor[3 * i] = x * l;
        nor[3 * i + 1] = y * l;
        nor[3 * i + 2] = z * l;
      }
      let uv = null;
      if (g.uv) {
        uv = new Float32Array(2 * m);
        for (let k = 0; k < 2; k++) {
          const v = bajo16(m);
          for (let i = 0, s = 0; i < m; i++) uv[2 * i + k] = (s = s + v(i) & 65535) / 65535;
        }
      }
      const col = new Uint16Array(4 * m).fill(65535);
      for (let k = 0; k < 3; k++) {
        for (let i = 0, s = 0; i < m; i++) col[4 * i + k] = LINEAL[s = s + b[o + i] & 255];
        o += m;
      }
      const q = 3 * g.nt, ind = m > 65535 ? new Uint32Array(q) : new Uint16Array(q);
      for (let i = 0, s = 0; i < q; i++) {
        const v = (b[o + i] | b[o + q + i] << 8 | b[o + 2 * q + i] << 16 | b[o + 3 * q + i] << 24) >>> 0;
        ind[i] = s += v & 1 ? -(v + 1) / 2 : v / 2;
      }
      o += 4 * q;
      return {clase: g.clase, pos, nor, uv, col, ind};
    });
  }
  return {...cab, mallas};
}

export async function leerDatos(datos) {
  return decodificar(await inflar(datos));
}

// El parabrisas de la TRAXX lleva un marco de geometría propia. En la
// lámina de mercancías de 2027, la zona gris es algo más ancha que el
// marco y se filtra por la costura lateral. Prolongar el blanco del testero
// en los hombros, como en tools/trenes3d/fotografia/rodaje.py.
export function encajarMarco(ficha,nivel){
  if(ficha?.id!=='s253'||ficha.lamina?.[0]!==4096)return;
  const alto=ficha.lamina[1];
  for(const g of nivel.mallas.cabeza||[]){
    if(g.clase!=='carroceria'||!g.uv)continue;
    for(let i=0,u=0;i<g.pos.length;i+=3,u+=2){
      const x=g.pos[i];
      if(g.uv[u]*4096>3584&&g.uv[u+1]*alto<512&&Math.abs(x)>.89&&g.pos[i+1]>2.16&&g.pos[i+2]<1.7)
        g.uv[u]=(3840-1.48*128*Math.sign(x))/4096;
    }
  }
}

// Un solo lector para toda la flota. La descompresión y la reconstrucción
// de posiciones y normales no tienen por qué interrumpir la cámara.
let obrero, cierre, numero=0, disponible=true, completadas=0;
const lecturas=new Map();
function cerrar(fallo=false) {
  clearTimeout(cierre);
  obrero?.terminate();obrero=null;
  if(fallo)disponible=false;
  for(const {resolver,alarma} of lecturas.values()) {
    clearTimeout(alarma);resolver(null);
  }
  lecturas.clear();
}
function fondo(datos) {
  if(!disponible || typeof Worker!=='function' || datos.byteLength<131072)return null;
  clearTimeout(cierre);
  try {
    if(!obrero) {
      obrero=new Worker(new URL('./decodificador.js',import.meta.url),
        {type:'module',name:'Material rodante'});
      obrero.onerror=e=>{e.preventDefault();cerrar(true);};
      obrero.onmessageerror=()=>cerrar(true);
      obrero.onmessage=({data})=>{
        const q=lecturas.get(data.id);
        if(!q)return;
        clearTimeout(q.alarma);lecturas.delete(data.id);
        if(data.modelo)completadas++;
        q.resolver(data.modelo);
        if(!lecturas.size)cierre=setTimeout(()=>cerrar(),16000);
      };
    }
    return new Promise(resolver=>{
      const id=++numero;
      const alarma=setTimeout(()=>cerrar(true),60000);
      lecturas.set(id,{resolver,alarma});
      // Se retiene la entrada comprimida hasta recibir el resultado por si
      // el navegador impide cargar el módulo de fondo.
      try {obrero.postMessage({id,datos});}
      catch {cerrar(true);}
    });
  } catch {
    cerrar(true);
    return null;
  }
}
export function estadoLectura() {
  return {completadas,pendientes:lecturas.size,disponible:disponible&&typeof Worker==='function'};
}

export async function leerMalla(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  const datos=new Uint8Array(await r.arrayBuffer());
  return await fondo(datos) || leerDatos(datos);
}

// Une grupos de la misma clase en uno, aplicando una matriz 4×4 por filas a
// cada uno (o ninguna). Sirve para dibujar las puertas cerradas con la caja.
export function unir(lista) {
  const porClase = new Map();
  for (const {grupos, matriz} of lista) for (const g of grupos) {
    if (!porClase.has(g.clase)) porClase.set(g.clase, []);
    porClase.get(g.clase).push({g, matriz});
  }
  return [...porClase].map(([clase, partes]) => {
    if (partes.length === 1 && !partes[0].matriz) return partes[0].g;
    const nv = partes.reduce((s, p) => s + p.g.pos.length / 3, 0), ni = partes.reduce((s, p) => s + p.g.ind.length, 0);
    const r = {clase, pos: new Float32Array(3 * nv), nor: new Float32Array(3 * nv), uv: partes[0].g.uv && new Float32Array(2 * nv),
      col: new Uint16Array(4 * nv), ind: nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni)};
    let v = 0, k = 0;
    for (const {g, matriz: M} of partes) {
      const m = g.pos.length / 3;
      r.pos.set(g.pos, 3 * v);
      r.nor.set(g.nor, 3 * v);
      if (M) for (let i = v; i < v + m; i++) {
        for (const [a, w] of [[r.pos, 1], [r.nor, 0]]) {
          const x = a[3 * i], y = a[3 * i + 1], z = a[3 * i + 2];
          for (let f = 0; f < 3; f++) a[3 * i + f] = M[4 * f] * x + M[4 * f + 1] * y + M[4 * f + 2] * z + M[4 * f + 3] * w;
        }
      }
      if (r.uv) r.uv.set(g.uv, 2 * v);
      r.col.set(g.col, 4 * v);
      for (let i = 0; i < g.ind.length; i++) r.ind[k++] = g.ind[i] + v;
      v += m;
    }
    return r;
  });
}
