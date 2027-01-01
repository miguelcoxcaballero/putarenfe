"""Añade a voz-xx.json la duración sin silencios de cada fragmento (tercer número, en segundos).
La megafonía la necesita para encadenar los avisos sin que se pisen. Uso: python3 -I duraciones.py"""
import json, os, subprocess, glob
import numpy as np
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'dist', 'complementos', 'megafonia')
BR = {1: [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320], 2: [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160]}
SR = {3: [44100, 48000, 32000], 2: [22050, 24000, 16000], 0: [11025, 12000, 8000]}
for f in sorted(glob.glob(f'{D}/voz-*.json')):
    b = f[:-5] + '.bin'; raw = open(b, 'rb').read(); d = json.load(open(f, encoding='utf-8'))
    pos = {}; n = 0; sr = None; limpio = bytearray()
    for k, q in d.items():
        i, fin, n0 = q[0], q[0] + q[1], n
        if raw[i:i + 3] == b'ID3': i += 10 + (raw[i + 6] << 21 | raw[i + 7] << 14 | raw[i + 8] << 7 | raw[i + 9])
        while i + 4 <= fin and raw[i] == 255 and raw[i + 1] & 0xE0 == 0xE0:
            v = raw[i + 1] >> 3 & 3; sr = SR[v][raw[i + 2] >> 2 & 3]; m = 1152 if v == 3 else 576
            t = (144 if v == 3 else 72) * BR[1 if v == 3 else 2][raw[i + 2] >> 4] * 1000 // sr + (raw[i + 2] >> 1 & 1); limpio += raw[i:i + t]; i += t; n += m
        pos[k] = (n0, n)
    pcm = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-f', 'mp3', '-i', '-', '-ac', '1', '-ar', str(sr), '-f', 's16le', '-'], input=bytes(limpio), capture_output=True).stdout, '<i2') / 32768
    for k, q in d.items():
        x = np.abs(pcm[pos[k][0]:pos[k][1]]); w = np.flatnonzero(x >= .006)
        q[2:] = [round(float((min(len(x), w[-1] + 660) - max(0, w[0] - 220)) / sr), 2) if len(w) else .1]
    open(f, 'w', encoding='utf-8').write(json.dumps(d, ensure_ascii=False, separators=(',', ':')))
    L = [q[2] for q in d.values()]; print(os.path.basename(f), sr, 'Hz', len(d), 'fragmentos', 'pcm', len(pcm), 'previsto', n, 'media', round(float(np.mean(L)), 2), {k: d[k][2] for k in ('f:llegada', 'f:enbreve', 'f:acceso') if k in d})
