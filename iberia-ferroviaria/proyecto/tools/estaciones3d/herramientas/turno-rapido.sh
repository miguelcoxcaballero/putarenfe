#!/bin/bash
# Vistas rápidas (<25 s): cola aparte con 2 huecos y límite de tiempo.
D=/home/user/cache/turnos-rapidos; mkdir -p "$D"
while :; do for i in 1 2; do exec 9>"$D/$i"; if flock -n 9; then exec timeout 60 nice -n 2 "$@"; fi; exec 9>&-; done; sleep 0.4; done
