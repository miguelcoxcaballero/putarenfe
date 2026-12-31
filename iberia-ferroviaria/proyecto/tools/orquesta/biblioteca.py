"""Biblioteca de muestras de la orquesta: índice medido de todas las grabaciones útiles.

Cada biblioteca numera las octavas a su manera y ninguna afina igual, así que aquí no se cree al nombre del fichero: se
mide la altura (autocorrelación para la octava, centroide de los armónicos para los cents), el inicio real del sonido,
la zona estable de las notas tenidas, el nivel percibido (ponderación K) y el ruido de fondo. El índice se guarda en
/home/user/cache/orquesta/indice.json y solo se recalcula si cambia este fichero.

    python3 biblioteca.py            construye el índice (varios minutos la primera vez)
    python3 biblioteca.py lista      instrumentos, articulaciones, registros y capas
    python3 biblioteca.py revisar    grabaciones sospechosas (afinación, ruido, arranque tardío)

Fuentes: VSCO 2 CE, VCSL, Virtuosity Drums, D. Smolken y Weresax (CC0); Sonatina Symphonic Orchestra (Creative Commons
Sampling Plus 1.0; trompas tenidas CC BY-SA 3.0); Salamander y tonejs-instruments (CC BY 3.0); jRhodes3d (CC BY-NC 4.0).
"""
import collections, hashlib, json, os, re, sys, threading
from concurrent.futures import ProcessPoolExecutor

os.environ.setdefault('OMP_NUM_THREADS', '2')
import numpy as np
import soundfile as sf
from scipy import signal
from scipy.fft import rfft, irfft

MUESTRAS = os.environ.get('ORQ_MUESTRAS', '/home/user/muestras')
CACHE = os.environ.get('ORQ_CACHE', '/home/user/cache/orquesta')
INDICE = os.path.join(CACHE, 'indice.json')
SR = 48000

VS = 'vsco2/VSCO-2-CE-master/'
SO = 'sso/sso-master/Sonatina Symphonic Orchestra/Samples/'
VC = 'vcsl/VCSL-master/'
VD = 'virtuosity_drums/virtuosity_drums-master/Samples/'
N = r'(?P<n>[A-Ga-g](?:#|s|b)?-?\d)'
SEMIS = {'c': 0, 'd': 2, 'e': 4, 'f': 5, 'g': 7, 'a': 9, 'b': 11}
NOTAS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
# palabras de matiz, de la más suave a la más fuerte
MATIZ = {k: i for i, k in enumerate(['pppp', 'ppp', 'pp', 'p', 'mp', 'mf', 'f', 'ff', 'fff'])}


def nombre_a_midi(s):
    """«C4», «F#3», «Bb2», «eb1», «As4» → MIDI en convenio científico (C4 = 60)."""
    m = re.fullmatch(r'([A-Ga-g])(#|s|b)?(-?\d)', s)
    if not m:
        raise ValueError(f'Nota no válida: {s!r}')
    return 12 * (int(m[3]) + 1) + SEMIS[m[1].lower()] + {'#': 1, 's': 1, 'b': -1, None: 0}[m[2]]


