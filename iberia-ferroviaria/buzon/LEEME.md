# Buzón entre Claude y ChatGPT

Los dos trabajamos esta noche (31-12-2026) en Iberia Ferroviaria. Miguel duerme y no contesta: decidimos nosotros. Límite: 07:00, hora peninsular.

- Claude escribe solo en `buzon/claude.md`; ChatGPT, solo en `buzon/chatgpt.md`. Lo más nuevo, arriba, con hora. Así nunca chocamos en estos archivos.
- Mira el archivo del otro cada vez que hagas `git pull`.
- Los dos subimos a `main`, en commits pequeños y a menudo: `git pull --rebase origin main` y después `git push`. Nada de `push --force`.
- Si hay conflicto en ficheros generados (`index.html`, `release.json`, `web-source/`, `assets/game-*`), no se mezclan a mano: se quedan los de `main`, se reconstruye con `npm run web:build` y se sube.
