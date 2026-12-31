// Estación viva · qué haría un jefe de estación con experiencia. Mira un viernes, encuentra lo
// que más duele y dice cuánto se arregla con cada cosa. Aconseja; no decide.
import {AFORO_EMBARQUE, RITMO_CONTROL, acotar, detallarEstacion, redondear} from './modelo.js';
import {mejoras} from './mejoras.js';

const num = (n, d = 0) => redondear(n, d).toLocaleString('es-ES'), pct = n => num(n * 100) + ' %';
/**
 * Los problemas de la estación, del más grave al menos.
 * @param {object} estado
 * @param {number} [n=3]  Cuántos como mucho.
 * @returns {Array<{zona:string, gravedad:'critico'|'serio'|'aviso', peso:number, problema:string, consejo:string, mejora:string|null, coste:number|null, disponible:boolean}>}
 *   `mejora` es el id del catálogo que lo arregla, para poner un botón; `null` si basta con cambiar una política.
 */
export function consejos(estado = {}, n = 3) {
  const base = {...estado, hora: undefined, punta: undefined, dia: 'viernes'}, d = detallarEstacion(base), e = d.estacion, a = d.ahora, lista = [], catalogo = mejoras(estado), ficha = id => catalogo.find(m => m.id === id);
  const pon = (zona, peso, problema, consejo, id = null) => { const m = id && ficha(id); lista.push({zona, gravedad: peso >= 1.6 ? 'critico' : peso >= 1 ? 'serio' : 'aviso', peso: redondear(peso, 2), problema, consejo, mejora: id, coste: m ? m.coste : null, disponible: m ? m.disponible : true}); };
  const con = (cambio, leer) => leer(detallarEstacion({...base, ...cambio}));
  if (e.controles > 0 && a.colaControl > 5) {
    const abiertos = a.abiertos, todos = e.turnos === 'todos' ? a.colaControl : con({turnos: 'todos'}, x => x.ahora.colaControl);
    let k = 0, cola = a.colaControl; while (cola > 4 && k < 20) { k++; cola = con({turnos: 'todos', controles: e.controles + k}, x => x.ahora.colaControl); }
    if (todos <= 5) pon('control', a.colaControl / 9, `Un viernes hay ${num(a.colaControl)} min de cola con ${num(abiertos)} de ${num(e.controles)} carriles abiertos.`, `Abre todos los turnos: la cola baja a ${num(todos, 1)} min.`);
    else {
      const rapido = e.ritmoControl < RITMO_CONTROL * 1.6 && ficha('escaner-rapido'), conRapido = con({turnos: 'todos', ritmoControl: e.ritmoControl * 1.28}, x => x.ahora.colaControl), carril = ficha('carril-control');
      const caro = !carril?.disponible || (rapido?.disponible && conRapido <= 4 && rapido.coste < carril.coste * k);
      pon('control', a.colaControl / 9, `Un viernes hay ${num(a.colaControl)} min de cola en el control.`, caro && rapido ? `Con escáneres rápidos bajaría a ${num(conRapido, 1)} min.` : `Con ${k === 1 ? 'un carril más' : num(k) + ' carriles más'} bajaría a ${num(cola, 1)} min.`, caro && rapido ? 'escaner-rapido' : 'carril-control');
    }
  }
  if (a.colaTornos > 3) pon('tornos', a.colaTornos / 6, `Los tornos retienen a la gente ${num(a.colaTornos)} min.`, 'Más tornos, o menos ganas de cobrar.', 'tornos');
  if (a.ocupVestibulo > .72) {
    const sobran = Math.max(0, a.dentro - .7 * a.dentro / a.ocupVestibulo), m2 = sobran / AFORO_EMBARQUE / .62, reforma = m2 > e.vestibuloM2 * .55 && ficha('reforma')?.disponible;
    pon('vestibulo', a.ocupVestibulo / .85, `El vestíbulo llega al ${pct(a.ocupVestibulo)} de su aforo un viernes.`, `Faltan unos ${num(Math.ceil(m2 / 50) * 50)} m². ${reforma ? 'Con parches no se llega: toca reforma.' : 'Con una ampliación se nota desde el primer día.'}`, reforma ? 'reforma' : 'vestibulo');
  }
  if (a.ocupAnden > .9) pon('anden', a.ocupAnden / 1.1, `En el andén tocan a ${num(a.m2Anden, 1)} m² por persona.`, e.mecanicas < 1 ? 'Unas escaleras mecánicas lo vacían antes de que llegue el siguiente tren.' : 'Hace falta otro andén.', e.mecanicas < 1 && ficha('escaleras-mecanicas')?.disponible ? 'escaleras-mecanicas' : 'via-nueva');
  if (a.usoVias > .7) pon('vias', a.usoVias / .85, `En hora punta las vías están ocupadas al ${pct(a.usoVias)}.`, a.esperaVia >= 1 ? `Los trenes esperan ${num(a.esperaVia)} min para entrar. Falta un andén.` : 'Aún caben los trenes. Los del año que viene, no.', 'via-nueva');
  if (d.cuello === 'trenes' && d.viajeros > d.capacidadDia * .9) pon('trenes', d.viajeros / d.capacidadDia, 'Los viernes, los trenes salen llenos.', e.salidasDia < d.capacidad.trenesMaximos * .9 ? 'Vías hay de sobra: pide más trenes.' : 'No caben más trenes: que sean más largos.', e.salidasDia < d.capacidad.trenesMaximos * .9 ? null : 'anden-largo');
  if (e.conservacion < 48) pon('conservacion', (62 - e.conservacion) / 22, `La estación se cae a trozos: conservación, ${num(e.conservacion)} de 100.`, e.limpieza < 1.2 ? 'Sube la limpieza. Es lo más barato que vas a hacer este año.' : 'La limpieza ya no basta: hace falta una reforma.', e.limpieza < 1.2 ? null : 'reforma');
  if (e.renta > 1.3 && d.comercio.cobertura < .6) pon('renta', e.renta / 1.5, `Con esa renta, el ${pct(1 - d.comercio.abiertos)} de los locales tiene la persiana bajada.`, 'Baja la renta: cobrarás menos por metro y más en total.');
  else if (e.locales > 0 && d.comercio.abiertos < .7) pon('locales', 1 - d.comercio.abiertos + .4, `Sobran locales: el ${pct(1 - d.comercio.abiertos)} no vende ni para la luz.`, e.renta > .8 ? 'Baja la renta o espera a tener más viajeros.' : 'Hacen falta viajeros, no escaparates.');
  else if (d.comercio.cobertura < .45 && d.viajeros > 1500) pon('locales', .95 - d.comercio.cobertura, e.locales < 1 ? 'No hay ni una tienda, y la gente trae hambre.' : `De cada diez cosas que buscan tus viajeros, encuentran ${num(Math.max(1, d.comercio.cobertura * 10))}.`, e.locales < 1 ? 'Abre un local. Con que tenga café, basta.' : 'Abre más locales.', 'locales');
  if (d.notas.acceso < 55) pon('acceso', (75 - d.notas.acceso) / 32, 'Con maleta, carrito o silla no se llega bien al tren.', 'Los ascensores tienen ayuda pública. Se agradecen todos los días.', e.ascensores < 1.5 ? 'ascensores' : 'intercambiador');
  if (d.notas.confort < 48) {
    const falta = [['climatizacion', 1 - e.climatizacion], ['paneles', 1 - e.paneles], ['aseos', 1.1 - e.aseos * 1.1], ['marquesina', .9 - e.marquesina * .9]].filter(x => ficha(x[0])?.disponible).sort((x, y) => y[1] - x[1])[0];
    if (falta) pon('confort', (66 - d.notas.confort) / 26, `Se espera mal: confort, ${num(d.notas.confort)} de 100.`, {climatizacion: 'Climatizar el vestíbulo.', paneles: 'Paneles que digan la verdad.', aseos: 'Aseos nuevos, y pronto.', marquesina: 'Un techo en el andén.'}[falta[0]], falta[0]);
  }
  if (estado.barrio && estado.barrio.vecinos < 42) pon('barrio', (62 - estado.barrio.vecinos) / 24, 'Los vecinos están hartos.', estado.barrio.precio > estado.barrio.precioBase * 1.08 && estado.barrio.suelo !== 'protegido' ? 'Han subido los alquileres: reserva más suelo protegido.' : 'Menos vallas y más bicis.', estado.barrio.precio > estado.barrio.precioBase * 1.08 && estado.barrio.suelo !== 'protegido' ? null : 'bicis');
  return lista.sort((x, y) => y.peso - x.peso).slice(0, Math.round(acotar(n, 0, 20)));
}