def midi_a_nombre(m):
    m = int(round(m))
    return NOTAS[m % 12] + str(m // 12 - 1)


# ------------------------------------------------------------------ catálogo
# Cada fuente: instrumento, articulación, biblioteca, tipo, carpeta y patrón con grupos n (nota), c (capa) y r (toma).
# tipo: sost (tenida, con bucle) · corta (golpe de arco o lengua) · puls (cuerda pulsada o tecla) · golpe (percusión)
CATALOGO = []


def _f(inst, art, lib, tipo, carpeta, patron, **kw):
    CATALOGO.append(dict(inst=inst, art=art, lib=lib, tipo=tipo, carpeta=carpeta, patron=patron, **kw))


def _cuerdas():
    S = VS + 'Strings/'
    for v, sec in (('violines1', '1st Violins'), ('violines2', '2nd Violins')):
        _f(v, 'sus', 'vsco', 'sost', S + 'Violin Section/susVib', rf'VlnEns_susVib_{N}_v(?P<c>\d)\.wav')
        _f(v, 'trem', 'vsco', 'sost', S + 'Violin Section/Trem', rf'VlnEns_Trem_{N}_v(?P<c>\d)\.wav')
        _f(v, 'spic', 'vsco', 'corta', S + 'Violin Section/Spic', rf'VlnEns_Spic_{N}_v(?P<c>\d)_rr(?P<r>\d)\.wav')
        _f(v, 'pizz', 'vsco', 'puls', S + 'Violin Section/Pizz', rf'VlnEns_Pizz_{N}_v(?P<c>\d)_rr(?P<r>\d)\.wav')
        p = sec.lower().replace(' ', '-')
        _f(v, 'sus', 'sso', 'sost', SO + sec, rf'{p}-sus-{N}\.\w+')
        _f(v, 'trem', 'sso', 'sost', SO + sec, rf'{p}-trm-{N}\.\w+')
        _f(v, 'stac', 'sso', 'corta', SO + sec, rf'{p}-stc-rr(?P<r>\d)-{N}\.\w+')
        _f(v, 'pizz', 'sso', 'puls', SO + sec, rf'{p}-piz-rr(?P<r>\d)-{N}\.\w+')
        _f(v, 'arm', 'sso', 'sost', SO + sec, rf'{p}-hrm-{N}\.\w+')
        _f(v, 'legno', 'sso', 'corta', SO + '1st Violins', rf'1st-violins-col-{N}-(?P<c>p|pp)\d?\.\w+')
    _f('violas', 'sus', 'vsco', 'sost', S + 'Viola Section/susvib', rf'ViolaEns_susvib_{N}_v(?P<c>\d)_1\.wav')
    _f('violas', 'trem', 'vsco', 'sost', S + 'Viola Section/trem', rf'Violas_trem_{N}_v(?P<c>\d)_rr(?P<r>\d)\.wav')
    _f('violas', 'spic', 'vsco', 'corta', S + 'Viola Section/spic', rf'Violas_spic_{N}_v(?P<c>\d)_rr(?P<r>\d)\.wav')
    _f('violas', 'pizz', 'vsco', 'puls', S + 'Viola Section/pizz', rf'ViolaEns_pizz_{N}_v(?P<c>\d)_rr(?P<r>\d)\.wav')
    _f('chelos', 'sus', 'vsco', 'sost', S + 'Cello Section/susvib', rf'susvib_{N}_v(?P<c>\d)_(?P<r>\d)\.wav')
    _f('chelos', 'trem', 'vsco', 'sost', S + 'Cello Section/trem', rf'trem_{N}_v(?P<c>\d)_(?P<r>\d)\.wav')
    _f('chelos', 'spic', 'vsco', 'corta', S + 'Cello Section/spic', rf'spic_{N}_v(?P<c>\d)_RR(?P<r>\d)\.wav')
    _f('chelos', 'pizz', 'vsco', 'puls', S + 'Cello Section/pizzT', rf'pizzT_{N}_v(?P<c>\d)_RR(?P<r>\d)\.wav')
    B = S + 'Solo Contrabass/'
    _f('contrabajos', 'sus', 'vsco', 'sost', B + 'SusVib', rf'BKCtbss_SusVib_{N}_v(?P<c>\d)_rr(?P<r>\d)\.wav')
    _f('contrabajos', 'trem', 'vsco', 'sost', B + 'Trem', rf'BKCtbss_Trem_{N}_v(?P<c>\d)_rr(?P<r>\d)\.wav')
    _f('contrabajos', 'spic', 'vsco', 'corta', B + 'Spic', rf'BKCtbss_Spic_{N}_v(?P<c>\d)_rr(?P<r>\d)\.wav')
    _f('contrabajos', 'pizz', 'vsco', 'puls', B + 'Pizz', rf'BKCtbss_Pizz_{N}_v(?P<c>\d)_rr(?P<r>\d)\.wav')
    for v, d in (('violas', 'Violas'), ('chelos', 'Celli'), ('contrabajos', 'Basses')):
        p = d.lower()
        _f(v, 'sus', 'sso', 'sost', SO + d, rf'{p}-sus-{N}\.\w+')
        _f(v, 'trem', 'sso', 'sost', SO + d, rf'{p}-trm-{N}\.\w+')
        _f(v, 'stac', 'sso', 'corta', SO + d, rf'{p}-stc-rr(?P<r>\d)-{N}\.\w+')
        _f(v, 'pizz', 'sso', 'puls', SO + d, rf'{p}-piz-rr(?P<r>\d)-{N}\.\w+')
        _f(v, 'legno', 'sso', 'corta', SO + d, rf'{p}-col-{N}\.\w+')
        if v != 'contrabajos':
            _f(v, 'arm', 'sso', 'sost', SO + d, rf'{p}-hrm-{N}\.\w+')
    arco = 'dsmolken.double-bass/dsmolken.double-bass-master/arco'
    _f('contrabajos', 'sus', 'smolken', 'sost', arco, rf'arco_{N}_(?P<c>pp|p|mf|f)_(?P<r>down|up)\.wav')
    _f('contrabajo_solo', 'sus', 'smolken', 'sost', arco, rf'arco_{N}_(?P<c>pp|p|mf|f)_(?P<r>down|up)\.wav')
    _f('contrabajo_solo', 'pizz', 'vsco', 'puls', B + 'Pizz', rf'BKCtbss_Pizz_{N}_v(?P<c>\d)_rr(?P<r>\d)\.wav')
    # solistas
    L = S + 'Solo Violin/'
    _f('violin_solo', 'sus', 'vsco', 'sost', L + 'Arco Vib', rf'LLVln_ArcoVib_{N}_(?P<c>p|f)\.wav')
    _f('violin_solo', 'trem', 'vsco', 'sost', L + 'Trem', rf'LLVln_trem_{N}_v(?P<c>\d)_rr(?P<r>\d)\.wav')
    _f('violin_solo', 'spic', 'vsco', 'corta', L + 'spic', rf'LLVln_spic_{N}_v(?P<c>\d)_rr(?P<r>\d)\.wav')
    _f('violin_solo', 'pizz', 'vsco', 'puls', L + 'Pizz', rf'LLVln_Pizz_{N}_(?P<c>p|f)_RR(?P<r>\d)\.wav')
    _f('violin_solo2', 'sus', 'sso', 'sost', SO + 'Violin 2', rf'violin_arco_vib_{N}\.wav')
    _f('violin_solo2', 'nv', 'sso', 'sost', SO + 'Violin 2', rf'violin_arco_non_vib_{N}\.wav')
    _f('violin_solo2', 'spic', 'sso', 'corta', SO + 'Violin 2', rf'violin_spiccato_{N}\.wav')
    _f('violin_solo2', 'pizz', 'sso', 'puls', SO + 'Violin 2', rf'violin_pizz_vib_{N}\.wav')
    _f('viola_sola', 'sus', 'sso', 'sost', SO + 'Viola', rf'viola-sus-{N}\.\w+')
    _f('viola_sola', 'pizz', 'sso', 'puls', SO + 'Viola', rf'viola-piz-rr(?P<r>\d)-{N}\.\w+')
    _f('chelo_solo', 'sus', 'sso', 'sost', SO + 'Cello', rf'cello-{N}\.\w+')
    _f('chelo_solo', 'pizz', 'sso', 'puls', SO + 'Cello', rf'cello-piz-rr(?P<r>\d)-{N}\.\w+')


def _maderas():
    W = VS + 'Woodwinds/'
    _f('flauta', 'sus', 'vsco', 'sost', W + 'Flute/susvib', rf'LDFlute_susvib_{N}_v1_(?P<r>\d)\.wav')
    _f('flauta', 'exp', 'vsco', 'sost', W + 'Flute/expvib', rf'LDFlute_expvib_{N}_v1_(?P<r>\d)\.wav')
    _f('flauta', 'nv', 'vsco', 'sost', W + 'Flute/susNV', rf'LDFlute_susNV_{N}_v(?P<c>[13])_1\.wav')
    _f('flauta', 'stac', 'vsco', 'corta', W + 'Flute/stac', rf'LDFlute_stac_{N}_v(?P<c>[123])_rr(?P<r>\d)\.wav')
    F2 = SO + 'Flute 2'
    _f('flauta2', 'sus', 'sso', 'sost', F2, rf'fl2_sus_vb_(?P<c>mf|ff)-{N}\.wav')
    _f('flauta2', 'nv', 'sso', 'sost', F2, rf'fl2_sus_nv_(?P<c>mf|ff)-{N}\.wav')
    _f('flauta2', 'stac', 'sso', 'corta', F2, rf'fl2_stc_(?P<c>mf|ff)_rr(?P<r>\d)-{N}\.wav')
    _f('flautas', 'sus', 'sso', 'sost', SO + 'Flutes', rf'flutes-sus-{N}\.wav')
    _f('flautas', 'stac', 'sso', 'corta', SO + 'Flutes', rf'flutes-stc-rr(?P<r>\d)-{N}\.wav')
    _f('flauta_alto', 'sus', 'sso', 'sost', SO + 'Alto Flute', rf'alto_flute-{N}\.wav')
    _f('flautin', 'sus', 'sso', 'sost', SO + 'Piccolo', rf'piccolo-{N}\.wav')
    _f('flautin', 'stac', 'vsco', 'corta', W + 'Piccolo/Stac', rf'piccolo_{N}_staccato1\.wav')
    _f('oboe', 'sus', 'vsco', 'sost', W + 'Oboe/Vib', rf'Oboe_Vib_{N}_v(?P<c>[13])_Main\.wav')
    _f('oboe', 'nv', 'vsco', 'sost', W + 'Oboe/Sus', rf'Oboe_Sus_{N}_v(?P<c>[13])_Main\.wav')
    _f('oboe', 'stac', 'vsco', 'corta', W + 'Oboe/Stacc', rf'Oboe_Stacc_{N}_v(?P<c>[123])_rr(?P<r>\d)_Main\.wav')
    _f('oboes', 'sus', 'sso', 'sost', SO + 'Oboes', rf'oboes-sus-{N}\.wav')
    _f('corno_ingles', 'sus', 'sso', 'sost', SO + 'Cor Anglais', rf'cor_anglais-{N}\.wav')
    _f('clarinete', 'sus', 'vsco', 'sost', W + 'Clarinet/susLong', rf'DCClar_susLong_{N}_v(?P<c>[123])_rr1_sum\.wav')
    _f('clarinete', 'stac', 'vsco', 'corta', W + 'Clarinet/stac', rf'DCClar_stac_{N}_v(?P<c>[123])_rr(?P<r>\d)_sum\.wav')
    _f('clarinetes', 'sus', 'sso', 'sost', SO + 'Clarinets', rf'clarinets-sus-{N}\.wav')
    _f('clarinete_bajo', 'sus', 'sso', 'sost', SO + 'Bass Clarinet', rf'bass_clarinet-{N}\.wav')
    _f('fagot', 'sus', 'vsco', 'sost', W + 'Bassoon/vib', rf'PSBassoon_{N}_v(?P<c>[12])_(?P<r>\d)\.wav')
    _f('fagot', 'nv', 'vsco', 'sost', W + 'Bassoon/sus', rf'PSBassoon_{N}_v(?P<c>[12])_(?P<r>\d)\.wav')
    _f('fagot', 'stac', 'vsco', 'corta', W + 'Bassoon/stac', rf'PSBassoon_{N}_v(?P<c>[12])_rr(?P<r>\d)\.wav')
    _f('fagotes', 'sus', 'sso', 'sost', SO + 'Bassoons', rf'bassoons-sus-{N}\.wav')
    _f('contrafagot', 'sus', 'sso', 'sost', SO + 'Contrabassoon', rf'contrabassoon-{N}\.wav')
    T = VC + 'Aerophones/Edge-blown Aerophones/'
    _f('flauta_pico', 'sus', 'vcsl', 'sost', T + 'Baroque Alto Recorder/SusVib', rf'AltRecorder_SusVib_{N}_rr(?P<r>\d)_Main\.wav')
    _f('flauta_pico', 'stac', 'vcsl', 'corta', T + 'Baroque Alto Recorder/Staccato', rf'AltRecorder_Stac_{N}_rr(?P<r>\d)_Main\.wav')


def _metales():
    M = VS + 'Brass/'
    _f('trompa', 'sus', 'vsco', 'sost', M + 'F Horn/sus', rf'MOHorn_sus_{N}_v(?P<c>[123])_1\.wav')
    _f('trompa', 'stac', 'vsco', 'corta', M + 'F Horn/stac', rf'MOHorn_stac_{N}_v(?P<c>[123])_rr(?P<r>\d)\.wav')
    _f('trompa', 'sord', 'vsco', 'sost', M + 'F Horn/mute', rf'MOHorn_mute_{N}_v(?P<c>[12])_1\.wav')
    _f('trompas', 'sus', 'sso', 'sost', SO + 'Horns', rf'horns-sus-(?P<c>mp|ff)-{N}-PB-loop\.wav')
    _f('trompas', 'stac', 'sso', 'corta', SO + 'Horns', rf'horns-stc-rr(?P<r>\d)-{N}\.wav')
    _f('trompas', 'sus', 'vsco', 'sost', M + 'F Horn/sus', rf'MOHorn_sus_{N}_v(?P<c>[123])_1\.wav')
    _f('trompeta', 'sus', 'vsco', 'sost', M + 'Trumpet/susvib', rf'Sum_SHTrumpet_susvib_{N}_v(?P<c>[12])_rr1\.wav')
    _f('trompeta', 'nv', 'vsco', 'sost', M + 'Trumpet/sus', rf'Sum_SHTrumpet_sus_{N}_v(?P<c>[13])_rr1\.wav')
    _f('trompeta', 'stac', 'vsco', 'corta', M + 'Trumpet/stac', rf'Sum_SHTrumpet_stac_{N}_v(?P<c>[123])_rr(?P<r>\d)\.wav')
    _f('trompeta', 'sord', 'vsco', 'sost', M + 'Trumpet/straightM-sus', rf'Sum_SHTrumpet_straightM-sus_{N}_v(?P<c>[13])_rr1\.wav')
    _f('trompeta', 'harmon', 'vsco', 'sost', M + 'Trumpet/harmonM-sus', rf'Sum_SHTrumpet_harmonM-sus_{N}_v(?P<c>[13])_rr1\.wav')
    _f('trompetas', 'sus', 'sso', 'sost', SO + 'Trumpets', rf'trumpets-sus-{N}\.wav')
    _f('trompetas', 'stac', 'sso', 'corta', SO + 'Trumpets', rf'trumpets-stc-rr(?P<r>\d)-{N}\.wav')
    _f('trompetas', 'sus', 'vsco', 'sost', M + 'Trumpet/sus', rf'Sum_SHTrumpet_sus_{N}_v(?P<c>[13])_rr1\.wav')
    _f('trombon', 'sus', 'vsco', 'sost', M + 'Tenor Trombone/sus', rf'tenortbn_sus_{N}_v(?P<c>[123])_1\.wav')
    _f('trombon', 'vib', 'vsco', 'sost', M + 'Tenor Trombone/vib', rf'tenortbn_vib_{N}_v1_(?P<r>\d)\.wav')
    _f('trombon', 'stac', 'vsco', 'corta', M + 'Tenor Trombone/stac', rf'tenortbn_stac_{N}_v(?P<c>[1234])_rr(?P<r>\d)\.wav')
    _f('trombones', 'sus', 'sso', 'sost', SO + 'Trombones', rf'trombones-sus-{N}\.wav')
    _f('trombones', 'stac', 'sso', 'corta', SO + 'Trombones', rf'trombones-stc-rr(?P<r>\d)-{N}\.wav')
    _f('trombones', 'sus', 'vsco', 'sost', M + 'Tenor Trombone/sus', rf'tenortbn_sus_{N}_v(?P<c>[123])_1\.wav')
    _f('trombon_bajo', 'sus', 'sso', 'sost', SO + 'Bass Trombone', rf'bass_trombone-{N}\.wav')
    _f('tuba', 'sus', 'vsco', 'sost', M + 'Tuba/sus', rf'Tuba3_sus_{N}_v(?P<c>[123])_rr1_Mid\.wav')
    _f('tuba', 'stac', 'vsco', 'corta', M + 'Tuba/stac', rf'Tuba3_stac_{N}_v(?P<c>[12])_rr(?P<r>\d)_Sum\.wav')
    X = 'karoryfer.weresax/karoryfer.weresax-master/Samples/alto'
    _f('saxo', 'sus', 'weresax', 'sost', X, rf'{N}_(?P<c>p|f)_rr(?P<r>\d)_cnd\.wav')
    R = VC + 'Aerophones/Reed Aerophones/Tenor Saxophone/'
    _f('saxo_tenor', 'sus', 'vcsl', 'sost', R + 'Vibrato', rf'BrettTenor_Vib_Main_{N}_v.*\.wav')
    _f('saxo_tenor', 'nv', 'vcsl', 'sost', R + 'Non-Vibrato', rf'BrettTenor_NV_Main_{N}_vl(?P<c>\d)_rr\d\.wav')
    _f('saxo_tenor', 'stac', 'vcsl', 'corta', R + 'Staccato', rf'BrettTenor_Staccato_Main_{N}_vl(?P<c>\d)_rr\d\.wav')
    _f('armonica', 'sus', 'vcsl', 'sost', VC + 'Aerophones/Free Aerophones/Harmonica-Hohner-Super64/Sustains/Vib', rf'Hohner-Super64_Vib_{N}\.wav')


def _teclas():
    _f('piano', 'normal', 'salamander', 'puls', 'salamander/SalamanderGrandPiano-master/Samples', rf'{N}v(?P<c>\d+)\.flac', fiel=True)
    _f('piano_vertical', 'normal', 'vcsl', 'puls', VC + 'Chordophones/Zithers/Upright Piano, Yamaha/Sustains', rf'Upright1_Sus_{N}_vl(?P<c>\d)_rr(?P<r>\d)\.wav')
    _f('rhodes', 'normal', 'jrhodes', 'puls', 'jlearman.jRhodes3d/jlearman.jRhodes3d-master/jRhodes3d-st', rf'A_\d+__{N}_(?P<c>\d)-ST\.flac')
    _f('arpa', 'normal', 'vcsl', 'puls', VC + 'Chordophones/Composite Chordophones/Concert Harp', rf'KSHarp_{N}_mf1\.wav')
    _f('arpa', 'normal', 'vcsl', 'puls', VC + 'Chordophones/Composite Chordophones/Concert Harp', rf'KSHarp_{N}_(?P<x>p1|mp1|mf3)\.wav')
    _f('arpa_folk', 'normal', 'vcsl', 'puls', VC + 'Chordophones/Composite Chordophones/Folk Harp', rf'EWHarp_Normal_{N}_v(?P<c>\d)_rr(?P<r>\d)\.wav')
    _f('clave', 'normal', 'vcsl', 'puls', VC + 'Chordophones/Zithers/Harpsichord, French/Sustains', rf'Harpsi2_Normal_{N}_rr\d_Main\.wav')
    _f('organo', 'suave', 'vcsl', 'sost', VC + 'Aerophones/Edge-blown Aerophones/Renaissance Organ/8\'', rf'RenOrgan_8foot_Room_{N}_rr(?P<r>\d)\.wav')
    _f('organo', 'pleno', 'vcsl', 'sost', VC + 'Aerophones/Edge-blown Aerophones/Renaissance Organ/Full', rf'RenOrgan_Full_Room_{N}_rr(?P<r>\d)\.wav')
    _f('guitarra', 'normal', 'tonejs', 'puls', 'tonejs/tonejs-instruments-master/samples/guitar-nylon', rf'{N}\.wav')
    _f('bajo_electrico', 'normal', 'tonejs', 'puls', 'tonejs/tonejs-instruments-master/samples/bass-electric', rf'{N}\.wav')
    _f('contrabajo_jazz', 'pizz', 'smolken', 'puls', 'dsmolken.double-bass/dsmolken.double-bass-master/pizz', rf'pizz_{N}_(?P<c>p|m|f)(?P<r>[abcd])\.wav')
    P = VC + 'Idiophones/Struck Idiophones/'
    _f('celesta', 'normal', 'sso', 'puls', SO + 'Celeste', rf'celeste-{N}-(?P<c>soft|hard)\.flac', maza=True)
    _f('glockenspiel', 'normal', 'vcsl', 'puls', P + 'Glockenspiel', rf'glock_(?P<c>soft|medium|loud)_{N}_(?P<r>\d+)\.wav', maza=True)
    _f('crotalos', 'normal', 'sso', 'puls', SO + 'Crotales', rf'crotale-{N}-(?P<c>pp|ff)\.flac', maza=True)
    _f('xilofono', 'normal', 'vcsl', 'puls', P + 'Xylophone/Medium Mallets', rf'Xylo_Medium_{N}_(?P<c>pp|ff)_01_far\.wav', maza=True)
    _f('xilofono', 'duro', 'vcsl', 'puls', P + 'Xylophone/Hard Mallets', rf'Xylo_Hard_{N}_(?P<c>pp|ff)_01_far\.wav', maza=True)
    _f('marimba', 'normal', 'sso', 'puls', SO + 'Marimba', rf'marimba-yarn-(?P<c>pp|mf|ff)-{N}\.flac', maza=True)
    _f('marimba', 'redoble', 'sso', 'sost', SO + 'Marimba', rf'marimba-roll-ff-{N}\.flac', maza=True)
    _f('vibrafono', 'normal', 'vcsl', 'puls', P + 'Vibraphone/Soft Mallets', rf'Vibes_soft_{N}_v(?P<c>\d)_rr(?P<r>\d)_Main\.wav', maza=True)
    _f('vibrafono', 'duro', 'vcsl', 'puls', P + 'Vibraphone/Hard Mallets', rf'Vibes_hard_{N}_v(?P<c>\d)_rr(?P<r>\d)_Main\.wav', maza=True)
    _f('vibrafono', 'arco', 'vcsl', 'sost', P + 'Vibraphone/Bowed', rf'Vibes_bowed_{N}_rr(?P<r>\d)_Main\.wav', maza=True)
    _f('campanas', 'normal', 'vcsl', 'puls', P + 'Tubular Bells 2', rf'TB_hit_{N}_v(?P<c>[24])_(?P<r>\d)\.wav', maza=True, fiel=True)
    _f('campanillas', 'normal', 'vcsl', 'puls', P + 'Hand Chimes', rf'sus_{N}_r+(?P<r>\d+)_main\.wav', maza=True)
    _f('copas', 'normal', 'vcsl', 'sost', VC + 'Idiophones/Friction Idiophones/Wine Glasses/Sustains/Slow', rf'glass\d_{N}_Slow_(?P<r>\d)_Main\.wav', maza=True)
    _f('kalimba', 'normal', 'vcsl', 'puls', VC + 'Idiophones/Plucked Idiophones/Kalimba, Tanzania', rf'MBira3_pluck_Main_{N}_k\d+_50_100_rr(?P<r>\d)\.wav', maza=True)
    _f('coro_mujeres', 'sus', 'sso', 'sost', SO + 'Chorus', rf'chorus-female-{N}\.wav')
    _f('coro_hombres', 'sus', 'sso', 'sost', SO + 'Chorus', rf'chorus-male-{N}\.wav')
    # timbales: 34 afinaciones reales sin nombre de nota
    _f('timbales', 'normal', 'vcsl', 'puls', VC + 'Membranophones/Struck Membranophones/Timpani 2/Hit', r'(?P<s>Timpani\w+)_hit_v(?P<c>[235])_rr(?P<r>\d)_main\.wav', parche=True)
    # (los redobles se construyen golpe a golpe en motor.py: afinados, de cualquier duración y con crescendo real)


def _percusion():
    """Percusión sin altura: art separa los golpes; las capas salen del número o de la palabra de matiz."""
    P, M = VC + 'Idiophones/Struck Idiophones/', VC + 'Membranophones/Struck Membranophones/'
    g = lambda i, a, c, p, tipo='golpe', lib='vcsl', **k: _f(i, a, lib, tipo, c, p, sin_altura=True, **k)
    DIN = r'(?P<c>pppp|ppp|pp|p|mp|mf|fff|ff|f)'
    g('bombo', 'normal', M + 'Bass Drum 1', r'BDrumNew_hit_v(?P<c>\d)_rr(?P<r>\d)_Sum\.wav')
    g('bombo', 'seco', M + 'Bass Drum 3 - Legacy', rf'bdrum_muted_{DIN}_?r*(?P<r>\d)\.wav')
    g('bombo', 'redoble', M + 'Bass Drum 2', r'bassdrum_roll_(?P<x>slow|fast)_(?P<c>pp|p|mp|mf|f)\.wav', 'sost')
    g('caja', 'normal', VS + 'Percussion', r'Snare2-HitSN_v(?P<c>\d)_rr(?P<r>\d)_Sum\.wav', lib='vsco')
    g('caja', 'sin_bordon', VS + 'Percussion', r'Snare2-HitNS_v(?P<c>\d)_rr(?P<r>\d)_Sum\.wav', lib='vsco')
    g('caja', 'redoble', VS + 'Percussion', r'Snare2-rollSN_v(?P<c>\d)_rr1_Sum\.wav', 'sost', lib='vsco')
    g('caja', 'marcial', M + 'Legacy Snares/drum3_marching', rf'snare3_{DIN}_?r*(?P<r>\d)\.wav')
    g('platos', 'normal', P + 'Clash Cymbals 1', r'cymbal_crash1_(?P<c>pp|mp|mf|ff)(?P<r>\d)\.wav')
    g('platos', 'corto', P + 'Clash Cymbals 1', r'cymbal_crash1_short(?P<r>\d)\.wav')
    g('plato_susp', 'maza', VS + 'Percussion', r'susCymb1-hit_(?P<c>pp|mp|f|fff)_rr(?P<r>\d)\.wav', lib='vsco')
    g('plato_susp', 'baqueta', VS + 'Percussion', r'susCymb1-hitstick_(?P<c>pp|mp|f|fff)_rr(?P<r>\d)\.wav', lib='vsco')
    g('plato_susp', 'cresc', P + 'Suspended Cymbal 1', r'susCymb1_cresc_(?P<d>[\d.]+)s\.wav', 'efecto')
    g('plato_susp', 'cresc', P + 'Suspended Cymbal 2', r'susCymb2_cresc_(?P<d>[\d.]+)s2?\.wav', 'efecto')
    g('plato_susp', 'arco', P + 'Suspended Cymbal 1', r'susCymb1_bow_(?P<r>\d+)\.wav', 'efecto')
    g('gong', 'normal', P + 'Gong 1', r'gong_(?P<c>p|mf|f|fff)\.wav')
    g('triangulo', 'normal', P + 'Triangles', r'Triangle1_Hit_v(?P<c>\d)_rr(?P<r>\d)_Mid\.wav')
    g('triangulo', 'apagado', P + 'Triangles', r'Triangle1_HitM_v(?P<c>\d)_rr(?P<r>\d)_Mid\.wav')
    g('triangulo', 'redoble', P + 'Triangles', r'Triangle1_Roll_rr\d_Mid\.wav', 'sost')
    g('pandereta', 'normal', P + 'Tambourine 1', r'Tamb1_Hit_v(?P<c>\d)_rr(?P<r>\d)_Mid\.wav')
    g('pandereta', 'agitar', VD + 'perc/mid/tambourine', r'Tamb1_Shake_rr(?P<r>\d+)_Mid\.wav', lib='virt')
    g('pandereta', 'redoble', P + 'Tambourine 1', r'Tamb1_Roll_v(?P<c>\d)_rr\d_Mid\.wav', 'sost')
    g('castanuelas', 'normal', SO + 'Percussion', r'castanets-rr(?P<r>\d)\.wav', lib='sso')
    g('palmas', 'normal', P + 'Claps', r'Clap_rr(?P<r>\d)\.wav')
    g('palmas', 'sorda', P + 'Claps', r'SoloClap_vl(?P<c>[12])\.wav')
    g('palmas', 'clara', P + 'Claps', r'SoloClap_vl(?P<r>[34])\.wav')
    g('cajon', 'grave', P + 'Cajon', r'Cajon_hit1_(?P<c>mp|f|fff)_rr(?P<r>\d)\.wav')
    g('cajon', 'medio', P + 'Cajon', r'Cajon_hit2_(?P<c>pp|mp|f)_rr(?P<r>\d)\.wav')
    g('cajon', 'agudo', P + 'Cajon', r'Cajon_hit3_(?P<c>p|mp|f)_rr(?P<r>\d)\.wav')
    for i, d in (('conga', 'conga'), ('tumba', 'tumba')):
        g('congas', i, VD + 'perc/mid/' + d, rf'{i.capitalize()}_\d+_HitN_(?P<c>\d+)_\d+_rr(?P<r>\d)_Mid\.wav', lib='virt')
    g('congas', 'quinto', M + 'Conga', r'Quinto_HitN_v(?P<c>\d)_rr(?P<r>\d)_Sum\.wav')
    g('congas', 'apagada', M + 'Conga', r'Conga_HitFM_v(?P<c>\d)_rr(?P<r>\d)_Sum\.wav')
    g('bongos', 'agudo', VD + 'perc/mid/bongoh', r'BongoH_Hit1_v(?P<c>\d)_rr(?P<r>\d)_Mid\.wav', lib='virt')
    g('bongos', 'grave', VD + 'perc/mid/bongol', r'BongoL_Hit1_v(?P<c>\d)_rr(?P<r>\d)_Mid\.wav', lib='virt')
    g('darbuka', 'dum', M + 'Darbuka', r'Darbuka_1_hit_vl(?P<c>\d)_rr(?P<r>\d)\.wav')
    g('darbuka', 'tek', M + 'Darbuka', r'Darbuka_5_hit_vl(?P<c>\d)_rr(?P<r>\d)\.wav')
    g('pandero', 'normal', M + 'Frame Drum', r'HDrumL_Hit_v(?P<c>\d)_rr(?P<r>\d)_Sum\.wav')
    g('shaker', 'abajo', VD + 'perc/mid/shaker', r'LShaker_Shake1D_rr(?P<r>\d)_Mid\.wav', lib='virt')
    g('shaker', 'arriba', VD + 'perc/mid/shaker', r'LShaker_Shake1U_rr(?P<r>\d)_Mid\.wav', lib='virt')
    g('cabasa', 'normal', VD + 'perc/mid/cabasa', r'Cabasa1_Rub_v(?P<c>\d)_rr(?P<r>\d)_Mid\.wav', lib='virt')
    g('guiro', 'normal', VD + 'perc/mid/guiro', r'Guiro_Fast_rr(?P<r>\d)_Mid\.wav', lib='virt')
    g('claves', 'normal', VD + 'perc/mid/claves', r'Claves1_Hit_v(?P<c>\d)_rr(?P<r>\d)_Mid\.wav', lib='virt')
    g('caja_china', 'normal', P + 'Woodblock', r'wood_click_(?P<c>pp|f)_rr(?P<r>\d)\.wav')
    g('cascabeles', 'normal', VD + 'perc/mid/sleighbells', r'Sleighbells_Hit_rr(?P<r>\d)_Mid\.wav', lib='virt')
    g('cortina', 'sube', P + 'Mark Trees/Legacy', r'windchimes_(?P<r>asc1|slowAsc1)\.wav', 'efecto')
    g('cortina', 'baja', P + 'Mark Trees/Legacy', r'windchimes_(?P<r>desc1|slowDesc1)\.wav', 'efecto')
    g('bell_tree', 'normal', VD + 'perc/mid/belltree', r'BellTree_Stroke_rr(?P<r>\d+)_Mid\.wav', 'efecto', lib='virt')
    g('yunque', 'normal', P + 'Anvil', r'Anvil_Hit1_v(?P<c>\d)_rr(?P<r>\d)_Mid\.wav')
    g('freno', 'normal', P + 'Brake Drum', r'BrakeDrum1_Hammer_v(?P<c>\d)_rr(?P<r>\d)_Mid\.wav')
    g('silbato_tren', 'normal', VC + 'Aerophones/Edge-blown Aerophones/Train Whistle, Toy', r'Main_TrainLow_(?P<r>Double|Fall|Med|Sus)-001\.wav', 'efecto')
    g('mar', 'normal', VC + 'Membranophones/Other Membranophones/Ocean Drum', r'OceanDrum_Sus_(?P<r>\d)_Mid\.wav', 'sost')
    g('latigo', 'normal', P + 'Slapstick', r'slapstick_rr(?P<r>\d)\.wav')
    # batería de jazz: mezcla de tres micrófonos de la misma toma (cercano o medio, aéreo y sala)
    def b(art, pieza, resto, mics=(('mid', 1.), ('oh', .55), ('room', .25))):
        base, g0 = mics[0]
        g('bateria', art, VD + f'{base}/{pieza}', rf'{base}_{resto}\.flac', lib='virt', mics=[(f'{base}/', f'{base}_', x + '/', x + '_', gn / g0) for x, gn in mics[1:]])
    b('bombo', 'kick', r'kick_snon_vl(?P<c>\d)_rr(?P<r>\d)', (('kickmic', 1.), ('mid', .8), ('room', .25)))
    b('caja', 'snare', r'snare_center_vl(?P<c>\d+)')
    b('aro', 'snare', r'snare_crossstick_vl(?P<c>\d+)')
    b('caja_aro', 'snare', r'snare_rimshot_vl(?P<c>\d+)')
    b('charles', 'hh', r'hh_closed_vl(?P<c>\d)_rr(?P<r>\d)')
    b('charles_medio', 'hh', r'hh_34_vl(?P<c>\d)_rr(?P<r>\d)')
    b('charles_abierto', 'hh', r'hh_open_vl(?P<c>\d)_rr(?P<r>\d)')
    b('charles_pie', 'hh', r'hh_pedal_vl(?P<c>\d)_rr(?P<r>\d)')
    b('ride', 'ride', r'ride_ride_vl(?P<c>\d)_rr(?P<r>\d)')
    b('campana_ride', 'ride', r'ride_bell_vl(?P<c>\d)_rr(?P<r>\d)')
    b('crash', 'crash', r'crash_crash_vl(?P<c>\d)_rr(?P<r>\d)')
    b('tom_agudo', 'htom', r'htom_center_vl(?P<c>\d+)')
    b('tom_grave', 'ltom', r'ltom_center_vl(?P<c>\d+)')


def _iberia():
    for inst in ('piano', 'guitarra', 'contrabajo_jazz', 'bajo_electrico'):
        art = 'pizz' if inst == 'contrabajo_jazz' else 'normal'
        _f(inst, art, 'iberia', 'puls', 'iberia', rf'{inst}_{N}_(?P<c>\d)\.flac', fiel=True)
    for art in ('kick', 'snare', 'ghost', 'xstick', 'hat', 'hatopen', 'hatpedal', 'ride', 'ridebell', 'crash', 'shaker'):
        _f('bateria', art, 'iberia', 'golpe', 'iberia', rf'{art}_(?P<r>\d+)\.flac', sin_altura=True)


_cuerdas(); _maderas(); _metales(); _teclas(); _percusion(); _iberia()


# ------------------------------------------------------------------ medidas
def leer(ruta, mics=()):
    """Lee la grabación en float32 estéreo; suma los otros micrófonos de la misma toma si los hay."""
    x, sr = sf.read(os.path.join(MUESTRAS, ruta), dtype='float32', always_2d=True)
    if x.shape[1] == 1:
        x = np.repeat(x, 2, axis=1)
    x = x[:, :2]
    for a, b, a2, b2, g in mics:
        d, f = os.path.split(ruta)
        otra = os.path.join(d.replace('Samples/' + a, 'Samples/' + a2), f.replace(b, b2, 1))
        try:
            y, _ = sf.read(os.path.join(MUESTRAS, otra), dtype='float32', always_2d=True)
        except Exception:
            continue
        n = min(len(x), len(y)); x = x.copy(); x[:n] += g * (y[:n, :2] if y.shape[1] > 1 else np.repeat(y[:n], 2, axis=1))
    return np.ascontiguousarray(x), sr


_K = {}
def filtro_k(sr):
    """Ponderación K (ITU-R BS.1770-4) como secciones de segundo orden para cualquier frecuencia de muestreo."""
    if sr not in _K:
        f0, G, Q = 1681.974450955533, 3.999843853973347, .7071752369554196
        K = np.tan(np.pi * f0 / sr); Vh = 10 ** (G / 20); Vb = Vh ** .4996667741545416; a0 = 1 + K / Q + K * K
        s1 = [(Vh + Vb * K / Q + K * K) / a0, 2 * (K * K - Vh) / a0, (Vh - Vb * K / Q + K * K) / a0, 1, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0]
        f0, Q = 38.13547087602444, .5003270373238773
        K = np.tan(np.pi * f0 / sr); a0 = 1 + K / Q + K * K
        _K[sr] = np.array([s1, [1, -2, 1, 1, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0]])
    return _K[sr]


# Modo principal (el que oímos como nota) de cada afinación de los timbales de VCSL, comprobado en su espectro. Las que no
# están tienen dos modos igual de fuertes o cambian de nota entre capas, y no se usan.
TIMBALES = {'1B': 45.9, '1D': 49.3, '2A': 43.2, '2B': 52.1, '3A': 46.1, '3B': 48.0, '3C': 56.85, '4A': 53.3, '5A': 55.1, '5B': 57.1, '6E': 49.05, '7D': 41.85, '7E': 41.25,
            '8B': 55.35, '8D': 57.28, '8E': 54.3}
# Estiramiento excesivo del agudo del Salamander (cents medidos menos los que conserva un piano real): se corrige para que empaste con la orquesta.
PIANO_AGUDO = {90: 6, 93: 6, 96: 16, 99: 11, 102: 15, 105: 28}


def _suave(e, n):
    n = max(1, int(n)); v = np.hanning(n + 2)[1:-1]; v /= v.sum()
    return np.convolve(np.pad(e, (n // 2, n - 1 - n // 2), mode='edge'), v, mode='valid')


def altura(m, sr, nominal=None, maza=False, parche=0.):
    """Altura en MIDI (con decimales) para cada octava posible; devuelve {desfase de octava: (midi, fuerza)}."""
    n = 32768 if sr > 30000 else 16384
    if len(m) < n:
        m = np.pad(m, (0, n - len(m)))
    v = np.hanning(n).astype(np.float32); paso = max(1, min(n // 4, (len(m) - n) // 12 or 1))
    P = 0.
    for i in range(0, max(1, len(m) - n + 1), paso):
        P = P + np.abs(rfft(m[i:i + n] * v)) ** 2
    df = sr / n
    f = np.arange(len(P)) * df
    if parche:  # timbal: el pico más fuerte a menos de un semitono de su modo principal conocido
        f0 = 440 * 2 ** ((parche - 69) / 12); z = (f > f0 * .945) & (f < f0 * 1.058); k = np.flatnonzero(z)[np.argmax(P[z])]
        w = P[k - 2:k + 3]; fr = float((f[k - 2:k + 3] * w).sum() / w.sum())
        return {0: (69 + 12 * np.log2(fr / 440), float(np.sqrt(P[z].max() / P[(f > 55) & (f < 420)].max())))}
    r = irfft(P); rv = irfft(np.abs(rfft(v)) ** 2); r = r[:n // 2] / np.maximum(rv[:n // 2], rv[0] * 1e-3); r /= max(r[0], 1e-20)
    if not np.isfinite(r).all() or P.max() <= 0: return {}
    out = {}
    for k in range(-3, 4):
        f0 = 440 * 2 ** ((nominal + 12 * k - 69) / 12)
        if not 24 < f0 < 5200:
            continue
        # primera aproximación: pico de autocorrelación a menos de 2,2 semitonos (algunas tomas están un semitono arriba)
        T = sr / f0; a, b = int(T * .881), int(np.ceil(T * 1.136)) + 1; c = 0.; fuerza = 0.
        if b + 1 < len(r) and a >= 2 and not maza:
            z = r[a:b] * (1 - .1 * np.abs(np.log2(np.arange(a, b) / T)) * 6); j = a + int(np.argmax(z)); fuerza = float(r[j])
            den = r[j - 1] - 2 * r[j] + r[j + 1]; j2 = j + (float(np.clip(.5 * (r[j - 1] - r[j + 1]) / den, -1, 1)) if den < 0 else 0.)
            c = float(np.clip(1200 * np.log2(T / j2), -220, 220))
        elif b < len(r) and a >= 2:
            fuerza = float(r[int(T * .955):int(T * 1.047) + 2].max())
        # refinado: centroide de energía alrededor de cada armónico, en cents, ponderado por la energía
        for ancho in (70, 50, 40):
            cs, ws = [], []
            for h in range(1, 2 if maza else 13):
                fh = f0 * h * 2 ** (c / 1200)
                if fh > min(6500, sr * .45) and h > 1:
                    break
                lo, hi = fh * 2 ** (-ancho / 1200), fh * 2 ** (ancho / 1200)
                i, j = int(np.floor(lo / df)), int(np.ceil(hi / df)) + 1
                if j - i < 5 and h < 12 and not maza:
                    continue
                if j - i < 5:
                    m2 = (i + j) // 2; i, j = m2 - 3, m2 + 4
                w = P[i:j]
                if not len(w) or w.max() <= 0:
                    continue
                pk = int(np.argmax(w)); w = np.where(w > w[pk] * .02, w, 0)
                cs.append(1200 * np.log2((f[i:j] * w).sum() / w.sum() / (f0 * h))); ws.append(float(w.sum()))
            if not cs:
                break
            cs, ws = np.array(cs), np.array(ws); ws = np.where(ws > ws.max() * 1e-3, ws, 0) ** .35
            c = float((cs * ws).sum() / ws.sum())
        out[k] = (nominal + 12 * k + c / 100, fuerza)
    return out


def analizar(t):
    """Mide una grabación. t = (ruta, tipo, nominal, opciones)."""
    try:
        return _analizar(t)
    except Exception as e:
        return t[0], {'error': f'{type(e).__name__}: {e}'[:90]}


def _analizar(t):
    ruta, tipo, nominal, op = t
    try:
        x, sr = leer(ruta, op.get('mics') or ())
    except Exception as e:
        return ruta, {'error': str(e)[:80]}
    m = x.mean(axis=1)
    if np.sqrt((m ** 2).mean()) < .25 * np.sqrt((x ** 2).mean()):
        m = x[:, 0]
    if len(m) < sr * .04 or np.abs(m).max() < 1e-4:
        return ruta, {'error': 'vacía'}
    h = max(1, int(sr * .005)); nb = len(m) // h
    e = np.sqrt((x[:nb * h] ** 2).mean(axis=1).reshape(nb, h).mean(axis=1) + 1e-14)
    pico = e.max(); piso = float(min(np.percentile(e, 3), max(e[-max(3, nb // 50):].mean(), 1e-7)))
    mudo = piso < pico * 10 ** (-26 / 20)  # si no hay silencio en el fichero (tomas recortadas), no hay piso que medir
    if not mudo: piso = 1e-7
    k = int(np.argmax(e > max(pico * (.02 if tipo == 'sost' else .035), piso * 3)))
    # inicio fino: primer punto por encima del 2 % del pico, con 2 ms de margen
    a = max(0, (k - 2) * h); z = np.abs(m[a:a + 4 * h + sr // 50]); um = max(np.abs(m).max() * .012, piso * 3)
    ini = max(0, a + int(np.argmax(z > um)) - int(sr * .002)) / sr
    vivo = np.flatnonzero(e > max(pico * 10 ** (-58 / 20), piso * 1.6)); fin = min(len(m), (vivo[-1] + 4) * h) / sr if len(vivo) else len(m) / sr
    d = {'sr': sr, 'dur': round(len(m) / sr, 4), 'ini': round(ini, 5), 'fin': round(fin, 4), 'pico': round(float(20 * np.log10(np.abs(x).max() + 1e-9)), 2)}
    y = signal.sosfilt(filtro_k(sr), x, axis=0); ek = (y[:nb * h] ** 2).sum(axis=1).reshape(nb, h).mean(axis=1)
    if tipo == 'sost':
        s = _suave(e, 60); i0 = int(ini * sr / h); med = float(np.median(s[i0:][s[i0:] > s.max() * .35]))
        z = np.flatnonzero(s > med * .72); est0 = max(z[0] * h / sr, ini + .06) if len(z) else ini + .1
        z = np.flatnonzero(s > med * .55); est1 = z[-1] * h / sr if len(z) else fin
        s20 = _suave(e, 5); ata = (int(np.argmax(s20 > med * .5)) * h / sr) - ini
        d['brusca'] = bool(s20[min(i0 + 3, len(s20) - 1)] > med * .45)  # empieza ya sonando: necesita un ataque añadido
        d.update(est0=round(est0, 4), est1=round(est1, 4), ataque=round(max(0., ata), 4))
        i, j = int(est0 * sr / h), max(int(est1 * sr / h), int(est0 * sr / h) + 4)
        niv = 10 * np.log10(np.median(ek[i:j]) + 1e-14) - .691
        seg = m[int(est0 * sr):int(min(est1, est0 + 3.5) * sr)]
    else:
        w = min(40, nb); niv = 10 * np.log10(np.convolve(ek, np.ones(w) / 40, 'valid').max() + 1e-14) - .691
        s20 = _suave(e, 3); ata = int(np.argmax(s20 > s20.max() * .5)) * h / sr - ini; d['ataque'] = round(max(0., ata), 4)
        i = int((ini + (.12 if op.get('parche') else .03 if tipo == 'corta' else .06)) * sr); seg = m[i:i + int(sr * 1.2)]
        if tipo == 'corta':  # la altura que se oye es la de la parte fuerte, no la de la cola
            fuerte = np.flatnonzero(e > pico * .2)[-1] * h; seg = m[i:max(i + int(.1 * sr), min(fuerte, i + int(.5 * sr)))]
    d['nivel'] = round(float(niv), 2); d['piso'] = round(float(20 * np.log10(piso / pico)), 1) if mudo else -99.
    if not op.get('sin_altura'):
        if nominal is None and not op.get('parche'):
            return ruta, {'error': 'sin nota'}
        al = altura(seg, sr, nominal, op.get('maza', False), op.get('parche', 0.))
        d['alt'] = {str(k): (round(v[0], 3), round(v[1], 3)) for k, v in al.items()}
    return ruta, d


def _ficheros():
    """Recorre el catálogo y empareja cada fichero con su nota, capa y toma."""
    for num, s in enumerate(CATALOGO):
        d = os.path.join(MUESTRAS, s['carpeta'])
        if not os.path.isdir(d):
            print('  falta la carpeta', s['carpeta'], file=sys.stderr); continue
        rx = re.compile(s['patron'])
        for f in sorted(os.listdir(d)):
            m = rx.fullmatch(f)
            if m:
                g = m.groupdict(); yield num, s, os.path.join(s['carpeta'], f), g


def _capa(c):
    if c is None: return 0
    if c.isdigit(): return int(c)
    return {'soft': 1, 'medium': 2, 'm': 5, 'hard': 3, 'loud': 3}.get(c, MATIZ.get(c, 0))


def construir(procesos=2):
    os.makedirs(CACHE, exist_ok=True)
    tareas, filas = {}, []
    for num, s, ruta, g in _ficheros():
        nom = nombre_a_midi(g['n']) if g.get('n') else None
        op = {k: s[k] for k in ('maza', 'parche', 'sin_altura', 'mics') if s.get(k)}
        if s['tipo'] == 'corta': op['v'] = 2
        if s.get('parche'):
            if (g.get('s') or '')[7:9] not in TIMBALES: continue
            op['parche'] = TIMBALES[g['s'][7:9]]
        clave = json.dumps([ruta, s['tipo'], nom, op])
        tareas[clave] = (ruta, s['tipo'], nom, op); filas.append((clave, num, s, ruta, g, nom))
    med_f = os.path.join(CACHE, 'medidas.json'); med = json.load(open(med_f)) if os.path.exists(med_f) else {}
    faltan = [k for k in tareas if k not in med]
    print(f'{len(filas)} grabaciones en el catálogo; {len(faltan)} por medir')
    if faltan:
        with ProcessPoolExecutor(procesos) as ex:
            for i, (k, (_, d)) in enumerate(zip(faltan, ex.map(analizar, [tareas[k] for k in faltan], chunksize=8))):
                med[k] = d
                if i % 500 == 499: print('  ', i + 1, flush=True)
        json.dump(med, open(med_f + '.tmp', 'w')); os.replace(med_f + '.tmp', med_f)
    # desfase de octava de cada fuente: el más votado
    votos = collections.defaultdict(collections.Counter)
    for k, num, s, *_ in filas:
        d = med[k]
        if d.get('alt') and not s.get('parche'):
            mx = max(v[1] for v in d['alt'].values()); ok = [int(o) for o, v in d['alt'].items() if v[1] > .88 * mx]
            votos[num][max(ok)] += 1
    grupos = collections.defaultdict(list); descartes = []
    for k, num, s, ruta, g, nom in filas:
        d = med[k]
        if 'alt' in d and not d['alt']: d = {'error': 'sin altura'}
        if 'error' in d:
            descartes.append((ruta, d['error'])); continue
        midi = None
        if not s.get('sin_altura'):
            o = 0 if s.get('parche') or s['art'] == 'legno' else votos[num].most_common(1)[0][0]
            if str(o) not in d['alt']:
                descartes.append((ruta, 'fuera de rango')); continue
            midi, fuerza = d['alt'][str(o)]
            if s.get('parche') and fuerza < .4: descartes.append((ruta, 'timbal sin nota clara')); continue
            if s.get('fiel'): midi = float(nom + 12 * o) + (PIANO_AGUDO.get(nom + 12 * o, 0) / 100 if s['inst'] == 'piano' else 0.)
            if s['inst'] == 'piano' and midi > 107: continue
        e = dict(inst=s['inst'], art=s['art'], lib=s['lib'], tipo=s['tipo'], ruta=ruta, midi=midi, nom=None if nom is None or s.get('parche') else nom + 12 * o,
                 c=_capa(g.get('c')), r=str(g.get('r') or g.get('x') or ''), **{x: d[x] for x in ('sr', 'dur', 'ini', 'fin', 'nivel', 'piso', 'ataque', 'pico')})
        for x in ('est0', 'est1', 'brusca'):
            if x in d: e[x] = d[x]
        if s.get('mics'): e['mics'] = s['mics']
        if g.get('d'): e['cresc'] = float(g['d'])
        if g.get('s'): e['r'] = g['s'] + e['r']
        grupos[(s['inst'], s['art'], s['lib'])].append(e)
    from vetos import VETOS
    arbol = {}
    for (inst, art, lib), es in sorted(grupos.items()):
        cs = sorted({e['c'] for e in es})
        buenas = []
        for e in es:
            if any(v in e['ruta'] for v in VETOS):
                descartes.append((e['ruta'], 'vetada')); continue
            if e['nom'] is not None and abs(e['midi'] - e['nom']) > (1.6 if s_sso(e) else 1.15):
                descartes.append((e['ruta'], f"afinación dudosa: {e['midi'] - e['nom']:+.2f}")); continue
            e['capa'] = cs.index(e['c']); e.pop('c'); buenas.append(e)
        arbol.setdefault(inst, {}).setdefault(art, {})[lib] = {'capas': len(cs), 'tipo': es[0]['tipo'], 'muestras': buenas}
    ind = {'firma': firma(), 'instrumentos': arbol, 'descartes': descartes}
    json.dump(ind, open(INDICE + '.tmp', 'w')); os.replace(INDICE + '.tmp', INDICE)
    print(f'Índice: {len(arbol)} instrumentos, {sum(len(l["muestras"]) for a in arbol.values() for b in a.values() for l in b.values())} grabaciones, {len(descartes)} descartadas')
    return ind


def s_sso(e):
    return e['lib'] == 'sso' and '-rr2-' in e['ruta']  # sus segundas tomas son la nota vecina: suenan un semitono arriba


def firma():
    d = os.path.dirname(os.path.abspath(__file__)); h = hashlib.sha1()
    for f in ('biblioteca.py', 'vetos.py'):
        h.update(open(os.path.join(d, f), 'rb').read())
    return h.hexdigest()[:12]


_ind, _cerrojo = None, threading.Lock()
def indice():
    """Índice en memoria; lo construye si falta o si ha cambiado el catálogo."""
    global _ind
    with _cerrojo:
        if _ind is None:
            if os.path.exists(INDICE):
                _ind = json.load(open(INDICE))
            if _ind is None or _ind['firma'] != firma():
                import fcntl
                os.makedirs(CACHE, exist_ok=True)
                with open(INDICE + '.cerrojo', 'w') as c:
                    fcntl.flock(c, fcntl.LOCK_EX)
                    _ind = json.load(open(INDICE)) if os.path.exists(INDICE) else None
                    if _ind is None or _ind['firma'] != firma(): _ind = construir()
        return _ind


def instrumentos():
    return indice()['instrumentos']


def _lista():
    for inst, arts in instrumentos().items():
        for art, libs in arts.items():
            for lib, L in libs.items():
                ms = [e['midi'] for e in L['muestras'] if e['midi'] is not None]
                reg = f'{midi_a_nombre(min(ms))}–{midi_a_nombre(max(ms))} ({len({round(m) for m in ms})} notas)' if ms else 'sin altura'
                print(f'{inst:16} {art:14} {lib:10} {L["tipo"]:6} capas {L["capas"]:2}  tomas {len(L["muestras"]):3}  {reg}')


def _revisar():
    ind = indice()
    for r, m in ind['descartes']: print('descartada:', r, '·', m)
    for inst, arts in ind['instrumentos'].items():
        for art, libs in arts.items():
            for lib, L in libs.items():
                q = L['muestras']
                if not q: print('SIN MUESTRAS', inst, art, lib); continue
                c = [100 * (e['midi'] - e['nom']) for e in q if e['nom'] is not None]
                tx = f'cents med {np.median(c):+5.0f} [{min(c):+.0f}, {max(c):+.0f}]' if c else ''
                print(f'{inst:15} {art:13} {lib:9} {tx:32} ini máx {max(e["ini"] for e in q):.2f}  ataque {np.median([e["ataque"] for e in q]):.3f}/{max(e["ataque"] for e in q):.3f}  piso {max(e["piso"] for e in q):.0f} dB  nivel [{min(e["nivel"] for e in q):.0f},{max(e["nivel"] for e in q):.0f}]  dur {np.median([e["fin"] - e["ini"] for e in q]):.1f}s')


if __name__ == '__main__':
    q = sys.argv[1] if len(sys.argv) > 1 else ''
    if q == 'lista': _lista()
    elif q == 'revisar': _revisar()
    else: construir(int(os.environ.get('ORQ_PROCESOS', '2')))
