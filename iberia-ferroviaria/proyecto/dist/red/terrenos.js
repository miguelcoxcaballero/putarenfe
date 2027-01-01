import {btn,sub,blurb} from './ui.js';

export function landInfo(){
  const law=(id,article,title)=>`<a href="https://www.boe.es/buscar/act.php?id=BOE-A-${id}#${article}" target="_blank" rel="noopener noreferrer">${title} ↗</a>`;
  return `<div class="stack">
    ${blurb('El área y el precio se estiman para comparar trazados. Una mancha edificada no es una parcela catastral.','map')}
    ${sub('Al dibujar el corredor')}
    <p>El estudio cruza la huella edificada de ESA WorldCover de 2021 con los núcleos del IGN y su población. Una celda mide unos 40–50 m de ancho por 56 m. Si falla la descarga, se usa la capa urbana general del mapa. Los importes en euros por m² son valores de juego.</p>
    <p><b>En superficie</b> se compra la franja necesaria. Los desmontes la ensanchan. Se añaden construcciones, reposición de servicios y posibles realojos. En viaducto se ocupa sobre todo el suelo de las pilas y se reserva el vuelo.</p>
    <p><b>Bajo tierra</b> se cuentan las servidumbres, las bocas y la protección de los edificios. Un falso túnel requiere espacio de obra en la calle. Una perforación profunda reduce la afección en superficie y encarece la excavación.</p>
    <p><b>Al rodear el núcleo</b> se reduce la presión sobre el suelo a cambio de más vía, tiempo de viaje y, a veces, curvas más cerradas. Ninguna estrategia elimina la afección en las estaciones elegidas.</p>
    ${sub('Cómo se tramita en España')}
    <p>La viabilidad contrasta alternativas, incluida la de no intervenir. El estudio informativo se somete a información pública durante 30 días hábiles. La tramitación ambiental depende de la actuación. Con la aprobación del proyecto se declara la utilidad pública y la necesidad de ocupación.</p>
    <p>En la red estatal, la Administración ejerce la potestad expropiatoria. El administrador ferroviario puede ser beneficiario y paga el justiprecio. Cabe acordarlo con el propietario de mutuo acuerdo. Si hay desacuerdo se intercambian hojas de aprecio y puede resolver el Jurado de Expropiación.</p>
    <p>La simulación separa adquisición, servidumbre y ocupación temporal. Reserva el premio de afección del 5 % sobre el valor expropiado que prevé sin acuerdo. El importe pactado ya incluye todos los conceptos. Los meses y riesgos son estimaciones, no plazos legales.</p>
    <p>${law('2015-10440','a5','Sector ferroviario, arts. 5 y 6')} · ${law('1954-15431','aveinticuatro','Expropiación forzosa, arts. 24 a 31, 47 y 52')} · ${law('2015-11723','a36','Suelo, arts. 36 y 37')}</p>
    ${btn('close-modal','Volver al estudio','arrow-left','','primary')}</div>`;
}
