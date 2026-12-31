"""Los planos de la portada. Coordenadas del plano de cada estación (y arriba, metros)."""
CLIPS = {
    'sants-vestibulo': dict(est='71801', hora=9.6, ojo=[(53, 1.62, -27.2), (46, 1.62, -30.8), (38, 1.62, -35)], mira=[(10, 1.75, -52), (4, 1.8, -53), (-3, 1.7, -55)], fov=58, paso=1, luces=True, suelo=-.3, nubes=dict(cob=.45, sem=3)),
    'sants-plaza': dict(est='71801', hora=19.4, ojo=[(6, 1.9, 58), (14, 2.4, 52)], mira=[(30, 7, 18), (31, 7.4, 16)], fov=46, suelo=-.3, luces=True, nubes=dict(cob=.55, sem=11)),
    'sorolla-vestibulo': dict(est='03216', hora=10.2, ojo=[(-21, 1.65, -181), (-14, 1.65, -178.6), (-7, 1.65, -177)], mira=[(6, 4.2, -170), (12, 4., -167), (18, 3.8, -165)], fov=56, ev=.9, paso=1, suelo=-.3, luces=True, nubes=dict(cob=.45, sem=5)),
    'sorolla-porche': dict(est='03216', hora=10.4, ojo=[(-66, 1.5, -201), (-61, 1.6, -198)], mira=[(-40, 4.6, -179), (-38, 4.4, -178)], fov=40, suelo=-.3, luces=True, nubes=dict(cob=.52, sem=9)),
    'delicias-nave': dict(est='04040', hora=11, ojo=[(-26, 9.7, 152), (-26, 9.9, 142)], mira=[(-26, 14, 60), (-24, 14.5, 50)], fov=54, suelo=-.3, nubes=dict(cob=.4)),
    'nord-fachada': dict(est='65000', hora=18.8, ojo=[(-24, 1.8, -316), (-14, 1.8, -311)], mira=[(4, 10, -265), (3, 10.5, -265)], fov=44, suelo=-.3, nubes=dict(cob=.5, sem=13)),
    'franca-vestibulo': dict(est='79400', hora=10.5, ojo=[(-27, 1.65, -180.5), (-19, 1.65, -179.4)], mira=[(12, 8.5, -176), (18, 8.6, -175.5)], fov=54, paso=1, suelo=-.3, luces=True, nubes=dict(cob=.45)),
    'atocha-moneo': dict(est='60000', hora=19.3, ojo=[(150, 24, -168), (138, 19, -170)], mira=[(64, 15, -150), (60, 15, -148)], fov=46, suelo=-.3, nubes=dict(cob=.52, sem=21)),
    'justa-fachada': dict(est='51003', hora=19.8, ojo=[(62, 1.9, -352), (50, 2.1, -345)], mira=[(8, 13, -268), (6, 13, -268)], fov=44, suelo=-.3, luces=True, nubes=dict(cob=.5, sem=17)),
    'chamartin-plaza': dict(est='17000', hora=8.4, ojo=[(12, 8.7, -318), (18, 8.7, -312)], mira=[(21, 11, -290), (21, 11.5, -288)], fov=54, suelo=-.3, nubes=dict(cob=.5, sem=25)),
    'abando-vidriera': dict(est='13200', hora=17, ojo=[(-2, 10.7, -160), (-7, 10.7, -164)], mira=[(-11, 15.4, -180), (-11, 15.6, -180)], fov=56, ev=1.1, paso=1, suelo=-.3, luces=True, nubes=dict(cob=.4)),
    'sorolla-banco': dict(est='03216', hora=9.7, ojo=[(12, 1.5, -186.5), (7.5, 1.55, -184.5)], mira=[(-2, 2.7, -170), (-5, 2.7, -168)], fov=46, suelo=-.3, luces=True, nubes=dict(cob=.45, sem=5), vida=dict(fuera=False, pon=[('maleta0', 5, 1.3, 20), ('aviso', 9, -2.2, 70)])),
    'nord-esquina': dict(est='65000', hora=10.6, ojo=[(16, 1.6, -275), (12.5, 1.6, -274.5)], mira=[(-1, 8.6, -265), (-4, 8.4, -265)], fov=56, suelo=-.3, nubes=dict(cob=.5, sem=13)),
    'nord-vestibulo': dict(est='65000', hora=10.6, ojo=[(14.9, 1.64, -256.7), (9.6, 1.64, -255.2)], mira=[(-1.4, 2.8, -249.4), (-7, 2.8, -247.6)], fov=42, paso=1, suelo=-.3, luces=True),
    'delicias-anden': dict(est='04040', hora=10.4, ojo=[(-20.4, 1.6, -30), (-20.2, 1.6, -22)], mira=[(-14, 5.6, 40), (-14, 5.8, 48)], fov=50, paso=1, suelo=-.3, tren=dict(serie='s103', x=-13.2, z=26, v=-5.2, a=.32)),
    'chamartin-av': dict(est='17000', hora=18.6, ojo=[(-17.6, 1.7, -206), (-17.9, 1.75, -200)], mira=[(-31, 2.6, -165), (-31, 2.8, -160)], fov=30, suelo=-.9, tren=dict(serie='s103', x=-25.4, z=-120, v=-7, a=.36), gente=dict(fuera=[(-29.5, -18.4)])),
}
# Bajo techo no hay neblina de lejanía: si se pone, el cielo se cuela en el fondo de la sala.
for _n in ('sants-vestibulo', 'sorolla-vestibulo', 'sorolla-banco', 'franca-vestibulo', 'nord-vestibulo', 'abando-vidriera', 'delicias-nave', 'delicias-anden'):
    CLIPS[_n].setdefault('vis', 4e5)
# Veinte segundos en Full HD y sin prisa: la cámara va a medio metro por segundo como mucho.
for _c in CLIPS.values():
    _c.setdefault('seg', 20); _c.setdefault('fps', 24); _c.setdefault('tam', (1920, 1080)); _c.setdefault('claves', 6); _c.setdefault('muestras', 12); _c.setdefault('cielo_tam', (1440, 810))
    if _c.get('paso'): _c['paso'], _c['cadencia'] = .4, .9
CLIPS['sants-vestibulo']['tramo'] = (.37, .87); CLIPS['sorolla-vestibulo']['tramo'] = (.05, .7)
