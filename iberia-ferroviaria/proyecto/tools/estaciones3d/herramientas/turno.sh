#!/bin/bash
# turno.sh ORDEN…  Ejecuta un trabajo pesado cuando haya hueco. El 3D tiene 4 huecos; música, sonido, ciudad y propósito comparten uno propio con prioridad baja.
mkdir -p /tmp/turnos; T0=$(date +%s); HUECOS="1 2 3 4"; NI=5
if echo "$PWD $*" | grep -qE 'orquesta|sonido|/audio|/ciudad|proposito'; then HUECOS="bajo"; NI=14; fi
while :; do for i in $HUECOS; do exec 9>"/tmp/turnos/$i"; if flock -n 9; then T1=$(date +%s); nice -n $NI "$@"; R=$?; echo "$(date +%H:%M:%S) hueco=$i espera=$((T1-T0)) dura=$(($(date +%s)-T1)) sale=$R ${*:1:4}" | cut -c1-200 >> /home/user/cache/turnos.log; exit $R; fi; done; sleep 1.2; done
