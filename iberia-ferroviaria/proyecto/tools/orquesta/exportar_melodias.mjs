// Exporta las 14 piezas originales de music.js (melodías A/B nota a nota, acordes, forma y tempo) a melodias.json.
// Uso: node exportar_melodias.mjs   — las piezas nuevas y las reorquestadas leen siempre ese JSON, nunca music.js.
import {writeFileSync} from 'node:fs';
import {SONGS, DIRECTIONS, midi, chord} from '../../dist/music.js';

const POR_DEFECTO = ['intro', 'A', 'B', 'A2', 'B2', 'A', 'B', 'A2', 'outro'];
const melodia = texto => {
  let p = 0; const notas = [];
  for (const ficha of texto.trim().split(/\s+/)) {
    const [n, d] = ficha.split(':'), dur = Number(d);
    if (n !== '-') notas.push({pulso: p, dur, midi: midi(n), nota: n});
    p += dur;
  }
  return {notas, pulsos: p};
};
const salida = {};
for (const s of SONGS) {
  const d = DIRECTIONS[s.id] || {};
  const parte = k => { const m = melodia(s[k].mel); return {acordes: s[k].chords, notas: m.notas, pulsos: m.pulsos, compases: s[k].chords.length}; };
  for (const k of ['A', 'B']) s[k].chords.join(' ').split(' ').forEach(chord);   // falla aquí si algún acorde no es válido
  salida[s.id] = {id: s.id, titulo: s.title, familia: s.family, animo: s.mood, estilo: s.style, bpm: s.bpm, compas: s.meter, swing: !!s.swing, forma: s.form || POR_DEFECTO,
    intro: d.intro || s.intro || null, outro: d.outro || s.outro || null, proposito: d.purpose || '', solistas: d.leads || s.leads || {}, A: parte('A'), B: parte('B')};
}
writeFileSync(new URL('./melodias.json', import.meta.url), JSON.stringify(salida, null, 1) + '\n');
for (const s of Object.values(salida)) console.log(s.id.padEnd(14), s.compas, s.bpm, 'A', s.A.notas.length, 'notas', s.A.pulsos / s.compas, 'comp.', '· B', s.B.notas.length, 'notas', s.B.pulsos / s.compas, 'comp. ·', s.forma.join(' '));
