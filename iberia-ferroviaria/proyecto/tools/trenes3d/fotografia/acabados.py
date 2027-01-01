"""Materiales para Cycles. Los colores y UV proceden de las mallas del juego."""
import bpy
from _malla import CLASES
from rodaje import RETORNOS
import atlas


class Acabado:
    def __init__(self, nombre):
        self.mat = bpy.data.materials.new(nombre)
        self.mat.use_nodes = True
        self.arbol = self.mat.node_tree
        self.bs = self.arbol.nodes['Principled BSDF']
        self.out = self.arbol.nodes['Material Output']
        self.pos = self.nodo('NewGeometry').outputs['Position']
        attr = self.nodo('Attribute')
        attr.attribute_name = 'color'
        self.color = attr.outputs['Color']

    def poner(self, entrada, dato):
        if isinstance(dato, bpy.types.NodeSocket):
            self.arbol.links.new(dato, entrada)
        else:
            entrada.default_value = dato

    def nodo(self, tipo, *datos):
        n = self.arbol.nodes.new('ShaderNode' + tipo)
        for entrada, dato in zip(n.inputs, datos):
            self.poner(entrada, dato)
        return n

    def bsdf(self, k, v):
        self.poner(self.bs.inputs[k], v)

    def math(self, operacion, *datos):
        n = self.nodo('Math', *datos)
        n.operation = operacion
        return n.outputs[0]

    def multiplicar(self, a, b):
        return self.math('MULTIPLY', a, b)

    def suma(self, a, b):
        return self.math('ADD', a, b)

    def mezclar(self, a, b, peso=1., modo='MIX'):
        n = self.nodo('MixRGB', peso, a, b)
        n.blend_type = modo
        return n.outputs[0]

    def mapa(self, valor, a, b, c, d):
        return self.nodo('MapRange', valor, a, b, c, d).outputs[0]

    def ruido(self, escala, detalle=2., pos=None, rugosidad=.57):
        n = self.nodo('TexNoise')
        n.noise_dimensions = '3D'
        self.poner(n.inputs['Vector'], pos if pos is not None else self.pos)
        n.inputs['Scale'].default_value = escala
        n.inputs['Detail'].default_value = detalle
        n.inputs['Roughness'].default_value = rugosidad
        return n.outputs['Fac']

    def relieve(self, dato, altura, fuerza):
        n = self.nodo('Bump')
        self.poner(n.inputs['Height'], dato)
        n.inputs['Distance'].default_value = altura
        n.inputs['Strength'].default_value = fuerza
        self.bsdf('Normal', n.outputs[0])
        return n.outputs[0]

    def geometria(self, metal, rugosidad, color=None):
        self.bsdf('Metallic', metal)
        self.bsdf('Roughness', rugosidad)
        self.bsdf('Base Color', self.color if color is None else color)

    def emision(self, color, potencia):
        self.bsdf('Emission Color', color)
        self.bsdf('Emission Strength', potencia)

    def aire(self):
        # Perspectiva atmosférica muy leve en el extremo lejano del pabellón.
        # Sólo el rayo de cámara recibe esta pequeña contribución de luz.
        cam = self.nodo('CameraData')
        path = self.nodo('LightPath')
        luz = self.mapa(cam.outputs['View Distance'], 13., 90., 0., .028)
        self.emision((.59, .72, .94, 1.), self.multiplicar(path.outputs['Is Camera Ray'], luz))
        self.mat.cycles.emission_sampling = 'NONE'

    def vidrio(self, claro):
        # La malla representa una sola lámina. La transmisión recta evita la
        # distorsión de modelarla como un bloque macizo de vidrio.
        tinte = (.77, .81, .83, 1.) if claro else (.44, .47, .49, 1.)
        t = self.nodo('BsdfTransparent', tinte)
        # Reflexión especular Fresnel para que el lucernario se vea reflejado
        # con más intensidad en los costados que en las lunas frontales.
        f = self.nodo('Fresnel', 1.45 if claro else 1.56)
        reflection = self.nodo('BsdfAnisotropic')
        reflection.inputs['Roughness'].default_value = .041 if claro else .024
        self.poner(reflection.inputs['Color'], (.85, .92, .99, 1.))
        m = self.nodo('MixShader', f.outputs[0], t.outputs[0], reflection.outputs[0])
        self.poner(self.out.inputs[0], m.outputs[0])

    def capot(self, textura, base, hueco, serie):
        # El morro cruza la costura entre FRENTE y COSTADO del atlas.
        # Una cara en cada proyección creaba triángulos de distinto tono en el
        # mismo panel. Fundirlas en el retorno inferior y conservar el resto,
        # incluidos los grafismos, con los UV originales.
        xyz = self.nodo('SeparateXYZ', self.nodo('TexCoord').outputs['Object']).outputs
        u = self.mapa(xyz[0], -atlas.SEMI, atlas.SEMI, 1., atlas.HUECO / atlas.ANCHO)
        margen = .5 / atlas.E
        v = self.mapa(xyz[2], atlas.Y_BAJO + margen, atlas.Y_ALTO - margen,
                      1 - (hueco.y0 + atlas.FILA - .5) / textura.size[1],
                      1 - (hueco.y0 + .5) / textura.size[1])
        frente = self.nodo('TexImage', self.nodo('CombineXYZ', u, v, 0.).outputs[0])
        frente.name = 'Frente'
        frente.image = textura
        z0, z1, y0, y1 = RETORNOS[serie]
        lateral = self.mapa(xyz[1], -z0, -z1, 0., 1.)
        bajo = self.mapa(xyz[2], y0, y1, 1., 0.)
        return self.mezclar(base, frente.outputs['Color'], self.multiplicar(lateral, bajo))

    def calca(self, textura):
        # El parche del rótulo está 5 mm por delante de la chapa. La imprenta
        # del atlas lo entrega sobre un fondo liso. Extraer la tinta deja
        # libre la pintura debajo, sin el borde ni la sombra de ese soporte.
        uv = self.nodo('TexImage')
        uv.name, uv.image = 'Librea', textura
        # Es imprescindible conectar las coordenadas del fondo. Una entrada
        # Vector sin enlace tomaría los UV de cada píxel de la propia tinta.
        muestra = self.nodo('CombineXYZ', (atlas.HUECO + 10) / atlas.ANCHO,
                            1 - 776 / textura.size[1], 0.)
        fondo = self.nodo('TexImage', muestra.outputs[0])
        fondo.name, fondo.image = 'Fondo', textura
        d = self.nodo('VectorMath', uv.outputs['Color'], fondo.outputs['Color'])
        d.operation = 'DISTANCE'
        tinta = self.mapa(d.outputs['Value'], .018, .133, 0., 1.)
        sombra = self.nodo('LightPath').outputs['Is Shadow Ray']
        visible = self.multiplicar(tinta, self.math('SUBTRACT', 1., sombra))
        self.geometria(0., .37, uv.outputs['Color'])
        self.bsdf('Specular IOR Level', .17)
        t = self.nodo('BsdfTransparent')
        m = self.nodo('MixShader', visible, t.outputs[0], self.bs.outputs[0])
        self.poner(self.out.inputs[0], m.outputs[0])

    def esmalte(self, textura, hueco, serie):
        uv = self.nodo('TexImage')
        uv.name = 'Librea'
        uv.image = textura
        uv.interpolation = 'Linear'
        # El atributo de chapa ya contiene oclusión precalculada. Suavizarla,
        # pues la iluminación indirecta vuelve a evaluarla en el render.
        tinte = self.nodo('Gamma', self.color, .53).outputs[0]
        base = uv.outputs['Color']
        if hueco:
            base = self.capot(textura, base, hueco, serie)
        color = self.mezclar(tinte, base, modo='MULTIPLY')
        z = self.nodo('SeparateXYZ', self.pos).outputs[2]
        suciedad = self.mapa(z, .42, 1.8, 1., 0.)
        moteado = self.ruido(2.6, 3.)
        polvo = self.multiplicar(suciedad, self.mapa(moteado, .27, .73, .045, .33))
        color = self.mezclar(color, (.29, .21, .134, 1.), polvo, 'MULTIPLY')
        salpicado = self.mapa(self.ruido(172, 1.), .61, .8, 0., .62)
        color = self.mezclar(color, (.043, .028, .016, 1.), self.multiplicar(suciedad, salpicado))
        self.geometria(0., self.mapa(moteado, .18, .8, .29, .43), color)
        intensidad = self.nodo('RGBToBW', base).outputs[0]
        especular = self.mapa(intensidad, .024, .62, .13, .18)
        barniz = self.mapa(intensidad, .024, .62, .235, .38)
        rugosidad = self.mapa(moteado, .24, .71, .065, .154)
        if hueco and serie == 'iryo':
            # La curvatura máxima del ETR llega al polo del morro entre
            # las dos rejillas. Amortiguar el brillo justo en ese remate.
            xyz = self.nodo('SeparateXYZ', self.nodo('TexCoord').outputs['Object']).outputs
            punta = self.mapa(xyz[1], -.081, -.011, 0., 1.)
            especular = self.multiplicar(especular, self.mapa(punta, 0., 1., 1., .28))
            barniz = self.multiplicar(barniz, self.mapa(punta, 0., 1., 1., .16))
            rugosidad = self.suma(rugosidad, self.multiplicar(punta, .17))
        self.bsdf('Specular IOR Level', especular)
        self.bsdf('Coat Weight', barniz)
        self.bsdf('Coat Roughness', rugosidad)
        ondulacion = self.ruido(1.7, 2.)
        n = self.relieve(ondulacion, .0038, .47)
        self.bsdf('Coat Normal', n)

    def suelo(self, pintura):
        # Juntas cada tres metros y cambios de brillo en el cemento pulido.
        grande = self.ruido(.95, 4.)
        grano = self.ruido(28., 3., rugosidad=.65)
        fino = self.ruido(183., 1.)
        m = self.suma(self.multiplicar(grande, .5), self.multiplicar(grano, .5))
        xy = self.nodo('SeparateXYZ', self.pos).outputs

        def junta(k, paso):
            u = self.suma(k, self.multiplicar(.009, grano))
            x = self.math('PINGPONG', u, paso / 2)
            return self.mapa(x, .002, .008, 1., 0.)

        linea = self.math('MAXIMUM', junta(xy[0], 3.4), junta(xy[1], 3.))
        borde = self.mapa(self.math('ABSOLUTE', xy[0]), 1.53, 2.45, .57, 1.)
        tono = self.mapa(m, .28, .71, .19, .73)
        color = self.mezclar(self.color, self.multiplicar(tono, borde), modo='MULTIPLY')
        color = self.mezclar(color, (.031, .024, .022, 1.), self.multiplicar(linea, .74))
        rug = self.mapa(m, .32, .68, .075, .26)
        if pintura:
            desgaste = self.mapa(self.suma(grano, fino), 1.18, 1.46, 0., 1.)
            color = self.mezclar(color, (.19, .145, .10, 1.), desgaste)
            rug = self.suma(.082, rug)
        self.geometria(.14, rug, color)
        self.bsdf('Specular IOR Level', .82)
        relieve = self.suma(self.suma(grande, self.multiplicar(.206, grano)), self.multiplicar(.021, fino))
        self.relieve(self.suma(relieve, self.multiplicar(-.34, linea)), .015, .62)

    def nave(self, clase):
        if clase in ('roof', 'wall', 'enamel', 'steel'):
            self.aire()
        if clase in ('paving', 'safety'):
            self.suelo(clase == 'safety')
        elif clase == 'window':
            # Ventanales traslúcidos. El área exterior y el sol cruzan las lunas.
            l = self.nodo('LightPath')
            e = self.nodo('Emission', self.mezclar(self.color, (.64, .79, 1., 1.), modo='MULTIPLY'), 3.1)
            t = self.nodo('BsdfTransparent', (.88, .91, .97, 1.))
            mezcla = self.nodo('MixShader', l.outputs['Is Shadow Ray'], e.outputs[0], t.outputs[0])
            self.poner(self.out.inputs[0], mezcla.outputs[0])
            self.mat.cycles.emission_sampling = 'NONE'
        elif clase == 'neon':
            self.geometria(.05, .32)
            pos = self.nodo('SeparateXYZ', self.pos).outputs
            bajo = self.mapa(pos[2], -.25, -.3, 0., 1.)
            lateral = self.mapa(pos[1], -2.35, -5.2, 0., 1.)
            atenuado = self.multiplicar(bajo, self.suma(.22, self.multiplicar(.77, lateral)))
            self.emision(self.color, self.mapa(atenuado, .0, 1., 15., .12))
        elif clase in ('roof', 'wall', 'pit'):
            mota = self.ruido(2., 4.)
            factor = self.mapa(mota, .23, .79, .65, .98)
            color = self.mezclar(self.color, factor, modo='MULTIPLY')
            self.geometria(.09 if clase == 'roof' else .0, .73, color)
            self.relieve(self.ruido(37, 2.), .0017, .45)
        else:
            metal = clase == 'steel'
            self.geometria(.57 if metal else .11, .38 if metal else .51)

    def tren(self, clase, extremo, textura, hueco, serie):
        d = CLASES[clase]
        if clase == 'carroceria':
            self.esmalte(textura, hueco, serie)
            self.aire()
        elif clase == 'tapizado':
            t = self.nodo('TexImage')
            t.name, t.image = 'Librea', textura
            self.geometria(0., .87, self.mezclar(self.color, t.outputs[0], modo='MULTIPLY'))
        elif clase in ('vidrio', 'vidrio_claro'):
            self.vidrio(clase == 'vidrio_claro')
        else:
            self.geometria(d['metal'], d['rugosidad'])
            if 'emision' in d:
                brillo = {'faro': 4.5 if extremo == 'D' else .0, 'piloto': 1.9 if extremo == 'T' else .0,
                          'luz_puerta': .09, 'interior_luz': 1.2}[clase]
                self.emision((*d['emision'], 1.), brillo)
                self.mat.cycles.emission_sampling = 'NONE'

