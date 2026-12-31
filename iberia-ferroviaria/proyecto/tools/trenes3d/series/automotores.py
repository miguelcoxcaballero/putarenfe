"""Registro de automotores con tracción distribuida."""
def definir(id_):
    if id_ in ('r465','s449','r599'):
        from series.caf import definir as serie
    elif id_ in ('s446','s440','s450','s452'):
        from series.cercanias import definir as serie
    elif id_ in ('s2400','s2700','s3600'):
        from series.metrica import definir as serie
    elif id_ in ('r592','s594'):
        from series.diesel import definir as serie
    else:
        from series.veloces import definir as serie
    return serie(id_)
