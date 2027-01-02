// Exportación sin navegador. El catálogo y la nave se leen del mismo árbol
// dist que instala el juego. No se rasterizan ni capturan imágenes del visor.
import { readFileSync } from 'node:fs';
import { Batch, shapeGeometry } from '../../../dist/estaciones/geometry.js';
import { MODELS } from '../../../dist/red/material.js';

async function catalogo() {
  const indice = JSON.parse(readFileSync(new URL(
    '../../../dist/complementos/trenes/modelos/indice.json', import.meta.url)));
  const series = MODELS.map(m => {
    const modelo = Object.keys(indice).find(k => k === m.id || indice[k].alias.includes(m.id));
    if (!modelo) throw new Error('Modelo sin malla ' + m.id);
    // El material de venta usa la marca propia. Las texturas de los
    // operadores rivales quedan reservadas para los servicios de esos trenes.
    const base = {local: 'cercanias', narrow: 'regional', freight: 'mercancias'}[m.family] || m.family;
    const antigua = (base === 'intercity' ? 'alvia' : base) + '-antigua';
    const nueva = base + '-nueva';
    if (![antigua, nueva].every(x => indice[modelo].libreas.includes(x)))
      throw new Error('Falta la librea comercial de ' + m.id);
    return {id: m.id, foto: m.id === 's106v' ? '106v' : m.photo,
      nombre: m.name, modelo, antigua, nueva};
  });
  const { nuevos } = await import('../../../dist/red/segunda.js');
  const nuevosPop = nuevos({date: '2027-01-02'});
  return series.concat(['n-bcbb', 'n-dorfler'].map(id => {
    const x = nuevosPop.find(oferta => oferta.id === id);
    if (!x?.foto) throw new Error('Oferta sin fotografía ' + id);
    const serie = series.find(m => m.id === x.model);
    if (!serie) throw new Error('Oferta sin serie ' + x.id);
    return {...serie, oferta: x.id, foto: x.foto, nombre: x.marca + ' · ' + x.titulo};
  }));
}

async function taller(longitud, ancho) {
  const { construirTaller } = await import('../../../dist/estaciones/taller.js');
  const materiales = new Map(), b = new Batch({
    detailed: true,
    mat(id) {
      if (!materiales.has(id)) materiales.set(id, {id});
      return materiales.get(id);
    }
  });
  construirTaller(b, longitud, ancho, true);
  // Traer el prototipo una vez conserva la precisión de las transformaciones y
  // evita pasar millones de coordenadas repetidas entre JS y Blender.
  const formas = {}, grupos = [];
  for (const {shape, material, data} of b.instances.values()) {
    if (!formas[shape]) {
      const g = shapeGeometry(shape);
      formas[shape] = {
        p: [...g.attributes.position.array], n: [...g.attributes.normal.array],
        f: g.index ? [...g.index.array] : Array.from({length: g.attributes.position.count}, (_, i) => i)
      };
    }
    grupos.push({mat: material.id, shape, data});
  }
  for (const [{id: mat}, s] of b.surfaces)
    grupos.push({mat, p: s.position, f: s.indices, c: s.color});
  return {formas, grupos};
}

const [modo, largo, galga] = process.argv.slice(2);
if (modo === 'catalogo') process.stdout.write(JSON.stringify(await catalogo()));
else if (modo === 'taller') process.stdout.write(JSON.stringify(await taller(Number(largo), Number(galga))));
else throw new Error('Uso: node escena.mjs catalogo | taller LONGITUD ANCHO_MM');
