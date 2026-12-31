"""Selector de modelos. Los alias se resuelven al cargar la ficha en el visor."""
def serie(modelo):
    if modelo in ('s112','s130','s730','s106','s334'):
        from series.talgos import definir
    elif modelo in ('s100','ouigo'):
        from series.tgv import definir
    elif modelo in ('s253','s333'):
        from series.mercancias import definir
    else:
        from series.automotores import definir
    return definir(modelo)
