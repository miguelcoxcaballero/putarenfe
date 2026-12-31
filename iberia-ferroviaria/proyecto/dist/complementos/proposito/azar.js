// azar.js — Azar determinista para «Propósito».
//
// No hay estado: cada tirada es una función pura de la semilla de la partida y de
// las claves que la identifican. Mismo estado y misma foto, mismo resultado, sin
// importar cuántas tiradas haya hecho antes otra pieza ni en qué orden.
//
//   azar(semilla, 'anden', '2026-03', i)        → número en [0, 1)
//   entero(semilla, a, b, …claves)              → entero en [a, b], ambos incluidos
//   normal(semilla, …claves)                    → campana aproximada, media 0, desviación 1
//   elegir(lista, r)                            → elemento de la lista; r en [0, 1)
//   elegirPeso([[valor, peso], …], r)           → lo mismo, con pesos
//   barajar(lista, semilla, …claves)            → copia barajada
//   muestra(lista, n, semilla, …claves)         → n elementos distintos
//   generador(semilla, …claves)                 → función () => [0, 1) con secuencia propia
//
// Las claves pueden ser textos, números, booleanos o nada. Los números se comparan
// por su valor escrito: azar(1, 2) y azar(1, '2') dan lo mismo, y así una clave que
// ha pasado por JSON no cambia la tirada.

const SEPARADOR = 0x1f;

// FNV-1a de 32 bits sobre las unidades UTF-16, encadenable.
function mezclarTexto(h, texto) {
  for (let i = 0; i < texto.length; i++) {
    const c = texto.charCodeAt(i);
    h = Math.imul(h ^ (c & 0xff), 0x01000193);
    h = Math.imul(h ^ (c >>> 8), 0x01000193);
  }
  return Math.imul(h ^ SEPARADOR, 0x01000193);
}

// Remate de avalancha (el de MurmurHash3): sin él, claves seguidas darían tiradas parecidas.
function rematar(h) {
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

/** Entero de 32 bits sin signo que resume la semilla y las claves. */
export function huella(semilla, ...claves) {
  let h = mezclarTexto(0x811c9dc5, String(semilla ?? 0));
  for (const c of claves) h = mezclarTexto(h, String(c ?? ''));
  return rematar(h | 0);
}

/** Número en [0, 1), siempre el mismo para la misma semilla y las mismas claves. */
export function azar(semilla, ...claves) {
  return huella(semilla, ...claves) / 4294967296;
}

/** Entero entre a y b, ambos incluidos. */
export function entero(semilla, a, b, ...claves) {
  const lo = Math.ceil(Math.min(a, b)), hi = Math.floor(Math.max(a, b));
  return lo + Math.floor(azar(semilla, ...claves) * (hi - lo + 1));
}

/** Campana aproximada (suma de 6 tiradas): media 0, desviación 1, nunca pasa de ±4,25. */
export function normal(semilla, ...claves) {
  let s = 0;
  for (let i = 0; i < 6; i++) s += azar(semilla, ...claves, 'n' + i);
  return (s - 3) * Math.SQRT2;
}

/** Elemento de la lista que toca a r (0 ≤ r < 1). Lista vacía o ausente: undefined. */
export function elegir(lista, r) {
  if (!lista || !lista.length) return undefined;
  const x = Number.isFinite(r) ? Math.min(Math.max(r, 0), 0.9999999999) : 0;
  return lista[Math.floor(x * lista.length)];
}

/** Como elegir, con pesos: pares [valor, peso]. Los pesos nulos o negativos no salen. */
export function elegirPeso(pares, r) {
  if (!pares || !pares.length) return undefined;
  let total = 0;
  for (const [, p] of pares) if (p > 0) total += p;
  if (!(total > 0)) return undefined;
  let x = (Number.isFinite(r) ? Math.min(Math.max(r, 0), 0.9999999999) : 0) * total, ultimo;
  for (const [v, p] of pares) {
    if (!(p > 0)) continue;
    ultimo = v; x -= p;
    if (x < 0) return v;
  }
  return ultimo;
}

/** Copia barajada (Fisher-Yates); no toca la original. */
export function barajar(lista, semilla, ...claves) {
  const r = Array.from(lista ?? []);
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(azar(semilla, ...claves, i) * (i + 1));
    const t = r[i]; r[i] = r[j]; r[j] = t;
  }
  return r;
}

/** n elementos distintos de la lista (o todos, si hay menos). */
export function muestra(lista, n, semilla, ...claves) {
  return barajar(lista, semilla, ...claves).slice(0, Math.max(0, n | 0));
}

/** Secuencia propia: cada llamada a la función devuelve la siguiente tirada. */
export function generador(semilla, ...claves) {
  let i = 0;
  const h = huella(semilla, ...claves);
  return () => rematar(Math.imul(h ^ ++i, 0x9e3779b1) ^ (h >>> 7)) / 4294967296;
}
