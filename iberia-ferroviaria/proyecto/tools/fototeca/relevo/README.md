# Relevo para Claude

Miguel te encarga todo lo pendiente. La rama codex/relevo-claude contiene un corte de trabajo, sin reconstrucción web y sin desplegar. Integra los cambios en el código más reciente por partes. Las imágenes finales del taller todavía no están instaladas. No publiques esta rama tal cual.

## Material de promoción

En el Drive privado de Miguel abre «promoción Iberia ferroviaria». El índice incluye los 53 vídeos publicados. Los archivos de trabajo están en /workspace/trailers, las fotografías en /workspace/fotos y las copias de producción en /workspace/trailers/output. Los ZIP de producción no se subieron a Drive. Si no compartimos equipo no presupongas acceso a esos archivos. No incorpores enlaces privados ni mezclas a GitHub. Continúa por [MONTAJE.md](MONTAJE.md).

## Taller y Trenes Pop

En [fotografía](../../trenes3d/fotografia/README.md) están los scripts y las indicaciones para reanudar las 62 imágenes de Cycles sin perder las ya calculadas. Conserva el mismo encuadre y taller en ambas épocas. El 103 azul en Sevilla Santa Justa ya está en dist/red/media/anden-2027.webp con su pie y texto alternativo. Completa la pareja con la misma cámara en 2026. Convierte el PNG con sharp a 1672 × 941, WebP de calidad 90, effort 5, en dist/red/media/anden.webp. Conserva las libreas completas. El nombre parodia del ETR 1000 es Caracol Rossa.

Desde proyecto, sustituye F por la carpeta de WebP y catalogo.json. Comprueba los dos años antes de instalar. Si hubo cambios de malla o pintura actualiza solo los modelos afectados. El comparador se ha ensayado en PC y móvil con la muestra parcial. Los scripts de adaptación se escribieron para este estado de los archivos. Antes de usarlos comprueba la diferencia con lo que hayas tocado.

    export R="$PWD" F="/workspace/fotos"
    node tools/fototeca/taller.mjs "$F" --verificar
    node tools/fototeca/taller.mjs "$F"
    cd tools/fototeca/relevo
    python3 pintura.py --fichas
    python3 galeria.py --instalar
    python3 docs_foto.py --instalar
    cp epocas.test.mjs "$R/tools/red/pruebas/"
    cd "$R"
    node tools/fototeca/audit.mjs
    node tools/trenes3d/contrato.mjs
    node --test tools/red/pruebas/epocas.test.mjs
    python3 tools/planos/fotos.py --check

Ejecuta tools/red/taller-ui.mjs con GAME_URL apuntando a proyecto/dist/red/ servido por HTTP. Verifica el nuevo comparador con los 29 vehículos y la salida de Visita 3D. Comprueba las pruebas de zoom y reforma. Después reconstruye con npm run web:build, comprueba los bytes de todo el árbol de Pages y revisa el resultado en el sitio publicado. La publicación estaba cerca del límite. Evita añadir los ZIP y los MP4 del Drive al repositorio del juego.

## Referencias

Los nuevos planos de Chamartín distinguen dos niveles de pasos subterráneos. El registro de consultas refleja los nombres actuales, incluidos los cambios de rótulos. Las filas pendientes de nueva consulta se distinguen en el TSV. El número de fotos vistas por estación no implica diez por vestíbulo. Continúa el repaso de salas, accesibilidad, circulación segura y desniveles e incorpora la documentación que aún falta.
