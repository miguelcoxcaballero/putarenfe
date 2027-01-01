"""Colores por familia y época.

`nueva` = desde el 1 de enero de 2027; medidos en los alzados y corregidos con
los que declara la hoja de estilo oficial. `antigua` = la época blanca y morada,
medida en fotografías (véase ESTUDIO.md).

Claves comunes: caja, techo, faldon, puerta, testero, enganche, acento, mascara,
texto (rótulos sobre la caja) y las de interior de la paleta del contrato.
"""

BLANCO_ROTO = '#F0EFEC'
MARINO = '#00224A'
MORADO = '#5B064B'
MORADO_VIEJO = '#8A1A5C'
NEGRO = '#0B0D11'

_INTERIOR = dict(asiento='#3B4A6B', asiento2='#24304A', mesa='#C9C6BF', pared='#E4E2DC',
                 suelo='#5E6066', pasamanos='#C9CCD0', equipo='#7D8083', fuelle='#1B1C1F')


def _c(**k):
    r = dict(_INTERIOR)
    r.update(k)
    r.setdefault('testero', r['caja'])
    r.setdefault('enganche', r['caja'])
    r.setdefault('mascara', r['caja'])
    r.setdefault('marco_puerta', r['caja'])
    return r


NUEVA = {
    # Propuesta exclusiva del simulador para la división de carga.
    'mercancias': _c(caja='#F2EFE6',techo='#46505A',faldon='#421338',puerta='#F2EFE6',
                     acento=MORADO,franja=MORADO,panel=MORADO,filete=MORADO,mascara='#3D4247',
                     texto=MORADO,texto2='#777473',texto_panel='#FFFFFF',marco_puerta='#57505B'),
    'ave': _c(caja='#00244B', techo='#002B55', faldon='#051B36', puerta='#2582A8', acento='#2C93BA',
              mascara='#6E9CB4', texto=BLANCO_ROTO, banda='#1A6079', banda_cabeza='#07566E',
              pala_alta='#4391AC', pala_baja='#2791BC', pala_borde='#0B7194', marco_puerta='#0A2036',
              asiento='#12395E', asiento2='#1F7C9F'),
    'avlo': _c(caja='#00203F', techo='#00203F', faldon='#00182F', puerta='#10D9AD', acento='#10D9AD',
               menta='#10D9AD', texto=BLANCO_ROTO, texto_menta='#00203F', marco_puerta='#00203F',
               asiento='#0A3154', asiento2='#10D9AD', testero='#6F7277'),
    'avant': _c(caja='#00214A', techo='#06294F', faldon='#04142B', puerta='#2A6B7B', acento='#3A7B8A',
                linea='#38798A', texto=BLANCO_ROTO, marco_puerta='#0A1A2C',
                asiento='#123A5C', asiento2='#38798A'),
    'intercity': _c(caja='#56054A', techo='#67625F', faldon='#1C1118', puerta='#99799A', acento='#FF6030',
                    linea='#FA6233', mascara='#E9E8E6', texto=BLANCO_ROTO, marco_puerta='#1D0A1A',
                    asiento='#4A1546', asiento2='#FF6030', testero='#3E0436'),
    'regional': _c(caja='#5B064C', techo='#8A8784', faldon='#4A043C', puerta='#AE92AD', acento='#FF6030',
                   linea='#FF6332', negro='#0E1016', texto=BLANCO_ROTO, marco_puerta='#7E0F2E',
                   asiento='#4A1546', asiento2='#FF6030', testero='#430338'),
    'cercanias': _c(caja='#FB3235', techo='#4B4A4B', faldon='#3A3938', puerta='#E6E2DC', acento='#FB3235',
                    blanco='#E9E5DF', mascara='#E9E5DF', texto='#FFFFFF', marco_puerta='#9E1F22',
                    asiento='#C42A2E', asiento2='#3A3938', techo_claro='#E3DFD8', enganche='#3A3938'),
}

# Blanco de la época anterior: cálido y algo perlado.
_B = '#EFEEEA'
_G = '#8C98A3'

