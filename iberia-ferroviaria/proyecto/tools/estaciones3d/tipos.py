"""Tipografía de los rótulos. El ancho se consigue eligiendo un corte más estrecho o más ancho, nunca estirando las letras."""
import functools, os, tempfile

AQUI = os.path.dirname(os.path.abspath(__file__))
WOFF = os.path.join(AQUI, '..', '..', 'dist', 'red', 'fonts', 'archivo.woff2')
CARPETA = os.path.join(tempfile.gettempdir(), 'tipos-rotulos')


@functools.lru_cache(None)
def corte(peso, ancho):
    """TTF de Archivo con ese peso y ese ancho, y sus medidas."""
    from fontTools.ttLib import TTFont
    from fontTools.varLib.instancer import instantiateVariableFont
    os.makedirs(CARPETA, exist_ok=True); r = os.path.join(CARPETA, f'archivo-{peso}-{ancho}.ttf')
    if not os.path.exists(r):
        f = TTFont(WOFF); instantiateVariableFont(f, {'wght': peso, 'wdth': ancho}, inplace=True); f.flavor = None; f.save(r + '~'); os.replace(r + '~', r)
    f = TTFont(r); u = f['head'].unitsPerEm; c = f.getBestCmap(); h = f['hmtx']; return r, f['OS/2'].sCapHeight / u, {k: h[g][0] / u for k, g in c.items()}


def mide(cadena, peso, ancho, tracking=1.):
    _, alto, av = corte(peso, ancho); return sum(av.get(ord(x), .5) for x in cadena) * tracking / alto


def elige(cadena, alto, ancho=None, peso=650, tracking=1., normal=92):
    """(ttf, cuerpo, escala horizontal). La escala solo corrige restos de menos de un 5 %."""
    e = normal
    if ancho:
        e = min(range(62, 126, 3), key=lambda w: abs(mide(cadena, peso, w, tracking) * alto - ancho))
    k = 1.
    if ancho:
        k = ancho / (mide(cadena, peso, e, tracking) * alto); k = k if .95 < k < 1.05 else min(k, 1.) if k < 1 else 1.
    r, cap, _ = corte(peso, e); return r, alto / cap, k
