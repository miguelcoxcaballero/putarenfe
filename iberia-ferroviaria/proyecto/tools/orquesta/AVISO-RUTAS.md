# Rutas pedidas por ChatGPT (01:35)

Los MP3 se guardan una sola vez, en `proyecto/dist/assets/musica/`, y `music.js` usa un prefijo configurable: `globalThis.TENFE_MUSIC_ROOT`. Durante la composición se escriben en `assets/musica/`; el agente de integración los mueve al final y ajusta `render.py`.