ANTIGUA = {
    'ave': _c(caja=_B, techo='#A9B3BB', faldon='#DAD9D5', puerta=_B, acento=MORADO_VIEJO, franja=MORADO_VIEJO,
              filete='#7F868D', mascara='#8FA0AE', texto=MORADO_VIEJO, texto2='#7F8C99',
              marco_puerta='#5C6470', asiento='#2E4A78', asiento2='#1F3356'),
    'alvia': _c(caja=_B, techo='#8E9296', faldon='#4B4E53', puerta=_B, acento=MORADO_VIEJO, franja=MORADO_VIEJO,
                filete=MORADO_VIEJO, mascara='#7E8894', texto=MORADO_VIEJO, texto2='#7F8C99',
                marco_puerta='#5C6470', asiento='#2E4A78', asiento2='#7F8C99'),
    'avlo': _c(caja='#A51391', techo='#DDDFD9', techo_motriz='#33303A', faldon='#7B1469', puerta='#F5761E', acento='#6FE3DB',
               proa='#6E1660', turquesa='#6CE0D8', naranja='#F47B20', amarillo='#F7B52C', violeta='#B649A9',
               mascara='#20232B', texto='#FFFFFF', texto2='#6CE0D8', marco_puerta='#17181C',
               asiento='#4B1C5A', asiento2='#A51391', enganche='#6E1660'),
    'avant': _c(caja=_B, techo='#5D6269', faldon='#3E4145', puerta=_B, acento='#6E2150', franja='#6E2150',
                filete='#E2692F', mascara='#40454C', texto=MORADO_VIEJO, texto2='#7F8C99',
                marco_puerta='#5C6470'),
    'intercity': _c(caja=_B, techo='#8E9296', faldon='#4B4E53', puerta=_B, acento=MORADO_VIEJO,
                    franja=MORADO_VIEJO, filete=MORADO_VIEJO, mascara='#7E8894', texto=MORADO_VIEJO,
                    texto2='#7F8C99', marco_puerta='#5C6470'),
    'regional': _c(caja=_B, techo='#8B8F92', faldon='#54575B', puerta=_B, acento='#E2602A',
                   franja='#E2602A', filete='#7A2150', mascara='#3A3F45', texto='#7A2150',
                   texto2='#A9AAAA', marco_puerta='#6A6E73', asiento='#2F5C8A', asiento2='#E2602A'),
    'cercanias': _c(caja='#ECE9E0', techo='#5C5E62', faldon='#47484B', puerta='#ECE9E0', acento='#DE2A2B',
                    franja='#DE2A2B', filete='#6E2450', mascara='#DE2A2B', antifaz='#33363B', texto='#6E2450',
                    texto2='#DE2A2B', marco_puerta='#7D1319', marco_gris='#70757A', asiento='#B3202A', asiento2='#55585C'),
    'rodalies': _c(caja='#EEEDE8', techo='#6E7175', faldon='#4C4F53', puerta='#EE7219', acento='#EE7219',
                   franja='#EE7219', filete='#5B6065', mascara='#EE7219', antifaz='#33363B', texto='#4C4F53',
                   texto2='#6E2450', marco_puerta='#8A3E0C', marco_gris='#70757A', asiento='#5B6065', asiento2='#EE7219'),
    # La red vasca del juego: el dibujo de Cercanías en verdes.
    'lottu': _c(caja='#F3F1EC', techo='#4E5C5F', faldon='#455558', puerta='#F3F1EC', acento='#0F9677',
                franja='#0F9677', filete='#054C47', mascara='#0F9677', antifaz='#2A3638', texto='#10534B',
                texto2='#0F9677', marco_puerta='#054C47', marco_gris='#70757A', asiento='#0F9677', asiento2='#054C47'),
    # Otros operadores: no cambian en 2027.
    'iryo': _c(caja='#D3141F', techo='#34363B', faldon='#9A9C9F', puerta='#D3141F', acento='#D3141F', plata='#A9ABAE', plata_clara='#DEDFE0',
               negro='#17181B', mascara='#141518', texto='#FFFFFF', marco_puerta='#F1F0EE', enganche='#A3A5A8',
               asiento='#7A1A22', asiento2='#2C2E33'),
    'ouigo': _c(caja='#EFEEEB', techo='#C4C6C6', faldon='#4A4D51', puerta='#B8285C', acento='#B8285C', rosa='#B8285C',
                azul='#1F9CC6', rejilla='#A9A8A2', mascara='#2C3036', texto='#FFFFFF', texto2='#1F8FBC',
                marco_puerta='#E3E2DE', asiento='#2A2A5A', asiento2='#D8455F'),
    'mercancias': _c(caja='#EFEEEA', techo='#5F6D79', faldon='#4A4B4E', puerta='#EFEEEA', acento='#7F2A6B', franja='#7F2A6B',
                     panel='#46474B', filete='#7F2A6B', mascara='#59636D', texto='#7F2A6B', texto2='#8E8F92',
                     texto_panel='#FFFFFF', marco_puerta='#8B8D90'),
}


def paleta(familia, epoca):
    t = NUEVA if epoca == 'nueva' and familia in NUEVA else ANTIGUA
    return t.get(familia) or t['alvia']
