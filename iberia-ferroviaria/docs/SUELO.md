# Trazados en zonas pobladas

En **Infraestructura → Construir**, elige las localidades. Fija primero la orientación del andén en las que carecen de estación. El estudio reserva tiempo y dinero antes de ofrecer alternativas. En el informe puedes comparar kilómetros, tiempo de marcha, movimiento de tierras, longitud en túnel y viaducto, ocupación, riesgo y presupuesto.

## Qué calcula el juego

La búsqueda horizontal consulta la ocupación a lo largo de la franja, además del relieve y los enlaces existentes. El perfil vertical vuelve a comprobar la cobertura de los túneles. La opción automática compara costes y evita excavar una sucesión de túneles de unos pocos metros en cada manzana. Las demás opciones favorecen el rodeo, el paso en superficie o el soterramiento. Una estación en el centro y las vías de enlace pueden impedir que desaparezca toda la afección.

| Paso | Conceptos adicionales |
| --- | --- |
| Superficie | Adquisición de la franja y desmontes, demoliciones, posibles realojos y reposición de servicios |
| Viaducto | Suelo para pilas, servidumbre y accesos provisionales |
| Falso túnel | Ocupación temporal de la calle, reposiciones y protección de edificios |
| Perforación profunda | Servidumbres de subsuelo, vigilancia de cimentaciones, ocupación en bocas |
| Variante exterior | Menor afección urbana con posible aumento de distancia, obra y coste de explotación |

Los precios son hipótesis de juego en euros por metro cuadrado. Las 15 bandas entre 68 y 2.200 € dependen del tamaño del núcleo y de la concentración edificada. Se descuenta la partida de suelo ya incorporada al coste básico. Se separan metros cuadrados de adquisición, servidumbre y ocupación temporal. Una misma parcela puede soportar distintos derechos. Las áreas estimadas no se pueden sumar para obtener una superficie catastral. En el modelo, 15 m de recubrimiento separan falso túnel de perforación en profundidad a efectos de riesgo. No es un criterio de proyecto constructivo. El riesgo se acumula por exposición, costes de realojo, bocas y meses de tramitación.

## Procedimiento de referencia en España

Para una línea de la Red Ferroviaria de Interés General se parte del estudio de viabilidad. Se valora la demanda, el coste y el beneficio social frente a otras soluciones, incluida la de no actuar. El estudio informativo examina alternativas y pasa por información pública durante 30 días hábiles. La evaluación ambiental depende del proyecto. La aprobación de los proyectos que corresponda conlleva la declaración de utilidad pública y la necesidad de ocupación. El juego comprime fases y calendarios.

La Administración General del Estado ejerce la potestad expropiatoria. El administrador de infraestructuras puede ser el beneficiario y pagar las expropiaciones. Cabe llegar a un mutuo acuerdo. Si se discrepa del justiprecio se intercambian hojas de aprecio y puede intervenir el Jurado de Expropiación. En ocupación urgente se prevén actas previas y depósito, entre otros trámites. La simulación reserva un premio de afección del 5 % sobre el valor expropiado que prevé sin acuerdo. El precio convenido de mutuo acuerdo engloba los conceptos indemnizatorios. El suelo rural y el urbanizado tienen reglas de valoración distintas. La cobertura física detectada desde satélite no determina la situación jurídica de un terreno.

- [Ley 38/2015 del sector ferroviario, arts. 5 y 6](https://www.boe.es/buscar/act.php?id=BOE-A-2015-10440#a5)
- [Ley de Expropiación Forzosa, arts. 24, 29 a 31, 47 y 52](https://www.boe.es/buscar/act.php?id=BOE-A-1954-15431#aveinticuatro)
- [Reglamento de Expropiación Forzosa, art. 26](https://www.boe.es/buscar/act.php?id=BOE-A-1957-7998)
- [Texto refundido de la Ley de Suelo y Rehabilitación Urbana, arts. 36 y 37](https://www.boe.es/buscar/act.php?id=BOE-A-2015-11723#a36)

## Datos y reproducción

- [ESA WorldCover 2021 v200](https://doi.org/10.5281/zenodo.7254221), clase 50 de superficie edificada. © ESA WorldCover project 2021. Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium. [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- [Núcleos de población del IGN](https://api-features.ign.es/collections/nuc), contornos y población de 37.497 núcleos. © Instituto Geográfico Nacional, [licencia de uso IGN](https://www.ign.es/web/ign/portal/politica-datos).
- Adaptación para el juego en `proyecto/tools/red/suelo.py`. Se agrupan 6 × 6 píxeles de la fuente de resolución nominal 10 m. Un paso de 0,0005° equivale aproximadamente a 40–50 m de ancho por 56 m. Los edificios aislados, la fecha de captura y la agregación pueden producir omisiones. Esta capa es independiente del modelo altimétrico.

Desde `proyecto`, con Python 3, GDAL, NumPy y SciPy, ejecuta `python3 tools/red/suelo.py /ruta/cache`. Se descargan las fuentes fuera del juego. La cabecera TFSU identifica la versión, el tamaño de sector y su número. Cada sector de 3° se divide en 500 × 500 bloques de 12 × 12 celdas. Se omiten bloques vacíos, se empaquetan dos bandas por byte y se comprime todo con gzip. El estudio descarga la capa cuando hace falta. Si no está disponible, utiliza la máscara urbana general y lo indica en la ficha.
